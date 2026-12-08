import "server-only";
import { getFirebaseBucket, getFirebaseProjectId, isFirebaseConfigured } from "@/lib/env";

export async function getFirebaseAdminApp() {
  if (!isFirebaseConfigured()) throw new Error("Firebase Admin credentials are not configured.");
  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const existing = getApps()[0];
  if (existing) return existing;

  const projectId = getFirebaseProjectId()!;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL!.trim();
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY!.replace(/\\n/g, "\n");
  return initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    projectId,
    storageBucket: getFirebaseBucket(),
  });
}

export async function getFirebaseAdminAuth() {
  const [{ getAuth }, app] = await Promise.all([
    import("firebase-admin/auth"),
    getFirebaseAdminApp(),
  ]);
  return getAuth(app);
}

export async function getFirebaseFirestore() {
  const [{ getFirestore }, app] = await Promise.all([
    import("firebase-admin/firestore"),
    getFirebaseAdminApp(),
  ]);
  return getFirestore(app);
}

export async function getFirebaseAdminStorage() {
  const [{ getStorage }, app] = await Promise.all([
    import("firebase-admin/storage"),
    getFirebaseAdminApp(),
  ]);
  return getStorage(app);
}

type Filter = { field: string; op: string; value: unknown };
type OrGroup = Array<{ field: string; value: unknown }>;
type Order = { field: string; ascending: boolean };
type Result<T = any> = { data: T; error: { message: string } | null; count?: number };

/** Small server-only compatibility layer for the existing repository's query shape. */
class CollectionQuery implements PromiseLike<Result> {
  private filters: Filter[] = [];
  private orGroups: OrGroup[] = [];
  private orders: Order[] = [];
  private maxRows: number | undefined;
  private action: "read" | "insert" | "upsert" | "update" | "delete" = "read";
  private payload: any;
  private one = false;
  private countRequested = false;
  private headOnly = false;

  constructor(private readonly collectionName: string) {}
  select(_fields = "*", options?: { count?: string; head?: boolean }) {
    if (options?.count) this.countRequested = true;
    if (options?.head) this.headOnly = true;
    return this;
  }
  eq(field: string, value: unknown) { this.filters.push({ field, op: "eq", value }); return this; }
  neq(field: string, value: unknown) { this.filters.push({ field, op: "neq", value }); return this; }
  in(field: string, value: unknown[]) { this.filters.push({ field, op: "in", value }); return this; }
  like(field: string, value: string) { this.filters.push({ field, op: "like", value }); return this; }
  or(expression: string) {
    const group: OrGroup = expression.split(",").flatMap((rawPart) => {
        const part = rawPart.trim();
        const eqIdx = part.indexOf(".eq.");
        if (eqIdx === -1) return [];
        return [{ field: part.slice(0, eqIdx), value: part.slice(eqIdx + 4) }];
      });
    if (group.length > 0) this.orGroups.push(group);
    return this;
  }
  order(field: string, options?: { ascending?: boolean }) {
    this.orders.push({ field, ascending: options?.ascending !== false }); return this;
  }
  limit(value: number) { this.maxRows = value; return this; }
  maybeSingle() { this.one = true; return this; }
  single() { this.one = true; return this; }
  insert(data: any) { this.action = "insert"; this.payload = data; return this; }
  upsert(data: any, _options?: { onConflict?: string }) { this.action = "upsert"; this.payload = data; return this; }
  update(data: any) { this.action = "update"; this.payload = data; return this; }
  delete() { this.action = "delete"; return this; }

  then<TResult1 = Result, TResult2 = never>(
    onfulfilled?: ((value: Result) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private matches(data: Record<string, any>) {
    const basicMatch = this.filters.every(({ field, op, value }) => {
      const current = data[field];
      if (op === "eq") return current === value;
      if (op === "neq") return current !== value;
      if (op === "in") return (value as unknown[]).includes(current);
      if (op === "like") return String(current ?? "").startsWith(String(value).replace(/%$/, ""));
      return false;
    });
    if (!basicMatch) return false;
    return this.orGroups.every((group) =>
      group.some(({ field, value }) => data[field] === value)
    );
  }

  private async execute(): Promise<Result> {
    try {
      const firestore = await getFirebaseFirestore();
      const collection = firestore.collection(this.collectionName);
      if (this.action === "insert" || this.action === "upsert") {
        const rows = Array.isArray(this.payload) ? this.payload : [this.payload];
        const batch = firestore.batch();
        for (const row of rows) {
          const id = String(row.id);
          const ref = collection.doc(id);
          if (this.action === "insert") batch.create(ref, row);
          else batch.set(ref, row, { merge: true });
        }
        await batch.commit();
        return { data: null, error: null };
      }

      const snapshot = await collection.get();
      let rows: Record<string, any>[] = snapshot.docs
        .map((doc) => ({ id: doc.id, ...(doc.data() as Record<string, any>) }))
        .filter((row) => this.matches(row));
      const count = rows.length;
      for (const order of [...this.orders].reverse()) {
        rows.sort((a, b) => {
          const av = a[order.field]; const bv = b[order.field];
          const cmp = av === bv ? 0 : av == null ? -1 : bv == null ? 1 : av < bv ? -1 : 1;
          return order.ascending ? cmp : -cmp;
        });
      }
      if (this.maxRows != null) rows = rows.slice(0, this.maxRows);

      if (this.action === "update" || this.action === "delete") {
        const batch = firestore.batch();
        for (const row of rows) {
          const ref = collection.doc(String(row.id));
          if (this.action === "delete") batch.delete(ref);
          else batch.update(ref, this.payload);
        }
        await batch.commit();
        return { data: null, error: null, count };
      }

      if (this.headOnly) return { data: null, error: null, count: this.countRequested ? count : undefined };
      const data = this.one ? (rows[0] ?? null) : rows;
      return { data, error: null, count: this.countRequested ? count : undefined };
    } catch (error) {
      return { data: null, error: { message: error instanceof Error ? error.message : String(error) } };
    }
  }
}

export function getFirebaseAdminClient() {
  return { from: (collection: string) => new CollectionQuery(collection) };
}
