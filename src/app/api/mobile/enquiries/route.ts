import { getEnquiries } from "@/lib/db";
import {
  authorizeMobileRequest,
  mobileJson,
  mobileOptionsResponse,
} from "@/lib/mobile-auth";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return mobileOptionsResponse();
}

export async function GET(request: Request) {
  if (!(await authorizeMobileRequest(request))) {
    return mobileJson({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const statusFilter = (url.searchParams.get("status") || "all").toLowerCase();
  const sinceIdRaw = url.searchParams.get("sinceId");
  const sinceRaw = url.searchParams.get("since");
  const limitRaw = Number(url.searchParams.get("limit") || 50);
  const limit = Number.isFinite(limitRaw)
    ? Math.min(200, Math.max(1, limitRaw))
    : 50;

  const all = getEnquiries();
  const unreadCount = all.filter((e) => e.status === "new").length;

  let filtered = all;
  if (statusFilter !== "all") {
    filtered = filtered.filter((e) => e.status === statusFilter);
  }
  if (sinceIdRaw && Number.isFinite(Number(sinceIdRaw))) {
    const sinceId = Number(sinceIdRaw);
    filtered = filtered.filter((e) => e.id > sinceId);
  }
  if (sinceRaw) {
    const sinceMs = Date.parse(sinceRaw);
    if (Number.isFinite(sinceMs)) {
      filtered = filtered.filter((e) => {
        const createdMs = Date.parse(e.created_at.replace(" ", "T") + "Z");
        return Number.isFinite(createdMs) && createdMs > sinceMs;
      });
    }
  }

  return mobileJson({
    serverTime: new Date().toISOString(),
    total: all.length,
    unreadCount,
    enquiries: filtered.slice(0, limit),
  });
}
