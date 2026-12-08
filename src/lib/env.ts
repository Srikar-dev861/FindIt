export interface SystemStatus {
  storageMode: "sqlite_demo" | "firebase";
  storageLabel: string;
  geminiConfigured: boolean;
  geminiModel: string;
  aiLabel: string;
  firebaseBucket: string;
  authRequired: boolean;
}

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function getGeminiModel(): string {
  const model = process.env.GEMINI_MODEL?.trim();
  return model && model.length > 0 ? model : "gemini-3.5-flash-lite";
}

export function getFirebaseProjectId(): string | null {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  return projectId || null;
}

export function getFirebaseBucket(): string {
  return process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || "";
}

export function getStaffAdminEmails(): string[] {
  const raw = process.env.STAFF_ADMIN_EMAILS?.trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isStaffEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getStaffAdminEmails().includes(email.trim().toLowerCase());
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    getFirebaseProjectId() &&
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() &&
      getFirebaseBucket() &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim() &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim()
  );
}

export function getSystemStatus(): SystemStatus {
  const geminiConfigured = Boolean(getGeminiApiKey());
  const geminiModel = getGeminiModel();
  const firebase = isFirebaseConfigured();

  return {
    storageMode: firebase ? "firebase" : "sqlite_demo",
    storageLabel: firebase
      ? "Firebase Firestore + Storage"
      : process.env.VERCEL === "1"
        ? "Demo data only · Production storage not configured"
        : "Local SQLite (Demo Mode)",
    geminiConfigured,
    geminiModel,
    aiLabel: geminiConfigured
      ? `Gemini AI (${geminiModel})`
      : "Manual Fallback (No Gemini Key)",
    firebaseBucket: getFirebaseBucket(),
    authRequired: firebase,
  };
}
