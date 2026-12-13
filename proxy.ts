import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Garde d'accès : sans cookie de session, redirige vers /login.
 * Le cookie est posé par l'adaptateur mock (démo) ou par le backend réel.
 * Les rôles sont appliqués côté UI (`can()`) et DOIVENT être revérifiés par le backend.
 */
export const SESSION_COOKIE = "xg_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const connecte = request.cookies.has(SESSION_COOKIE);

  if (!connecte && pathname !== "/login") {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (connecte && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Exclut les assets statiques et l'optimisation d'images.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
