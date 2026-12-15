import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = ["/login", "/no-access"];
const COOKIE = "ts_session";

// Cheap gate only: no cookie → login. The cookie's signature, expiry and the
// member's role are verified server-side in requireMember() on every request.
export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (PUBLIC.some((p) => path.startsWith(p)) || req.cookies.has(COOKIE)) return NextResponse.next();
  if (path.startsWith("/api/")) return new NextResponse("unauthorized", { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
