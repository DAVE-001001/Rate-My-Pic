"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AuthForm({
  mode,
}: {
  mode: "login" | "signup";
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const supabase = createClient();

      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: name },
          },
        });

        if (error) throw error;

        if (!data.user || !data.session) {
          throw new Error(
            "Account creation did not start a session. Please ensure email confirmation is disabled in Supabase."
          );
        }

        if (data.user) {
          const username =
            name
              .toLowerCase()
              .trim()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "") +
            "-" +
            data.user.id.slice(0, 5);

          const { error: profileError } = await supabase
            .from("profiles")
            .upsert({
              id: data.user.id,
              display_name: name,
              username,
            });

          if (profileError) throw profileError;
        }

        router.replace("/dashboard");
        router.refresh();
        return;
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        if (!data.user) {
          throw new Error("Unable to identify your account.");
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .single();

        if (profileError || !profile) {
          await supabase.auth.signOut();
          throw new Error(
            "Your account profile could not be verified. Please contact the administrator."
          );
        }

        if (profile.role === "admin") {
          router.replace("/admin");
        } else {
          router.replace("/dashboard");
        }

        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <div className="panel">
        <Link className="logo" href="/">
          RATE<span>MY</span>PIC.
        </Link>

        <h1 style={{ marginTop: 28 }}>
          {mode === "login"
            ? "Welcome back"
            : "Create your account"}
        </h1>

        <p className="muted">
          {mode === "login"
            ? "Log in to manage your picture and ratings."
            : "Join in a minute and get your personal rating link."}
        </p>

        <form onSubmit={submit}>
          {mode === "signup" && (
            <label className="field">
              Your name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex Johnson"
                autoComplete="name"
              />
            </label>
          )}

          <label className="field">
            Email address
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </label>

          <label className="field">
            Password
            <div style={{ position: "relative" }}>
              <input
                required
                minLength={6}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete={
                  mode === "login"
                    ? "current-password"
                    : "new-password"
                }
                style={{ paddingRight: 52, width: "100%" }}
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword((current) => !current)
                }
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
                title={
                  showPassword ? "Hide password" : "Show password"
                }
                style={{
                  position: "absolute",
                  right: 8,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  border: "none",
                  color: "#c9adff",
                  cursor: "pointer",
                  padding: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {showPassword ? (
                  <svg
                    width="21"
                    height="21"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                    <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4.5 9.5 7-.4 1.1-1.2 2.3-2.3 3.4" />
                    <path d="M6.2 6.2C3.9 7.7 2.7 9.9 2.5 12c.6 2.5 4.1 7 9.5 7 1.2 0 2.3-.2 3.3-.7" />
                  </svg>
                ) : (
                  <svg
                    width="21"
                    height="21"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </label>

          {mode === "login" && (
            <p className="muted" style={{ fontSize: 12 }}>
              You'll stay signed in on this device until you log out
              or your session expires.
            </p>
          )}

          {error && <div className="notice">{error}</div>}

          <button
            disabled={busy}
            className="btn btn-primary full"
          >
            {busy
              ? "Please wait…"
              : mode === "login"
                ? "Log in"
                : "Create account"}
          </button>
        </form>

        <p className="muted" style={{ marginTop: 20, fontSize: 13 }}>
          {mode === "login"
            ? "New here? "
            : "Already have an account? "}

          <Link
            href={mode === "login" ? "/signup" : "/login"}
            style={{ color: "#c9adff" }}
          >
            {mode === "login" ? "Create an account" : "Log in"}
          </Link>
        </p>
      </div>
    </main>
  );
}
