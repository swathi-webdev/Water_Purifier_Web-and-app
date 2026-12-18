/**
 * Admin Sign In Page
 *
 * Authenticates via Firebase Email/Password and checks `users/{uid}.role === "admin"`.
 */

import { AlertCircle, Droplets, Lock, Mail } from "lucide-react";
import React, { useState } from "react";
import { Navigate } from "react-router-dom";

import { useAdminAuth } from "../context/AdminAuthContext";
import { isFirebaseConfigured, missingFirebaseKeys } from "../services/firebaseConfig";

export function AdminLoginPage() {
  const { isAdminAuthenticated, loginAdmin } = useAdminAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (isAdminAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!email.trim() || !password) {
      setErrorMessage("Please enter your admin email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      await loginAdmin(email, password);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to sign in."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F8FA] px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center text-primary-foreground mb-3">
            <Droplets size={28} />
          </div>
          <h1 className="text-2xl font-bold text-[#1F2937]">AquaPure Admin</h1>
          <p className="text-sm text-gray-500 mt-1 text-center">
            Sign in with an administrator account (`role: admin`)
          </p>
        </div>

        {!isFirebaseConfigured ? (
          <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
            <p className="font-bold">Firebase configuration is missing.</p>
            <p>
              Add{" "}
              <code>
                VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN,
                VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET,
                VITE_FIREBASE_MESSAGING_SENDER_ID, VITE_FIREBASE_APP_ID
              </code>{" "}
              to <code>admin-dashboard/.env</code> (local) or Vercel Project
              Settings → Environment Variables, then redeploy.
            </p>
            <p className="text-[11px]">
              Missing fields: {missingFirebaseKeys.join(", ")}
            </p>
          </div>
        ) : null}

        {errorMessage ? (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700 font-medium">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Admin Email
            </label>
            <div className="flex items-center border border-gray-200 rounded-lg px-3 bg-[#F5F8FA]">
              <Mail size={16} className="text-gray-400 mr-2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@aquapure.com"
                className="w-full py-2.5 bg-transparent text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Password
            </label>
            <div className="flex items-center border border-gray-200 rounded-lg px-3 bg-[#F5F8FA]">
              <Lock size={16} className="text-gray-400 mr-2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full py-2.5 bg-transparent text-sm outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-primary-hover active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none cursor-pointer">
            {isSubmitting ? "Verifying Admin..." : "Sign In to Dashboard"}
          </button>
        </form>
      </div>
    </div>
  );
}
