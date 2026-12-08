import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@yarvo/ui";
import { PublicClinicHeader } from "@/components/public-site/PublicClinicHeader";
import { getCachedPublicClinic } from "@/modules/public-site/service";

export default async function PublicClinicServicesPage({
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
      <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
        <Breadcrumbs
          items={[
            { label: clinic.name, href: `/c/${clinic.slug}` },
            { label: "Services" },
          ]}
          renderLink={(item, cls) => (
            <Link href={item.href ?? `/c/${clinic.slug}`} className={cls}>
              {item.label}
            </Link>
          )}
        />
        <h1 className="text-3xl font-bold text-[#172033]">Services &amp; Treatments</h1>
        <div className="grid gap-4 md:grid-cols-3">
          {clinic.services.map((svc) => (
            <div key={svc.id} className="flex flex-col justify-between rounded-[12px] border border-[#E4E7EC] bg-white p-6">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#172033]">{svc.name}</h2>
                  <span className="font-semibold text-[#172033]">
                    ₹{(svc.amountPaise / 100).toFixed(0)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#667085]">{svc.durationMinutes} mins</p>
                <p className="mt-2 text-sm text-[#667085]">{svc.description}</p>
              </div>
              <Link
                href={`/c/${clinic.slug}/book`}
                style={{ backgroundColor: clinic.primaryColor }}
                className="mt-5 inline-flex h-9 items-center justify-center rounded-[8px] px-4 text-xs font-medium text-white"
              >
                Book This Service
              </Link>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
