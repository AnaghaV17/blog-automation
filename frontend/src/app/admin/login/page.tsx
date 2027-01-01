"use client";

import { useState } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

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
  const [message, setMessage] = useState<{type: string; text: string} | null>(null);

  const handleAuth = async () => {
    if (!email || !password) {
      setMessage({type: "error", text: "Please fill in all fields"});
      return;
    }
    
    setLoading(true);
    setMessage(null);

    const sb = getSupabase();
    if (!sb) {
      setMessage({type: "error", text: "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."});
      setLoading(false);
      return;
    }

    try {
      if (isSignUp) {
        // For sign up, we need to create user in Supabase
        // Check if user already exists by trying to sign in first
        const { error: signInError } = await sb.auth.signInWithPassword({ email, password });
        
        if (!signInError) {
          // User already exists, just sign in
          window.location.href = "/admin/dashboard";
          return;
        }
        
        // Try to sign up - this will only work if email confirmation is OFF in Supabase
        const { error } = await sb.auth.signUp({ 
          email, 
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/admin/login`
          }
        });
        if (error) {
          if (error.message.includes("User already registered")) {
            setMessage({type: "error", text: "User already exists. Try signing in or use different credentials."});
          } else {
            setMessage({type: "error", text: error.message});
          }
        } else {
          setMessage({type: "success", text: "Account created! You can now sign in."});
          setIsSignUp(false); // Switch to sign in mode
        }
      } else {
        const { error, data } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
          // Check for specific error messages
          if (error.message.includes("Invalid login credentials")) {
            setMessage({type: "error", text: "Invalid email or password. Check your credentials and try again."});
          } else if (error.message.includes("Email not confirmed")) {
            setMessage({type: "error", text: "Please confirm your email address first. Check your inbox for the confirmation link."});
          } else {
            setMessage({type: "error", text: error.message});
          }
        } else {
          // Success - redirect to dashboard
          window.location.href = "/admin/dashboard";
        }
      }
    } catch (err) {
      setMessage({type: "error", text: "An unexpected error occurred"});
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="bg-white p-8 rounded-xl shadow-lg w-96 border border-slate-200">
        <h1 className="text-2xl font-semibold text-center text-slate-700 mb-2">
          {isSignUp ? "Create Admin Account" : "Admin Login"}
        </h1>
        <p className="text-center text-slate-400 text-sm mb-6">
          {isSignUp ? "Set up your admin credentials" : "Sign in to access the dashboard"}
        </p>
        
        {message && (
          <div className={`p-3 rounded-lg mb-4 text-sm ${
            message.type === "error" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"
          }`}>
            {message.text}
          </div>
        )}
        
        <input
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full p-3 border border-slate-300 rounded-lg mb-3 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-blue-400 focus:border-transparent"
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAuth()}
          className="w-full p-3 border border-slate-300 rounded-lg mb-4 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-blue-400 focus:border-transparent"
        />
        <button
          onClick={handleAuth}
          disabled={loading}
          className="w-full bg-blue-500 text-white p-3 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 font-medium"
        >
          {loading ? "Please wait..." : (isSignUp ? "Create Account" : "Sign In")}
        </button>
        
        <p className="text-center mt-6 text-slate-500 text-sm">
          {isSignUp ? "Already have an account?" : "First time here?"}
          <button 
            onClick={() => {
              setIsSignUp(!isSignUp);
              setMessage(null);
            }} 
            className="ml-2 text-blue-500 hover:text-blue-600 font-medium"
          >
            {isSignUp ? "Sign In" : "Create Account"}
          </button>
        </p>
      </div>
    </div>
  );
}