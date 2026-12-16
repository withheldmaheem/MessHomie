import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function markPrivate(response: NextResponse) {
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
}

export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === "/bn") {
    request.cookies.set("messhub-locale", "bn");
    const localizedResponse = NextResponse.next({ request });
    localizedResponse.cookies.set("messhub-locale", "bn", { path: "/", maxAge: 31536000, sameSite: "lax" });
    return localizedResponse;
  }
  let response = NextResponse.next({ request });
  type CookieToSet = { name: string; value: string; options?: Parameters<typeof response.cookies.set>[2] };
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  if (path.startsWith("/app") && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/sign-in";
    url.searchParams.set("next", path);
    return markPrivate(NextResponse.redirect(url));
  }
  if (user && (path === "/auth/sign-in" || path === "/auth/sign-up")) {
    const url = request.nextUrl.clone();
    url.pathname = "/app";
    url.search = "";
    return markPrivate(NextResponse.redirect(url));
  }
  return markPrivate(response);
}

export const config = { matcher: ["/app/:path*", "/auth/:path*", "/bn"] };
