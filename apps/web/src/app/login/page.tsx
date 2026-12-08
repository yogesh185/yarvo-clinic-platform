"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Input, Toast } from "@yarvo/ui";
import { loginSchema } from "@yarvo/validation";
import { AuthSplitShell } from "@/components/auth/AuthSplitShell";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { createSupabaseBrowserClient } from "@/infrastructure/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your credentials.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      router.push("/app/dashboard");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthSplitShell
      title="Welcome back"
      subtitle="Sign in to manage your clinic schedule, patients, and live token queue."
    >
      {error && (
        <div className="mb-4">
          <Toast variant="error" title="Sign in failed" description={error} />
        </div>
      )}

      <GoogleAuthButton label="Continue with Google" onError={setError} />

      <div className="my-5 flex items-center gap-3 text-xs text-[#667085]">
        <span className="h-px flex-1 bg-[#E4E7EC]" />
        <span>or continue with email</span>
        <span className="h-px flex-1 bg-[#E4E7EC]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="doctor@clinic.in"
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button type="submit" loading={loading} className="w-full">
          Sign in
        </Button>
      </form>

      <div className="mt-6 flex items-center justify-between text-xs text-[#667085]">
        <Link href="/forgot-password" className="hover:text-[#315CFF]">
          Forgot password?
        </Link>
        <Link href="/register" className="font-medium text-[#315CFF] hover:underline">
          Register a clinic
        </Link>
      </div>
    </AuthSplitShell>
  );
}
