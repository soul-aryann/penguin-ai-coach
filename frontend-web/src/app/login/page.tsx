"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, LogIn, Sparkles } from "lucide-react";
import auth from "@/utils/auth";
import api from "@/utils/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    auth.clearLegacyCredentials();
    api.getCurrentUser().then(() => router.replace("/dashboard")).catch(() => {});
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await api.login(email, password);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#11140f] px-4">
      <div className="glass-card z-10 w-full max-w-md rounded-2xl p-8 text-[#f1efe6]">
        <div className="flex flex-col items-center mb-8">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#b1bf82] shadow-lg shadow-black/20">
            <Sparkles className="h-7 w-7 text-[#25291f]" />
          </div>
          <p className="eyebrow mb-2">English Coach</p>
          <h1 className="mb-2 font-serif text-3xl font-normal tracking-tight text-[#f1efe6]">Welcome back</h1>
          <p className="text-center text-sm leading-6 text-[#a4a79a]">A quieter space to build confidence in every conversation.</p>
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-rose-500/10 border border-rose-500/20 p-3 text-sm text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-[#dedbce] mb-1.5" htmlFor="email">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-[#878b7e]">
                <Mail className="h-5 w-5" />
              </span>
              <input
                id="email"
                type="email"
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-lg glass-input text-sm"
                placeholder="student@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#dedbce] mb-1.5" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-[#878b7e]">
                <Lock className="h-5 w-5" />
              </span>
              <input
                id="password"
                type="password"
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-lg glass-input text-sm"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#b1bf82] px-4 py-3 text-sm font-semibold text-[#20231a] shadow-lg shadow-black/15 transition-colors hover:bg-[#c2ce97] disabled:pointer-events-none disabled:opacity-50"
          >
            {loading ? (
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-black/20 border-t-[#20231a]"></div>
            ) : (
              <>
                <LogIn className="h-5 w-5" />
                <span>Log In</span>
              </>
            )}
          </button>
        </form>

        <p className="mt-8 text-center text-sm text-[#a4a79a]">
          Don't have an account?{" "}
          <Link href="/signup" className="text-[#b5c28a] hover:text-[#cdd5ad] font-medium transition-colors">
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}
