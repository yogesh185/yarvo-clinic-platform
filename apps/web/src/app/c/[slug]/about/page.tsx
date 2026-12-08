import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@yarvo/ui";
import { PublicClinicHeader } from "@/components/public-site/PublicClinicHeader";
import { getCachedPublicClinic } from "@/modules/public-site/service";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function PublicClinicAboutPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const clinic = await getCachedPublicClinic(slug);
  if (!clinic) notFound();

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      <PublicClinicHeader clinic={clinic} />
      <main className="mx-auto max-w-6xl space-y-8 px-6 py-10">
        <Breadcrumbs
          items={[
            { label: clinic.name, href: `/c/${clinic.slug}` },
            { label: "About & Hours" },
          ]}
          renderLink={(item, cls) => (
            <Link href={item.href ?? `/c/${clinic.slug}`} className={cls}>
              {item.label}
            </Link>
          )}
        />
        <h1 className="text-3xl font-bold text-[#172033]">About {clinic.name}</h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[#667085]">
          {clinic.about || clinic.tagline}
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#172033]">Address &amp; Contact</h2>
            <p className="mt-2 text-sm text-[#667085]">
              {clinic.addressLine1}, {clinic.city}, {clinic.state} {clinic.pincode}
            </p>
            {clinic.phone && <p className="mt-2 text-sm font-medium text-[#172033]">{clinic.phone}</p>}
          </div>
          <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#172033]">Opening Hours</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-[#667085]">
              {clinic.workingHours.map((h) => (
                <li key={h.dayOfWeek} className="flex justify-between">
                  <span>{DAY_NAMES[h.dayOfWeek]}</span>
                  <span>{h.isClosed ? "Closed" : `${h.opensAt ?? ""} – ${h.closesAt ?? ""}`}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}
