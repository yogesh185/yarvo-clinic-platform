import type { Metadata } from "next";
import { PlatformAppShell } from "@/components/PlatformAppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "YARVO Platform Admin",
  description: "Isolated internal SaaS administration console.",
};

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F7F8FA] text-[#172033] antialiased">
        <PlatformAppShell>{children}</PlatformAppShell>
      </body>
    </html>
  );
}
