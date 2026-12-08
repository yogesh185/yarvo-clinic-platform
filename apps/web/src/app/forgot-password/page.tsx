"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Input, Toast } from "@yarvo/ui";
import { createSupabaseBrowserClient } from "@/infrastructure/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email);
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setSent(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-[#172033]">Reset password</h1>
        <p className="mt-1 text-sm text-[#667085]">
          Enter your email to receive a password reset link.
        </p>
        {error && (
          <div className="mt-4">
            <Toast variant="error" title="Request failed" description={error} />
          </div>
        )}
        {sent ? (
          <div className="mt-6">
            <Toast
              variant="success"
              title="Reset link sent"
              description="Check your inbox for password reset instructions."
            />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              label="Email address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" loading={loading} className="w-full">
              Send reset link
            </Button>
          </form>
        )}
        <p className="mt-6 text-center text-xs text-[#667085]">
          <Link href="/login" className="text-[#315CFF] hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
