import Link from "next/link";
import type { PublicClinicDto } from "@/modules/public-site/allowlist";

export function PublicClinicHeader({ clinic }: { clinic: PublicClinicDto }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E7EC] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href={`/c/${clinic.slug}`} className="text-lg font-bold text-[#172033]">
          {clinic.name}
        </Link>
        <nav aria-label="Clinic navigation" className="hidden items-center gap-6 text-sm text-[#667085] md:flex">
          <Link href={`/c/${clinic.slug}/services`} className="hover:text-[#172033]">
            Services
          </Link>
          <Link href={`/c/${clinic.slug}/doctors`} className="hover:text-[#172033]">
            Doctors
          </Link>
          <Link href={`/c/${clinic.slug}/about`} className="hover:text-[#172033]">
            About &amp; Hours
          </Link>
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
  );
}
