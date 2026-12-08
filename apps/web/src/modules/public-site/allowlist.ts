export interface PublicClinicDto {
  slug: string;
  name: string;
  specialty: "dental" | "general_physician" | "physiotherapy";
  tagline: string;
  about: string;
  phone: string;
  whatsappNumber: string;
  addressLine1: string;
  city: string;
  state: string;
  pincode: string;
  primaryColor: string;
  autoConfirm: boolean;
  primaryBranchId: string | null;
  services: Array<{
    id: string;
    name: string;
    description: string;
    durationMinutes: number;
    amountPaise: number;
  }>;
  doctors: Array<{
    id: string;
    fullName: string;
    qualification: string;
    specialty: string;
    bio: string;
  }>;
  workingHours: Array<{
    dayOfWeek: number;
    opensAt: string | null;
    closesAt: string | null;
    isClosed: boolean;
  }>;
}

/**
 * Explicit allowlist mapper: strips internal fields (tenant_id, user_id, registration_number, private emails).
 */
export function toPublicClinicDto(raw: {
  slug: string;
  name: string;
  specialty: string | null;
  profile: {
    display_name?: string;
    tagline?: string;
    about?: string;
    phone?: string;
    whatsapp_number?: string;
    address_line1?: string;
    city?: string;
    state?: string;
    pincode?: string;
  } | null;
  branding: { primary_color?: string } | null;
  bookingSettings: { auto_confirm?: boolean } | null;
  primaryBranchId: string | null;
  services: Array<{
    id: string;
    name: string;
    description: string;
    duration_minutes: number;
    clinic_service_prices?: Array<{ amount_paise: number }> | { amount_paise: number } | null;
  }>;
  doctors: Array<{
    id: string;
    full_name: string;
    qualification: string;
    specialty: string;
    bio: string;
  }>;
  workingHours: Array<{
    day_of_week: number;
    opens_at: string | null;
    closes_at: string | null;
    is_closed: boolean;
  }>;
}): PublicClinicDto {
  const spec =
    raw.specialty === "general_physician" || raw.specialty === "physiotherapy"
      ? raw.specialty
      : "dental";

  return {
    slug: raw.slug,
    name: raw.profile?.display_name || raw.name,
    specialty: spec,
    tagline: raw.profile?.tagline ?? "",
    about: raw.profile?.about ?? "",
    phone: raw.profile?.phone ?? "",
    whatsappNumber: raw.profile?.whatsapp_number ?? "",
    addressLine1: raw.profile?.address_line1 ?? "",
    city: raw.profile?.city ?? "",
    state: raw.profile?.state ?? "",
    pincode: raw.profile?.pincode ?? "",
    primaryColor: raw.branding?.primary_color ?? "#315CFF",
    autoConfirm: raw.bookingSettings?.auto_confirm ?? true,
    primaryBranchId: raw.primaryBranchId,
    services: raw.services.map((s) => {
      const priceObj = Array.isArray(s.clinic_service_prices)
        ? s.clinic_service_prices[0]
        : s.clinic_service_prices;
      return {
        id: s.id,
        name: s.name,
        description: s.description,
        durationMinutes: s.duration_minutes,
        amountPaise: priceObj?.amount_paise ?? 0,
      };
    }),
    doctors: raw.doctors.map((d) => ({
      id: d.id,
      fullName: d.full_name,
      qualification: d.qualification,
      specialty: d.specialty,
      bio: d.bio,
    })),
    workingHours: raw.workingHours.map((h) => ({
      dayOfWeek: h.day_of_week,
      opensAt: h.opens_at,
      closesAt: h.closes_at,
      isClosed: h.is_closed,
    })),
  };
}
