import { isStaffEmail, isFirebaseConfigured } from "@/lib/env";
import { getFirebaseAdminAuth, getFirebaseFirestore } from "@/lib/firebase/admin";

export type UserRole = "student" | "staff" | "admin";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

function normalizeRole(value: unknown): UserRole {
  if (value === "admin" || value === "staff") return value;
  return "student";
}

export async function syncAuthUserProfile(params: {
  id: string;
  email: string;
  name?: string | null;
}): Promise<AuthenticatedUser> {
  const cleanEmail = params.email.trim().toLowerCase();
  const fallbackName = params.name?.trim() || cleanEmail.split("@")[0]?.replace(/[._-]+/g, " ") || "Campus User";
  const firestore = await getFirebaseFirestore();
  const ref = firestore.collection("users").doc(params.id);
  const snapshot = await ref.get();
  const existing = snapshot.data();
  const role: UserRole = isStaffEmail(cleanEmail)
    ? existing?.role === "admin" ? "admin" : "staff"
    : normalizeRole(existing?.role);
  const profile = {
    id: params.id,
    name: existing?.name || fallbackName,
    email: cleanEmail,
    role,
    created_at: existing?.created_at || new Date().toISOString(),
  };
  await ref.set(profile, { merge: true });
  return { id: params.id, email: cleanEmail, name: profile.name, role };
}

export async function getAuthenticatedUser(request?: Request): Promise<AuthenticatedUser | null> {
  if (!isFirebaseConfigured()) return null;
  const authorization = request?.headers.get("authorization") || "";
  try {
    const auth = await getFirebaseAdminAuth();
    let decoded: { uid: string; email?: string; name?: string };
    if (authorization.toLowerCase().startsWith("bearer ")) {
      const token = authorization.slice(7).trim();
      if (!token) return null;
      decoded = await auth.verifyIdToken(token);
    } else {
      const session = request?.headers.get("cookie")?.split(";")
        .map((part) => part.trim()).find((part) => part.startsWith("__session="))
        ?.slice("__session=".length);
      if (!session) return null;
      decoded = await auth.verifySessionCookie(decodeURIComponent(session), true);
    }
    if (!decoded.uid || !decoded.email) return null;
    return await syncAuthUserProfile({
      id: decoded.uid,
      email: decoded.email,
      name: typeof decoded.name === "string" ? decoded.name : null,
    });
  } catch {
    return null;
  }
}

export async function requireStaffOrAdmin(request?: Request): Promise<
  | { allowed: true; user: AuthenticatedUser; demoMode: false }
  | { allowed: false; status: 401 | 403; error: string }
> {
  if (!isFirebaseConfigured()) {
    return { allowed: false, status: 401, error: "Firebase authentication is not configured." };
  }
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return { allowed: false, status: 401, error: "Authentication required. Please sign in with a campus staff account." };
  }
  if (user.role !== "staff" && user.role !== "admin") {
    return { allowed: false, status: 403, error: "Unauthorized: only campus staff or admin accounts can approve or reject claims." };
  }
  return { allowed: true, user, demoMode: false };
}
