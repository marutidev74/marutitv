import { NextResponse } from "next/server";

/**
 * TV stream viewer: block camera/microphone for this route so the browser does not
 * prompt on join. Remote A/V still works; local capture is denied at the policy layer.
 */
export function middleware(request) {
  const response = NextResponse.next();
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), display-capture=()"
  );
  return response;
}

export const config = {
  matcher: "/stream/:path*",
};
