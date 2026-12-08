import { ClinicAppShell } from "@/components/ClinicAppShell";

export default function AppSectionLayout({ children }: { children: React.ReactNode }) {
  return <ClinicAppShell>{children}</ClinicAppShell>;
}
