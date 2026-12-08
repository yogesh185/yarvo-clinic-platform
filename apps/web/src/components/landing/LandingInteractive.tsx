"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Globe,
  Menu,
} from "lucide-react";
import { Button, Drawer, StatusBadge, YarvoLogo, cn } from "@yarvo/ui";

type SpecialtyKey = "dental" | "general_physician" | "physiotherapy";

const SPECIALTY_PREVIEWS: Record<
  SpecialtyKey,
  {
    label: string;
    clinicName: string;
    domain: string;
    doctor: string;
    qualification: string;
    tokenNow: number;
    waitMins: number;
    services: Array<{ name: string; duration: string; price: string }>;
  }
> = {
  dental: {
    label: "Dental Clinic",
    clinicName: "Sharma Dental Studio",
    domain: "sharmadental.yarvohealth.in",
    doctor: "Dr. Ananya Sharma",
    qualification: "BDS, MDS (Prosthodontics)",
    tokenNow: 12,
    waitMins: 8,
    services: [
      { name: "Dental Consultation & X-Ray", duration: "20 min", price: "₹500" },
      { name: "Ultrasonic Scaling & Polishing", duration: "30 min", price: "₹1,200" },
      { name: "Root Canal Evaluation", duration: "45 min", price: "₹800" },
    ],
  },
  general_physician: {
    label: "General Physician",
    clinicName: "Mehta Family Clinic",
    domain: "mehtaclinic.yarvohealth.in",
    doctor: "Dr. Vikram Mehta",
    qualification: "MBBS, MD (General Medicine)",
    tokenNow: 18,
    waitMins: 10,
    services: [
      { name: "General OPD Consultation", duration: "15 min", price: "₹500" },
      { name: "Follow-up & Report Review", duration: "10 min", price: "₹300" },
      { name: "Preventive Health Screening", duration: "30 min", price: "₹1,500" },
    ],
  },
  physiotherapy: {
    label: "Physiotherapy",
    clinicName: "Patel Physio & Rehab",
    domain: "patelphysio.yarvohealth.in",
    doctor: "Dr. Riya Patel",
    qualification: "BPT, MPT (Orthopaedics)",
    tokenNow: 7,
    waitMins: 12,
    services: [
      { name: "Posture & Pain Assessment", duration: "40 min", price: "₹700" },
      { name: "Manual Therapy & Rehab", duration: "45 min", price: "₹800" },
      { name: "Electrotherapy Session", duration: "30 min", price: "₹600" },
    ],
  },
};

export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4E7EC]/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center">
          <YarvoLogo />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-7 text-sm font-medium text-[#667085] md:flex">
          <a href="#features" className="transition-colors hover:text-[#172033]">Features</a>
          <a href="#how-it-works" className="transition-colors hover:text-[#172033]">How it works</a>
          <a href="#pricing" className="transition-colors hover:text-[#172033]">Pricing</a>
          <a href="#faq" className="transition-colors hover:text-[#172033]">FAQ</a>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link href="/login">
            <Button variant="ghost" size="sm">Sign in</Button>
          </Link>
          <Link href="/register">
            <Button size="sm">Launch Your Clinic</Button>
          </Link>
        </div>

        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setMobileOpen(true)}
          className="rounded-[8px] p-2 text-[#172033] hover:bg-[#F7F8FA] md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} title="YARVO Health">
        <div className="flex flex-col gap-4">
          <a href="#features" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-[#172033]">Features</a>
          <a href="#how-it-works" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-[#172033]">How it works</a>
          <a href="#pricing" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-[#172033]">Pricing</a>
          <a href="#faq" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-[#172033]">FAQ</a>
          <hr className="border-[#E4E7EC]" />
          <Link href="/login" onClick={() => setMobileOpen(false)}>
            <Button variant="outline" className="w-full">Sign in</Button>
          </Link>
          <Link href="/register" onClick={() => setMobileOpen(false)}>
            <Button className="w-full">Launch Your Clinic</Button>
          </Link>
        </div>
      </Drawer>
    </header>
  );
}

export function InteractiveSpecialtyPreview() {
  const [active, setActive] = React.useState<SpecialtyKey>("dental");
  const current = SPECIALTY_PREVIEWS[active];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label="Clinic specialties">
        {(Object.keys(SPECIALTY_PREVIEWS) as SpecialtyKey[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active === key}
            onClick={() => setActive(key)}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-150 motion-reduce:transition-none",
              active === key
                ? "bg-[#315CFF] text-white shadow-sm"
                : "border border-[#E4E7EC] bg-white text-[#667085] hover:border-[#315CFF]/40 hover:text-[#172033]",
            )}
          >
            {SPECIALTY_PREVIEWS[key].label}
          </button>
        ))}
      </div>

      <div className="mx-auto max-w-4xl overflow-hidden rounded-[16px] border border-[#E4E7EC] bg-white shadow-lg transition-all duration-200 motion-reduce:transition-none">
        {/* Mock Browser Chrome */}
        <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-[#F7F8FA] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E4E7EC]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#E4E7EC]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#E4E7EC]" />
          </div>
          <div className="flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 py-1 text-xs font-medium text-[#667085]">
            <Globe className="h-3 w-3 text-[#315CFF]" />
            <span>{current.domain}</span>
          </div>
          <StatusBadge label="Live Preview" variant="success" />
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-5 md:p-8">
          <div className="space-y-4 md:col-span-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">
                {current.label}
              </p>
              <h3 className="mt-1 text-xl font-bold text-[#172033]">{current.clinicName}</h3>
              <p className="text-xs text-[#667085]">
                {current.doctor} · {current.qualification}
              </p>
            </div>

            <div className="space-y-2">
              {current.services.map((svc) => (
                <div
                  key={svc.name}
                  className="flex items-center justify-between rounded-[8px] border border-[#E4E7EC] bg-[#F7F8FA]/60 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#172033]">{svc.name}</p>
                    <p className="text-xs text-[#667085]">{svc.duration}</p>
                  </div>
                  <span className="font-semibold text-[#172033]">{svc.price}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-[12px] border border-[#E4E7EC] bg-[#F7F8FA] p-5 md:col-span-2">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
                  Live Queue
                </span>
                <StatusBadge label="Active" variant="success" />
              </div>
              <p className="mt-3 font-mono text-4xl font-bold text-[#315CFF]">
                #{current.tokenNow}
              </p>
              <p className="mt-1 text-xs text-[#667085]">
                Now serving · Est. wait ~{current.waitMins} mins
              </p>
            </div>

            <div className="mt-6 space-y-2">
              <Link href="/register" className="block">
                <Button className="w-full" size="sm">
                  Book Appointment
                </Button>
              </Link>
              <p className="text-center text-[11px] text-[#667085]">
                Zero app download required for patients
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function InteractivePricingSection() {
  const [annual, setAnnual] = React.useState(true);

  const plans = [
    {
      name: "Starter",
      desc: "For solo practitioners launching online",
      monthly: 999,
      annual: 830,
      highlight: false,
      features: [
        "Branded clinic website (*.yarvohealth.in)",
        "Online appointment booking",
        "Live token queue & email reminders",
        "1 Doctor + 2 Staff accounts",
      ],
    },
    {
      name: "Growth",
      desc: "For busy clinics with reception & multiple staff",
      monthly: 2499,
      annual: 2080,
      highlight: true,
      features: [
        "Everything in Starter",
        "Custom domain (yourclinic.in)",
        "WhatsApp notifications",
        "Multiple doctors & role permissions",
      ],
    },
    {
      name: "Pro",
      desc: "For multi-doctor & multi-branch clinics",
      monthly: 4999,
      annual: 4160,
      highlight: false,
      features: [
        "Everything in Growth",
        "Multiple clinic branches",
        "Advanced operational reports",
        "Priority onboarding & support",
      ],
    },
  ];

  return (
    <section id="pricing" className="mx-auto max-w-6xl px-6 py-20">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">Pricing</p>
        <h2 className="mt-2 text-3xl font-bold text-[#172033]">
          Simple, transparent pricing in INR
        </h2>
        <p className="mt-2 text-sm text-[#667085]">
          Start with a 14-day free trial. Upgrade or cancel anytime.
        </p>

        <div className="mt-6 inline-flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-white p-1">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
              !annual ? "bg-[#172033] text-white" : "text-[#667085] hover:text-[#172033]",
            )}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
              annual ? "bg-[#315CFF] text-white" : "text-[#667085] hover:text-[#172033]",
            )}
          >
            Annual (Save 17%)
          </button>
        </div>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={cn(
              "flex flex-col justify-between rounded-[12px] border bg-white p-7 transition-shadow hover:shadow-md",
              plan.highlight ? "border-[#315CFF] ring-1 ring-[#315CFF]" : "border-[#E4E7EC]",
            )}
          >
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#172033]">{plan.name}</h3>
                {plan.highlight && <StatusBadge label="Most Popular" variant="info" />}
              </div>
              <p className="mt-1 text-xs text-[#667085]">{plan.desc}</p>
              <p className="mt-5 text-3xl font-bold text-[#172033]">
                ₹{(annual ? plan.annual : plan.monthly).toLocaleString("en-IN")}
                <span className="text-sm font-normal text-[#667085]"> / month</span>
              </p>

              <ul className="mt-6 space-y-2.5 text-sm text-[#172033]">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link href="/register" className="mt-8 block">
              <Button variant={plan.highlight ? "primary" : "outline"} className="w-full">
                Start 14-day free trial
              </Button>
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: "Do my patients need to download an app to book or track tokens?",
    a: "No. Your clinic gets a fast mobile-first website where patients book appointments and track live queue tokens directly in their browser.",
  },
  {
    q: "Can we use our own domain like www.sharmadentalclinic.in?",
    a: "Yes. Every clinic starts immediately with a free yourclinic.yarvohealth.in address and can connect a custom domain on Growth and above.",
  },
  {
    q: "How is patient data kept private between clinics?",
    a: "Every clinic is isolated at the PostgreSQL Row-Level Security layer, contact fields are encrypted with AES-256-GCM, and receptionists never see clinical consultation notes.",
  },
  {
    q: "Can two patients accidentally book the same doctor slot?",
    a: "No. YARVO enforces a database-level exclusion constraint and idempotency keys so double bookings are impossible even under concurrent traffic.",
  },
];

export function InteractiveFaqSection() {
  const [openIdx, setOpenIdx] = React.useState<number | null>(0);

  return (
    <section id="faq" className="mx-auto max-w-3xl px-6 py-20">
      <h2 className="text-center text-3xl font-bold text-[#172033]">Frequently Asked Questions</h2>
      <div className="mt-8 space-y-3">
        {FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.q}
              className="rounded-[12px] border border-[#E4E7EC] bg-white transition-colors"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-sm font-semibold text-[#172033]"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-[#667085] transition-transform duration-150",
                    isOpen && "rotate-180",
                  )}
                />
              </button>
              {isOpen && (
                <p className="border-t border-[#E4E7EC] px-6 py-4 text-sm leading-relaxed text-[#667085]">
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
