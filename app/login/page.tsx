"use client";

import { useState } from "react";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../lib/firebase";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const identifier = email.trim().toLowerCase();
      const loginEmail = identifier.includes("@") ? identifier : `${identifier}@accounts.greenwoodspms.com`;
      await signInWithEmailAndPassword(auth, loginEmail, password);
      router.replace("/dashboard");
    } catch {
      setError("Invalid email or password. Use Forgot password if you need to set a new password.");
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordReset() {
    const accountEmail = email.trim();
    setError("");
    setMessage("");

    if (!accountEmail) {
      setError("Enter your email address first, then select Forgot password.");
      return;
    }

    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, accountEmail);
      setMessage("If this email is registered, Firebase has sent a password reset link. Check your inbox and spam folder.");
    } catch (err: unknown) {
      const code = typeof err === "object" && err !== null && "code" in err
        ? String((err as { code: unknown }).code)
        : "";
      if (code === "auth/too-many-requests") {
        setError("Too many attempts. Please wait a while before trying again. (auth/too-many-requests)");
      } else if (code === "auth/invalid-email") {
        setError("Please enter a valid email address. (auth/invalid-email)");
      } else {
        setError(`Password reset failed: ${code || "unknown Firebase error"}. Check the Firebase project configuration and authorized domains.`);
      }
    } finally {
      setResetLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-8">
        <h1 className="text-3xl font-bold text-center mb-2">Green Woods PMS</h1>
        <p className="text-gray-500 text-center mb-8">Owner & Client Login</p>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block mb-2 font-medium" htmlFor="email">User ID or email</label>
            <input
              id="email"
              type="text"
              autoComplete="username"
              className="w-full border rounded-lg px-4 py-3"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block mb-2 font-medium" htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className="w-full border rounded-lg px-4 py-3"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && <p role="alert" className="text-red-600 text-sm">{error}</p>}
          {message && <p role="status" className="text-green-700 text-sm">{message}</p>}

          <button
            type="submit"
            disabled={loading || resetLoading}
            className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-semibold disabled:opacity-60"
          >
            {loading ? "Signing In..." : "Login"}
          </button>
        </form>

        <button
          type="button"
          onClick={handlePasswordReset}
          disabled={loading || resetLoading}
          className="mt-4 w-full text-sm font-medium text-green-700 hover:underline disabled:opacity-60"
        >
          {resetLoading ? "Sending reset email..." : "Forgot password? Send reset link"}
        </button>
      </div>
    </div>
  );
}
