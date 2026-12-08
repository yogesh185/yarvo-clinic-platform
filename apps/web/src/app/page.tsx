import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Globe,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Ticket,
} from "lucide-react";
import { Button } from "@yarvo/ui";
import {
  InteractiveFaqSection,
  InteractivePricingSection,
  InteractiveSpecialtyPreview,
  LandingNavbar,
} from "@/components/landing/LandingInteractive";

const LANDING_BENTO_ITEMS = [
  {
    icon: Globe,
    title: "Branded Clinic Website",
    desc: "Specialty templates for Dental, GP, and Physio with WCAG-verified brand colors and local SEO.",
  },
  {
    icon: Calendar,
    title: "Zero-Conflict Booking",
    desc: "IST slot generation with doctor schedules, holidays, buffers, and database-enforced overlap protection.",
  },
  {
    icon: Ticket,
    title: "Live Token Queue",
    desc: "Receptionists call, recall, or pause tokens while patients track live wait times without seeing any PHI.",
  },
  {
    icon: Stethoscope,
    title: "Doctor Consultations",
    desc: "Assigned-patient clinical workspace with append-only versioned SOAP notes and full audit trails.",
  },
  {
    icon: ShieldCheck,
    title: "DPDP-Ready Isolation",
    desc: "Strict PostgreSQL RLS, role-based field masking, encrypted contacts, and immutable audit logs.",
  },
  {
    icon: Sparkles,
    title: "2-Minute Self-Serve Setup",
    desc: "Pre-loaded specialty services and durations let clinics go live without developer help.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#172033]">
      <LandingNavbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E4E7EC] bg-white px-6 pb-20 pt-16 md:pt-24">
        <div className="mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-3.5 py-1 text-xs font-semibold text-[#315CFF]">
            Built for Independent Clinics in India · DPDP Act Ready
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight text-[#172033] md:text-5xl md:leading-[1.12]">
            Your clinic website, online booking &amp; live token queue —{" "}
            <span className="text-[#315CFF]">in one calm workspace.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-[#667085] md:text-lg">
            Designed for Dental, General Physician, and Physiotherapy clinics. Go live in minutes
            with zero app downloads for your patients.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/register">
              <Button size="lg">
                Launch Your Clinic Free
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="outline" size="lg">
                Clinic Staff Sign In
              </Button>
            </Link>
          </div>

          <div className="mt-12">
            <InteractiveSpecialtyPreview />
          </div>
        </div>
      </section>

      {/* 4-in-1 Bento Grid */}
      <section id="features" className="mx-auto max-w-6xl px-6 py-20">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">
            Everything a Clinic Needs
          </p>
          <h2 className="mt-2 text-3xl font-bold text-[#172033]">
            Built around clinic operations, not generic templates
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {LANDING_BENTO_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-[12px] border border-[#E4E7EC] bg-white p-6 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#315CFF]/40 hover:shadow-sm motion-reduce:transition-none"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#EEF2FF] text-[#315CFF]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#172033]">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#667085]">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3-Step How It Works */}
      <section id="how-it-works" className="border-y border-[#E4E7EC] bg-white px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">
              Quick Onboarding
            </p>
            <h2 className="mt-2 text-3xl font-bold text-[#172033]">Go live in 3 simple steps</h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Create your clinic",
                desc: "Pick your specialty, claim your clinic URL, and load preset services & fees.",
              },
              {
                step: "02",
                title: "Configure doctors & hours",
                desc: "Add doctors, working hours, and invite your reception & billing team.",
              },
              {
                step: "03",
                title: "Accept bookings & call tokens",
                desc: "Share your clinic link, check in patients, and run your live token queue.",
              },
            ].map((s) => (
              <div key={s.step} className="rounded-[12px] border border-[#E4E7EC] bg-[#F7F8FA] p-6">
                <span className="font-mono text-xs font-bold text-[#315CFF]">STEP {s.step}</span>
                <h3 className="mt-2 text-lg font-semibold text-[#172033]">{s.title}</h3>
                <p className="mt-1.5 text-sm text-[#667085]">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <InteractivePricingSection />

      <div className="border-t border-[#E4E7EC] bg-white">
        <InteractiveFaqSection />
      </div>

      {/* Final CTA Banner */}
      <section className="mx-auto max-w-5xl px-6 py-16">
        <div className="flex flex-col items-center justify-between gap-6 rounded-[16px] bg-[#172033] px-8 py-12 text-center text-white md:flex-row md:text-left">
          <div>
            <h2 className="text-2xl font-bold">Ready to modernize your clinic?</h2>
            <p className="mt-1 text-sm text-[#D0D5DD]">
              Set up your branded website, booking engine, and live queue in minutes.
            </p>
          </div>
          <Link href="/register">
            <Button size="lg">Get Started Free</Button>
          </Link>
        </div>
      </section>

      <footer className="border-t border-[#E4E7EC] bg-white px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-xs text-[#667085]">
          <p>© {new Date().getFullYear()} YARVO Health. Built for independent clinics in India.</p>
          <div className="flex gap-5">
            <Link href="/login" className="hover:text-[#172033]">Staff Login</Link>
            <Link href="/register" className="hover:text-[#172033]">Register Clinic</Link>
            <Link href="/dev/ui" className="hover:text-[#172033]">UI Kit</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
