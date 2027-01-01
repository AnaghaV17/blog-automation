"use client";

import { useState } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

const BASE_PATH =
  process.env.NEXT_PUBLIC_BASE_PATH ||
  (typeof window !== "undefined" &&
  window.location.pathname.startsWith("/blog-automation")
    ? "/blog-automation"
    : "");

const redirect = (path: string) => {
  window.location.href = `${BASE_PATH}${path}`;
};

// Lazily create the Supabase client only on the client side.
// Creating it at module scope breaks static export when env vars are
// placeholders (e.g. during `next build` on GitHub Pages).
let supabaseClient: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!supabaseClient && SUPABASE_URL && SUPABASE_ANON_KEY) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return supabaseClient;
}

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);

  const handleAuth = async () => {
    if (!email || !password) {
      setMessage({ type: "error", text: "Please fill in all fields." });
      return;
    }

    setLoading(true);
    setMessage(null);

    const sb = getSupabase();
    if (!sb) {
      setMessage({
        type: "error",
        text: "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      });
      setLoading(false);
      return;
    }

    try {
      if (isSignUp) {
        // For sign up, check whether the account already exists by trying to sign in first.
        const { error: signInError } = await sb.auth.signInWithPassword({ email, password });

        if (!signInError) {
          redirect("/admin/dashboard");
          return;
        }

        const { error } = await sb.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/admin/login`,
          },
        });

        if (error) {
          if (error.message.includes("User already registered")) {
            setMessage({
              type: "error",
              text: "User already exists. Try signing in or use different credentials.",
            });
          } else {
            setMessage({ type: "error", text: error.message });
          }
        } else {
          setMessage({ type: "success", text: "Account created! You can now sign in." });
          setIsSignUp(false);
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
          if (error.message.includes("Invalid login credentials")) {
            setMessage({
              type: "error",
              text: "Invalid email or password. Check your credentials and try again.",
            });
          } else if (error.message.includes("Email not confirmed")) {
            setMessage({
              type: "error",
              text: "Please confirm your email address first. Check your inbox for the confirmation link.",
            });
          } else {
            setMessage({ type: "error", text: error.message });
          }
        } else {
          redirect("/admin/dashboard");
        }
      }
    } catch {
      setMessage({ type: "error", text: "An unexpected error occurred." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f6f3] px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-stone-500">
            AI Journal
          </p>
          <h1 className="mt-2 font-serif text-3xl tracking-tight text-stone-900">
            {isSignUp ? "Create account" : "Admin sign in"}
          </h1>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white px-6 py-8 shadow-[0_1px_2px_rgba(28,27,25,0.04)]">
          {message && (
            <div
              role="status"
              className={`mb-5 rounded-md border px-3 py-2.5 text-sm leading-relaxed ${
                message.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {message.text}
            </div>
          )}

          <form
              onSubmit={(event) => {
                event.preventDefault();
                void handleAuth();
              }}
            >
            <label
              htmlFor="email"
              className="block text-[11px] font-medium uppercase tracking-[0.14em] text-stone-500"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-md border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-stone-900 focus:ring-1 focus:ring-stone-900"
            />

            <label
              htmlFor="password"
              className="mt-4 block text-[11px] font-medium uppercase tracking-[0.14em] text-stone-500"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete={isSignUp ? "new-password" : "current-password"}
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 w-full rounded-md border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-300 focus:border-stone-900 focus:ring-1 focus:ring-stone-900"
            />

            <button
              type="submit"
              disabled={loading}
              className="mt-6 w-full rounded-md bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? "Please wait…"
                : isSignUp
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-stone-500">
          {isSignUp ? "Already have an account?" : "First time here?"}
          <button
            type="button"
            onClick={() => {
              setIsSignUp((previous) => !previous);
              setMessage(null);
            }}
            className="ml-1 text-stone-900 underline underline-offset-4 hover:text-stone-500"
          >
            {isSignUp ? "Sign in" : "Create account"}
          </button>
        </p>

        <p className="mt-8 text-center text-[11px] uppercase tracking-[0.16em] text-stone-400">
          Authorized access only
        </p>
      </div>
    </div>
  );
}