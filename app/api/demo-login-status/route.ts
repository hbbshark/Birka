import { loginRequestHost, testLoginAllowed } from "@/lib/test-login-policy";

// Temporary Preview-only diagnostics. Never reads account credentials or cookies.
export async function GET(request: Request) {
  if (process.env.VERCEL_ENV !== "preview") return new Response(null, { status: 404 });
  const host = loginRequestHost(request.headers);
  const productionMode = process.env.NODE_ENV === "production";
  const enabled = process.env.BIRKA_DEMO_LOGIN_ENABLED === "true";
  const hostsConfigured = !!process.env.BIRKA_DEMO_LOGIN_HOSTS;
  const hostAllowed = testLoginAllowed("production", undefined, host, "true", process.env.BIRKA_DEMO_LOGIN_HOSTS);
  return Response.json({
    diagnostic: "preview-login-v1",
    host: host && /^[a-z0-9.-]{1,253}$/i.test(host) ? host : "invalid-or-missing",
    productionMode, enabled, hostsConfigured, hostAllowed,
    shouldShowButtons: productionMode && enabled && hostAllowed,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
