import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { ROLE_ALLOWED_PATHS, ROLE_HOME, type Role } from "./lib/enums";

const SESSION_COOKIE = "sns_session";
const PUBLIC_PATHS = ["/login"];

function secretKey() {
  return new TextEncoder().encode(process.env.AUTH_SECRET);
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    PUBLIC_PATHS.some((p) => pathname.startsWith(p)) ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  try {
    const { payload } = await jwtVerify(token, secretKey());
    const role = payload.role as Role;

    if (pathname === "/") {
      return NextResponse.redirect(new URL(ROLE_HOME[role] ?? "/login", req.url));
    }

    const allowed = ROLE_ALLOWED_PATHS[role] ?? [];
    const isAllowed = allowed.some((p) => pathname.startsWith(p));
    if (!isAllowed) {
      return NextResponse.redirect(new URL(ROLE_HOME[role] ?? "/login", req.url));
    }

    return NextResponse.next();
  } catch {
    const res = NextResponse.redirect(new URL("/login", req.url));
    res.cookies.delete(SESSION_COOKIE);
    return res;
  }
}

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};
