import { NextResponse, type NextRequest } from "next/server";
import { isMaintenanceEnabled } from "@/lib/db";

const noStore = { "Cache-Control": "no-store" };

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/api/maintenance" || !isMaintenanceEnabled()) return NextResponse.next();

  const read = request.method === "GET" || request.method === "HEAD";
  if (pathname === "/maintenance" && read) return NextResponse.next();
  if (!read || pathname.startsWith("/api/")) {
    return NextResponse.json({ message: "서비스 점검 중입니다." }, { status: 503, headers: noStore });
  }
  const destination = request.nextUrl.clone();
  destination.pathname = "/maintenance";
  destination.search = "";
  return NextResponse.redirect(destination, { headers: noStore });
}

export const config = {
  matcher: ["/((?!_next/static/|_next/image|_next/webpack-hmr|favicon.ico).*)"],
};
