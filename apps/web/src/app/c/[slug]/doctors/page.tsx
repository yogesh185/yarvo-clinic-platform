import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@yarvo/ui";
import { PublicClinicHeader } from "@/components/public-site/PublicClinicHeader";
import { getCachedPublicClinic } from "@/modules/public-site/service";

export default async function PublicClinicDoctorsPage({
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
            { label: "Doctors" },
          ]}
          renderLink={(item, cls) => (
            <Link href={item.href ?? `/c/${clinic.slug}`} className={cls}>
              {item.label}
            </Link>
          )}
        />
        <h1 className="text-3xl font-bold text-[#172033]">Our Doctors</h1>
        <div className="grid gap-4 md:grid-cols-3">
          {clinic.doctors.map((doc) => (
            <div key={doc.id} className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
              <h2 className="text-lg font-semibold text-[#172033]">{doc.fullName}</h2>
              <p className="text-xs font-medium text-[#315CFF]">{doc.qualification}</p>
              <p className="mt-2 text-sm text-[#667085]">{doc.bio || doc.specialty}</p>
              <Link
                href={`/c/${clinic.slug}/book`}
                style={{ backgroundColor: clinic.primaryColor }}
                className="mt-5 inline-flex h-9 items-center rounded-[8px] px-4 text-xs font-medium text-white"
              >
                Book with {doc.fullName.split(" ")[0]}
              </Link>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
