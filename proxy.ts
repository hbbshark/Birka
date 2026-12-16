import { createServerClient } from "@supabase/ssr";
import { transport } from "@/lib/supabase/transport";
import { NextResponse, userAgent, type NextRequest } from "next/server";
import { shouldShowDesktopPreview } from "@/lib/desktop-preview";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (shouldShowDesktopPreview({ method: request.method, destination: request.headers.get("sec-fetch-dest"), deviceType: userAgent(request).device.type, path, rsc: request.headers.has("rsc") })) {
    const destination = request.nextUrl.clone();
    destination.pathname = "/preview";
    destination.search = "";
    destination.searchParams.set("screen", path + request.nextUrl.search);
    const preview = NextResponse.rewrite(destination);
    preview.headers.set("Cache-Control", "private, no-store");
    return preview;
  }
  let response = NextResponse.next({ request });
  response.headers.set("Cache-Control", "private, no-store");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const protectedPage = !["/login", "/login/test", "/signup"].includes(path) && !path.startsWith("/auth/");
  function login() {
    const destination = request.nextUrl.clone();
    destination.pathname = "/login";
    destination.search = "";
    const next = NextResponse.redirect(destination);
    response.cookies.getAll().forEach(cookie => next.cookies.set(cookie));
    next.headers.set("Cache-Control", "private, no-store");
    return next;
  }
  if (!url || !key) return protectedPage ? login() : response;

  const supabase = createServerClient(url, key, {
    ...transport,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
        response.headers.set("Cache-Control", "private, no-store");
      },
    },
  });
  try {
    const { data } = await supabase.auth.getClaims();
    if (protectedPage && !data?.claims) return login();
  } catch {
    // The page/action performs its own verified check and shows a retry message.
    // Do not log cookie values, user records or provider error objects.
    if (protectedPage) return login();
  }
  return response;
}

export const config = {
  matcher: ["/", "/admin/:path*", "/account/:path*", "/login/:path*", "/signup", "/auth/:path*", "/requests/:path*", "/services/:path*", "/bookings/:path*", "/door/:path*", "/chat/:path*"],
};
