export function shouldShowDesktopPreview({ method, destination, deviceType, path, rsc = false }: {
  method: string; destination: string | null; deviceType?: string; path: string; rsc?: boolean;
}) {
  return method === "GET" && destination === "document" && !rsc
    && (!deviceType || deviceType === "desktop")
    && path !== "/auth" && !path.startsWith("/auth/")
    && path !== "/preview" && !path.startsWith("/preview/");
}

export function previewScreenPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  try {
    const url = new URL(value, "https://birka.invalid");
    if (url.origin !== "https://birka.invalid" || /^\/preview(?:\/|$)/.test(decodeURIComponent(url.pathname))) return "/";
    return url.pathname + url.search + url.hash;
  } catch { return "/"; }
}
