"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Input, Toast } from "@yarvo/ui";
import { signupSchema } from "@yarvo/validation";
import { createSupabaseBrowserClient } from "@/infrastructure/supabase/client";

export default function RegisterPage() {
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = signupSchema.safeParse({ fullName, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your details.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: { full_name: parsed.data.fullName },
        },
      });

      if (authError) {
        setError(authError.message);
        return;
      }
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">YARVO Health</p>
        <h1 className="mt-1 text-2xl font-bold text-[#172033]">Create your clinic account</h1>
        <p className="mt-1 text-sm text-[#667085]">
          Start with your owner account. You&apos;ll configure your clinic profile next.
        </p>

        {error && (
          <div className="mt-4">
            <Toast variant="error" title="Registration failed" description={error} />
          </div>
        )}

        {submitted ? (
          <div className="mt-6">
            <Toast
              variant="success"
              title="Verify your email"
              description="We sent a verification link to your email address. Verify to continue clinic setup."
            />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              label="Full name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Dr. Ananya Sharma"
            />
            <Input
              label="Work email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ananya@sharmadental.in"
            />
            <Input
              label="Password"
              type="password"
              required
              helperText="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" loading={loading} className="w-full">
              Create account
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-[#667085]">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-[#315CFF] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
