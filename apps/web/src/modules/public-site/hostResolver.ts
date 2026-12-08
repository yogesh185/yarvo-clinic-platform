const PRIMARY_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "yarvohealth.in",
  "www.yarvohealth.in",
  "app.yarvohealth.in",
]);

export function normalizeHostname(hostHeader: string | null | undefined): string {
  if (!hostHeader) return "";
  return hostHeader.split(":")[0]?.trim().toLowerCase() ?? "";
}

export function isPrimaryAppHost(hostname: string): boolean {
  return PRIMARY_HOSTS.has(hostname) || hostname.endsWith(".vercel.app");
}

export function extractSubdomainSlug(hostname: string, rootDomain = "yarvohealth.in"): string | null {
  if (!hostname.endsWith(`.${rootDomain}`)) return null;
  const sub = hostname.slice(0, -(rootDomain.length + 1));
  if (!sub || sub.includes(".") || sub === "www" || sub === "app" || sub === "platform") {
    return null;
  }
  return sub;
}

export function getPublicClinicCacheTag(slug: string): string {
  return `clinic-public:${slug.toLowerCase()}`;
}
