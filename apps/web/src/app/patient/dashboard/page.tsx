"use client";

import * as React from "react";
import Link from "next/link";
import { Button, EmptyState, Skeleton, StatusBadge } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface PatientAppointmentSummary {
  id: string;
  startsAt: string;
  status: string;
  bookingReference: string;
  clinicName: string;
  doctorName: string;
  serviceName: string;
  tokenNumber: number | null;
  publicToken: string | null;
}

interface SummaryPayload {
  userEmail: string;
  upcomingCount: number;
  completedCount: number;
  nextAppointment: PatientAppointmentSummary | null;
}

export default function PatientDashboardPage() {
  const [data, setData] = React.useState<SummaryPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function load() {
      setLoading(true);
      const res = await apiFetch<SummaryPayload>("/api/v1/patient/summary");
      if (res.data) {
        setData(res.data);
      } else if (res.error) {
        setErrorMsg(res.error.message);
      }
      setLoading(false);
    }
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#172033]">Your Health Summary</h1>
          <p className="mt-1 text-sm text-[#667085]">
            View upcoming clinic visits, live queue status, and permitted records.
          </p>
        </div>
        <StatusBadge label="No App Required" variant="info" />
      </header>

      {loading ? (
        <Skeleton className="h-36 w-full" />
      ) : errorMsg ? (
        <div className="rounded-[12px] border border-[#FECDCA] bg-[#FEF3F2] p-5 text-sm text-[#B42318]">
          {errorMsg}{" "}
          <Link href="/login" className="font-semibold underline">
            Sign in
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-5">
              <p className="text-xs font-medium text-[#667085]">Upcoming Visits</p>
              <p className="mt-1 text-3xl font-bold text-[#172033]">{data?.upcomingCount ?? 0}</p>
            </div>
            <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-5">
              <p className="text-xs font-medium text-[#667085]">Completed Visits</p>
              <p className="mt-1 text-3xl font-bold text-[#172033]">{data?.completedCount ?? 0}</p>
            </div>
          </div>

          {data?.nextAppointment ? (
            <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">
                    Next Appointment
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-[#172033]">
                    {data.nextAppointment.clinicName} · {data.nextAppointment.serviceName}
                  </h2>
                  <p className="mt-1 text-sm text-[#667085]">
                    {data.nextAppointment.doctorName} ·{" "}
                    {new Date(data.nextAppointment.startsAt).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
                <StatusBadge
                  label={data.nextAppointment.status.replace("_", " ").toUpperCase()}
                  variant={data.nextAppointment.status === "checked_in" ? "success" : "info"}
                />
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                {data.nextAppointment.publicToken && (
                  <Link href={`/queue/${data.nextAppointment.publicToken}`}>
                    <Button size="sm">
                      Track Token #{data.nextAppointment.tokenNumber}
                    </Button>
                  </Link>
                )}
                <Link href={`/appointment/${data.nextAppointment.bookingReference}`}>
                  <Button size="sm" variant="secondary">
                    View Booking ({data.nextAppointment.bookingReference})
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <EmptyState
              title="No upcoming appointments"
              description="Book an appointment directly from your clinic's website or view past visits."
              action={
                <Link href="/patient/appointments">
                  <Button size="sm">View Appointments</Button>
                </Link>
              }
            />
          )}
        </>
      )}
    </div>
  );
}
