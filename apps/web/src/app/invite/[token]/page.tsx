"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Button, StatusBadge, Toast, YarvoLogo } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

export default function AcceptInvitationPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [accepted, setAccepted] = React.useState(false);

  async function handleAccept() {
    setLoading(true);
    setError(null);
    const res = await apiFetch<{ tenantId: string; membershipId: string }>(
      "/api/v1/invitations/accept",
      {
        method: "POST",
        body: JSON.stringify({ token: params.token }),
      },
    );
    setLoading(false);

    if (res.error) {
      setError(res.error.message);
      return;
    }

    setAccepted(true);
    setTimeout(() => {
      router.push("/app/dashboard");
      router.refresh();
    }, 800);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-[16px] border border-[#E4E7EC] bg-white p-8 shadow-sm">
        <YarvoLogo showSubtitle />
        <div className="mt-6">
          <StatusBadge label="Staff Invitation" variant="info" />
          <h1 className="mt-3 text-2xl font-bold text-[#172033]">Join your clinic team</h1>
          <p className="mt-1.5 text-sm text-[#667085]">
            Accept this invitation to access your clinic&apos;s workspace. Make sure you are signed
            in with the invited email address.
          </p>
        </div>

        {error && (
          <div className="mt-4 space-y-3">
            <Toast variant="error" title="Could not accept invitation" description={error} />
            <div className="flex gap-2">
              <Link href="/login" className="flex-1">
                <Button variant="outline" size="sm" className="w-full">
                  Sign in first
                </Button>
              </Link>
              <Link href="/register" className="flex-1">
                <Button variant="secondary" size="sm" className="w-full">
                  Create account
                </Button>
              </Link>
            </div>
          </div>
        )}

        {accepted ? (
          <div className="mt-6">
            <Toast
              variant="success"
              title="Welcome to the clinic!"
              description="Redirecting to your clinic dashboard..."
            />
          </div>
        ) : (
          <Button
            onClick={() => void handleAccept()}
            loading={loading}
            className="mt-6 w-full"
            size="lg"
          >
            Accept Invitation
          </Button>
        )}
      </div>
    </main>
  );
}
