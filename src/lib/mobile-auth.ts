import crypto from "crypto";
import { NextResponse } from "next/server";
import { getAdminSession } from "./auth";
import { getHeroState } from "./db";

export const MOBILE_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, X-API-Key, X-Webhook-Token",
  "Access-Control-Max-Age": "86400",
};

export function mobileOptionsResponse() {
  return new NextResponse(null, {
    status: 204,
    headers: MOBILE_CORS_HEADERS,
  });
}

export function mobileJson(data: unknown, init?: { status?: number }) {
  return NextResponse.json(data, {
    status: init?.status ?? 200,
    headers: MOBILE_CORS_HEADERS,
  });
}

function timingSafeMatch(provided: string | null, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided.trim());
  const b = Buffer.from(expected.trim());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function extractMobileToken(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  const apiKey =
    request.headers.get("x-api-key") || request.headers.get("x-webhook-token");
  if (apiKey) return apiKey.trim();
  const url = new URL(request.url);
  const queryToken = url.searchParams.get("token");
  if (queryToken) return queryToken.trim();
  return null;
}

/**
 * Authorizes a Mobile API request via either:
 * 1) Bearer / X-API-Key / ?token= matching hero_state.webhook_token, OR
 * 2) An active Studio CMS admin session cookie (for same-origin /remote PWA convenience)
 */
export async function authorizeMobileRequest(request: Request): Promise<boolean> {
  const state = getHeroState();
  const token = extractMobileToken(request);
  if (token && timingSafeMatch(token, state.webhook_token)) {
    return true;
  }
  const session = await getAdminSession();
  return Boolean(session);
}

export function getPublicOrigin(request: Request): string {
  const proto = request.headers.get("x-forwarded-proto") || "http";
  const host =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    new URL(request.url).host;
  return `${proto}://${host}`;
}

export function toAbsoluteAssetUrl(assetPath: string, origin: string): string {
  if (!assetPath) return "";
  if (/^https?:\/\//i.test(assetPath)) return assetPath;
  const normalized = assetPath.startsWith("/") ? assetPath : `/${assetPath}`;
  return `${origin}${normalized}`;
}
