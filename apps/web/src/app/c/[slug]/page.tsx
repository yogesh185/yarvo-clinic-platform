import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCachedPublicClinic } from "@/modules/public-site/service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const clinic = await getCachedPublicClinic(slug);
  if (!clinic) {
    return { title: "Clinic Not Found" };
  }
  return {
    title: `${clinic.name} — Book Appointment Online`,
    description: clinic.tagline || `Book appointments at ${clinic.name} in ${clinic.city}.`,
    alternates: {
      canonical: `https://${clinic.slug}.yarvohealth.in`,
    },
  };
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface SpecialtyTemplateConfig {
  badge: string;
  defaultTagline: string;
  heroBgClass: string;
  sectionOrderNote: string;
  pillars: readonly { title: string; detail: string }[];
  facilities: readonly string[];
  ctaLabel: string;
}

const DEFAULT_TEMPLATE: SpecialtyTemplateConfig = {
  badge: "Family & Primary Care",
  defaultTagline: "Trusted everyday healthcare, preventive check-ups, and live queue tracking.",
  heroBgClass: "bg-gradient-to-br from-white via-[#F7F8FA] to-[#F0FDF4]",
  sectionOrderNote: "Walk-In & Scheduled Care",
  pillars: [
    { title: "Zero Waiting Guesswork", detail: "Track your live token number from home before arriving." },
    { title: "Continuity of Care", detail: "Structured consultation notes and follow-up reminders." },
    { title: "Family Medicine", detail: "Acute illness, chronic care, and preventive health screenings." },
  ],
  facilities: [
    "Live reception token display & SMS/WhatsApp readiness updates",
    "Vitals screening & on-site basic diagnostic coordination",
    "Clean, calm consultation suites for all age groups",
  ],
  ctaLabel: "Book Consultation",
};

const SPECIALTY_TEMPLATES: Record<string, SpecialtyTemplateConfig> = {
  dental: {
    badge: "Smile & Dental Care",
    defaultTagline: "Precision dentistry, gentle care, and transparent procedure pricing.",
    heroBgClass: "bg-gradient-to-br from-white via-[#F8FAFC] to-[#EEF4FF]",
    sectionOrderNote: "Sterilization & Hygiene First",
    pillars: [
      { title: "6-Step Sterilization", detail: "Autoclaved instruments and sealed pouches for every visit." },
      { title: "Digital Diagnostics", detail: "Low-radiation digital X-rays and clear treatment plans." },
      { title: "Transparent Fees", detail: "Upfront procedure estimates before treatment begins." },
    ],
    facilities: [
      "Class-B autoclave sterilization & single-use consumables",
      "Digital intraoral camera & low-dose RVG imaging",
      "Online slot booking with live queue token tracking",
    ],
    ctaLabel: "Book Dental Visit",
  },
  general_physician: DEFAULT_TEMPLATE,
  physiotherapy: {
    badge: "Rehab & Physiotherapy",
    defaultTagline: "Evidence-based pain relief, mobility restoration, and guided recovery.",
    heroBgClass: "bg-gradient-to-br from-white via-[#F7F8FA] to-[#FFFBEB]",
    sectionOrderNote: "1-on-1 Recovery Sessions",
    pillars: [
      { title: "Focused Assessment", detail: "Root-cause biomechanical evaluation on your first session." },
      { title: "Structured Rehab", detail: "Clear session durations and progressive recovery milestones." },
      { title: "Sports & Spine Care", detail: "Post-operative rehab, posture correction, and manual therapy." },
    ],
    facilities: [
      "Dedicated electrotherapy, manual therapy & exercise rehab bays",
      "1-on-1 supervised physiotherapy sessions with clear durations",
      "Easy online rescheduling for multi-session recovery plans",
    ],
    ctaLabel: "Book Rehab Session",
  },
};

export default async function PublicClinicHomePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const clinic = await getCachedPublicClinic(slug);
  if (!clinic) {
    notFound();
  }

  const template = SPECIALTY_TEMPLATES[clinic.specialty] ?? DEFAULT_TEMPLATE;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "MedicalClinic",
    name: clinic.name,
    telephone: clinic.phone,
    address: {
      "@type": "PostalAddress",
      streetAddress: clinic.addressLine1,
      addressLocality: clinic.city,
      addressRegion: clinic.state,
      postalCode: clinic.pincode,
      addressCountry: "IN",
    },
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] pb-20 md:pb-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 1. Header */}
      <header className="sticky top-0 z-20 border-b border-[#E4E7EC] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span
              style={{ backgroundColor: clinic.primaryColor }}
              className="flex h-8 w-8 items-center justify-center rounded-[8px] text-xs font-bold text-white"
            >
              {clinic.name.slice(0, 2).toUpperCase()}
            </span>
            <span className="text-lg font-bold tracking-tight text-[#172033]">{clinic.name}</span>
          </div>
          <nav
            aria-label="Clinic navigation"
            className="hidden items-center gap-6 text-sm font-medium text-[#667085] md:flex"
          >
            <Link href={`/c/${clinic.slug}/doctors`} className="hover:text-[#172033]">
              Doctors
            </Link>
            <Link href={`/c/${clinic.slug}/services`} className="hover:text-[#172033]">
              Services
            </Link>
            <Link href={`/c/${clinic.slug}/about`} className="hover:text-[#172033]">
              About
            </Link>
            <a href="#hours" className="hover:text-[#172033]">
              Hours
            </a>
            <Link
              href={`/c/${clinic.slug}/book`}
              style={{ backgroundColor: clinic.primaryColor }}
              className="rounded-[8px] px-4 py-2 font-medium text-white shadow-sm transition hover:opacity-95"
            >
              {template.ctaLabel}
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-6 py-10">
        {/* 2. Specialty-Tailored Hero */}
        <section
          className={`rounded-[16px] border border-[#E4E7EC] p-8 md:p-12 ${template.heroBgClass}`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              style={{ color: clinic.primaryColor }}
              className="rounded-full border border-[#E4E7EC] bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider"
            >
              {template.badge}
            </span>
            <span className="text-xs font-medium text-[#667085]">
              {template.sectionOrderNote}
              {clinic.city ? ` · ${clinic.city}` : ""}
            </span>
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#172033] md:text-5xl">
            {clinic.name}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#667085]">
            {clinic.tagline || template.defaultTagline}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href={`/c/${clinic.slug}/book`}
              style={{ backgroundColor: clinic.primaryColor }}
              className="inline-flex h-11 items-center rounded-[10px] px-6 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
            >
              {template.ctaLabel}
            </Link>
            {clinic.phone && (
              <a
                href={`tel:${clinic.phone}`}
                className="inline-flex h-11 items-center rounded-[10px] border border-[#E4E7EC] bg-white px-5 text-sm font-medium text-[#172033] hover:bg-[#F7F8FA]"
              >
                Call {clinic.phone}
              </a>
            )}
          </div>

          <div className="mt-8 grid gap-4 border-t border-[#E4E7EC]/80 pt-6 md:grid-cols-3">
            {template.pillars.map((pillar) => (
              <div key={pillar.title} className="rounded-[10px] bg-white/80 p-4 border border-[#E4E7EC]">
                <p className="text-sm font-semibold text-[#172033]">{pillar.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#667085]">{pillar.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Clinic Introduction */}
        <section id="about" className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-[#172033]">About Our Clinic</h2>
          <p className="max-w-3xl text-sm leading-relaxed text-[#667085]">
            {clinic.about ||
              `${clinic.name} serves patients in ${clinic.city || "India"} with transparent consultation timings and live token tracking.`}
          </p>
        </section>

        {/* 4. Featured Doctors */}
        <section id="doctors" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold tracking-tight text-[#172033]">Our Doctors</h2>
            <Link
              href={`/c/${clinic.slug}/doctors`}
              style={{ color: clinic.primaryColor }}
              className="text-sm font-medium hover:underline"
            >
              View all →
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {clinic.doctors.map((doc) => (
              <div key={doc.id} className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
                <h3 className="text-base font-semibold text-[#172033]">{doc.fullName}</h3>
                <p style={{ color: clinic.primaryColor }} className="text-xs font-medium">
                  {doc.qualification}
                </p>
                <p className="mt-2 text-sm text-[#667085]">{doc.bio || doc.specialty}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Services */}
        <section id="services" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold tracking-tight text-[#172033]">
              Services &amp; Treatments
            </h2>
            <Link
              href={`/c/${clinic.slug}/services`}
              style={{ color: clinic.primaryColor }}
              className="text-sm font-medium hover:underline"
            >
              All services →
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {clinic.services.map((svc) => (
              <div key={svc.id} className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#172033]">{svc.name}</h3>
                  <span className="text-sm font-semibold text-[#172033]">
                    ₹{(svc.amountPaise / 100).toFixed(0)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#667085]">{svc.durationMinutes} mins</p>
                <p className="mt-2 text-sm text-[#667085]">{svc.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Appointment Booking CTA */}
        <section className="rounded-[12px] border border-[#E4E7EC] bg-white p-8 text-center">
          <h2 className="text-xl font-semibold text-[#172033]">Ready to visit?</h2>
          <p className="mt-1 text-sm text-[#667085]">
            {clinic.autoConfirm
              ? "Choose a verified time slot for instant confirmation."
              : "Request your preferred time slot; our reception team will confirm shortly."}
          </p>
          <Link
            href={`/c/${clinic.slug}/book`}
            style={{ backgroundColor: clinic.primaryColor }}
            className="mt-4 inline-flex h-10 items-center rounded-[8px] px-5 text-sm font-medium text-white"
          >
            {template.ctaLabel}
          </Link>
        </section>

        {/* 7 & 8. Facilities & Testimonials */}
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#172033]">Clinic Facilities</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#667085]">
              {template.facilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#172033]">Patient Experience</h2>
            <p className="mt-3 text-sm text-[#667085]">
              Verified patient reviews appear here once published by the clinic.
            </p>
          </div>
        </section>

        {/* 9. Location & Opening Hours */}
        <section id="hours" className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#172033]">Location</h2>
            <p className="mt-2 text-sm text-[#667085]">
              {clinic.addressLine1}, {clinic.city}, {clinic.state} {clinic.pincode}
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#172033]">Opening Hours</h2>
            <ul className="mt-2 space-y-1 text-sm text-[#667085]">
              {clinic.workingHours.map((h) => (
                <li key={h.dayOfWeek} className="flex justify-between">
                  <span>{DAY_NAMES[h.dayOfWeek]}</span>
                  <span>{h.isClosed ? "Closed" : `${h.opensAt ?? ""} – ${h.closesAt ?? ""}`}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      {/* 10. Footer */}
      <footer className="border-t border-[#E4E7EC] bg-white py-8 text-center text-xs text-[#667085]">
        <p>{clinic.name} · Powered by YARVO Health</p>
      </footer>

      {/* Sticky mobile CTA */}
      <div className="fixed inset-x-0 bottom-0 border-t border-[#E4E7EC] bg-white p-3 md:hidden">
        <Link
          href={`/c/${clinic.slug}/book`}
          style={{ backgroundColor: clinic.primaryColor }}
          className="flex h-11 w-full items-center justify-center rounded-[10px] text-sm font-semibold text-white"
        >
          {template.ctaLabel}
        </Link>
      </div>
    </div>
  );
}
