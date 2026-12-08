"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from "firebase/auth";
import { getFirebaseBrowserAuth } from "@/lib/firebase/client";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/StatusBadge";

interface SessionPayload {
  configured: boolean;
  demoMode?: boolean;
  user: {
    id: string;
    email: string;
    name: string;
    role: "student" | "staff" | "admin";
  } | null;
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/explore";
  const { notify } = useToast();

  const [session, setSession] = useState<SessionPayload | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d: SessionPayload) => setSession(d))
      .catch(() => setSession({ configured: false, demoMode: true, user: null }));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const auth = getFirebaseBrowserAuth();
      if (!auth) throw new Error("Firebase is not configured in .env.local.");

      if (mode === "signup") {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(credential.user, { displayName: name.trim() || email.split("@")[0] });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }

      const token = await auth.currentUser?.getIdToken(true);
      if (!token) throw new Error("Could not create a Firebase sign-in token.");
      await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: name.trim() || undefined }),
      });

      notify({
        type: "success",
        title: mode === "signup" ? "Account created" : "Signed in",
      });
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Authentication failed";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    const auth = getFirebaseBrowserAuth();
    if (auth) await signOut(auth);
    await fetch("/api/auth/session", { method: "DELETE" });
    setSession((prev) => (prev ? { ...prev, user: null } : null));
    notify({ type: "info", title: "Signed out" });
    router.refresh();
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-10 sm:px-6 md:py-16">
      <Link
        href="/"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted transition-colors duration-150 ease-out hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        <span>Back to FindIt</span>
      </Link>

      {!session ? (
        <div className="flex h-48 items-center justify-center rounded-[16px] border border-border bg-surface text-sm text-muted">
          Checking authentication settings...
        </div>
      ) : !session.configured ? (
        <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
          <div className="flex items-start gap-3 p-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-border bg-background text-foreground">
              <KeyRound className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-lg font-semibold text-foreground">
                Demo Mode active (Firebase Auth not configured)
              </h1>
              <p className="text-sm text-muted">
                Add your Firebase web app config and Admin service account settings to{" "}
                <code className="font-mono text-xs text-foreground">.env.local</code> to enable
                student/staff sign-in and role-gated desk approvals.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 px-6 py-4">
            <Button asChild size="sm">
              <Link href="/explore">Continue to Explore</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/admin">Open Demo Admin</Link>
            </Button>
          </div>
        </section>
      ) : session.user ? (
        <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
          <div className="flex items-start justify-between gap-3 p-6">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted">Signed in campus account</span>
              <h1 className="font-display text-xl font-bold text-foreground">{session.user.name}</h1>
              <p className="font-mono text-xs text-muted">{session.user.email}</p>
            </div>
            <StatusBadge
              label={session.user.role === "student" ? "Student" : "Staff"}
              tone={session.user.role === "student" ? "neutral" : "dark"}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link href="/explore">Browse items</Link>
              </Button>
              {(session.user.role === "staff" || session.user.role === "admin") && (
                <Button asChild size="sm" variant="outline">
                  <Link href="/admin">Campus Desk</Link>
                </Button>
              )}
            </div>
            <Button type="button" size="sm" variant="ghost" onClick={handleSignOut}>
              Sign out
            </Button>
          </div>
        </section>
      ) : (
        <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
          <div className="flex items-center justify-between gap-3 p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-border bg-background text-foreground">
                <ShieldCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5">
                <h1 className="font-display text-lg font-semibold text-foreground">
                  {mode === "signin" ? "Sign in to FindIt" : "Create campus account"}
                </h1>
                <p className="text-xs text-muted">
                  Students can report &amp; claim items; only staff can approve handovers.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-background p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded-[8px] py-2 text-xs font-medium transition-colors duration-150 ease-out cursor-pointer ${
                mode === "signin"
                  ? "bg-surface text-foreground border border-border"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`rounded-[8px] py-2 text-xs font-medium transition-colors duration-150 ease-out cursor-pointer ${
                mode === "signup"
                  ? "bg-surface text-foreground border border-border"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-6">
            {error && (
              <div className="rounded-[8px] border border-error/30 bg-error-soft p-3 text-xs text-error-text">
                {error}
              </div>
            )}

            {mode === "signup" && (
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-foreground">Full name</span>
                <Input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Maya Patel"
                />
              </label>
            )}

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-foreground">Campus email</span>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-foreground">Password</span>
              <Input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </label>

            <Button type="submit" disabled={submitting} className="mt-2 w-full">
              {submitting
                ? mode === "signin"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "signin"
                  ? "Sign in"
                  : "Create account"}
            </Button>
          </form>

          <div className="flex items-start gap-2.5 px-6 py-4 text-xs text-muted">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-foreground" strokeWidth={1.75} aria-hidden="true" />
            <span>
              Staff access is granted automatically to emails listed in{" "}
              <code className="font-mono text-foreground">STAFF_ADMIN_EMAILS</code> or assigned{" "}
              <code className="font-mono text-foreground">role = &apos;staff&apos;</code> in{" "}
              <code className="font-mono text-foreground">public.users</code>.
            </span>
          </div>
        </section>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg px-4 py-12 text-sm text-muted">Loading sign-in...</div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
