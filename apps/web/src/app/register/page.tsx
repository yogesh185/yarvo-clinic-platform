"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Input, Toast } from "@yarvo/ui";
import { signupSchema } from "@yarvo/validation";
import { AuthSplitShell } from "@/components/auth/AuthSplitShell";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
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
    <AuthSplitShell
      title="Launch your clinic workspace"
      subtitle="Create your clinic owner account. Setup takes less than 2 minutes."
    >
      {error && (
        <div className="mb-4">
          <Toast variant="error" title="Registration failed" description={error} />
        </div>
      )}

      {submitted ? (
        <Toast
          variant="success"
          title="Verify your email"
          description="We sent a verification link to your email address. Verify to continue clinic setup."
        />
      ) : (
        <>
          <GoogleAuthButton label="Sign up with Google" onError={setError} />

          <div className="my-5 flex items-center gap-3 text-xs text-[#667085]">
            <span className="h-px flex-1 bg-[#E4E7EC]" />
            <span>or sign up with email</span>
            <span className="h-px flex-1 bg-[#E4E7EC]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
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
        </>
      )}

      <p className="mt-6 text-center text-xs text-[#667085]">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-[#315CFF] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthSplitShell>
  );
}
