import { NextResponse, type NextRequest } from "next/server";

const AUTH_COOKIE = "mr-and-mrs-auth";

let cachedExpected: Promise<string> | null = null;

async function expectedToken(password: string): Promise<string> {
  if (!cachedExpected) {
    cachedExpected = (async () => {
      const data = new TextEncoder().encode(`${password}::mr-and-mrs::`);
      const hash = await crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(hash))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    })();
  }
  return cachedExpected;
}

export async function proxy(req: NextRequest) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (pathname === "/login" || pathname.startsWith("/api/login")) {
    return NextResponse.next();
  }

  const cookie = req.cookies.get(AUTH_COOKIE)?.value;
  const expected = await expectedToken(password);
  if (cookie && cookie === expected) {
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set(
    "next",
    pathname === "/" ? "/" : pathname + req.nextUrl.search
  );
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/|favicon\\.ico|.*\\.(?:png|jpe?g|webp|svg|gif|ico)$).*)"],
};
