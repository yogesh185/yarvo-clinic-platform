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
      <header className="border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="text-lg font-bold text-[#172033]">{clinic.name}</span>
          <nav aria-label="Clinic navigation" className="hidden items-center gap-6 text-sm text-[#667085] md:flex">
            <a href="#doctors" className="hover:text-[#172033]">Doctors</a>
            <a href="#services" className="hover:text-[#172033]">Services</a>
            <a href="#hours" className="hover:text-[#172033]">Hours</a>
            <Link
              href={`/c/${clinic.slug}/book`}
              style={{ backgroundColor: clinic.primaryColor }}
              className="rounded-[8px] px-4 py-2 font-medium text-white"
            >
              Book Appointment
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-6 py-12">
        {/* 2. Hero */}
        <section className="rounded-[12px] border border-[#E4E7EC] bg-white p-8 md:p-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
            {clinic.specialty.replace("_", " ")}
          </p>
          <h1 className="mt-2 text-3xl font-bold text-[#172033] md:text-4xl">{clinic.name}</h1>
          <p className="mt-3 max-w-2xl text-base text-[#667085]">
            {clinic.tagline || "Compassionate, evidence-based care with easy online appointment booking."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/c/${clinic.slug}/book`}
              style={{ backgroundColor: clinic.primaryColor }}
              className="inline-flex h-11 items-center rounded-[10px] px-5 text-sm font-medium text-white"
            >
              Book Appointment
            </Link>
            {clinic.phone && (
              <a
                href={`tel:${clinic.phone}`}
                className="inline-flex h-11 items-center rounded-[10px] border border-[#E4E7EC] bg-white px-5 text-sm font-medium text-[#172033]"
              >
                Call {clinic.phone}
              </a>
            )}
          </div>
        </section>

        {/* 3. Clinic Introduction */}
        <section id="about" className="space-y-2">
          <h2 className="text-2xl font-semibold text-[#172033]">About Our Clinic</h2>
          <p className="max-w-3xl text-sm leading-relaxed text-[#667085]">
            {clinic.about || `${clinic.name} serves patients in ${clinic.city || "India"} with transparent consultation timings and live token tracking.`}
          </p>
        </section>

        {/* 4. Featured Doctors */}
        <section id="doctors" className="space-y-4">
          <h2 className="text-2xl font-semibold text-[#172033]">Our Doctors</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {clinic.doctors.map((doc) => (
              <div key={doc.id} className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
                <h3 className="text-base font-semibold text-[#172033]">{doc.fullName}</h3>
                <p className="text-xs font-medium text-[#315CFF]">{doc.qualification}</p>
                <p className="mt-2 text-sm text-[#667085]">{doc.bio || doc.specialty}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Services */}
        <section id="services" className="space-y-4">
          <h2 className="text-2xl font-semibold text-[#172033]">Services &amp; Treatments</h2>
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
            Book Now
          </Link>
        </section>

        {/* 7 & 8. Facilities & Testimonials */}
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#172033]">Clinic Facilities</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#667085]">
              <li>Digital appointment scheduling &amp; live token updates</li>
              <li>Clean, sanitized consultation rooms</li>
              <li>Transparent consultation fees</li>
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
          Book Appointment
        </Link>
      </div>
    </div>
  );
}
