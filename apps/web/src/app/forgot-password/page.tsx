"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Input, Toast } from "@yarvo/ui";
import { AuthSplitShell } from "@/components/auth/AuthSplitShell";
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
    <AuthSplitShell
      title="Reset your password"
      subtitle="Enter your work email to receive a secure password reset link."
    >
      {error && (
        <div className="mb-4">
          <Toast variant="error" title="Request failed" description={error} />
        </div>
      )}
      {sent ? (
        <Toast
          variant="success"
          title="Reset link sent"
          description="Check your inbox for password reset instructions."
        />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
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
        <Link href="/login" className="font-medium text-[#315CFF] hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthSplitShell>
  );
}
