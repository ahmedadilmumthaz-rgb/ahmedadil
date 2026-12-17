import { deleteEnquiry, updateEnquiryStatus } from "@/lib/db";
import { publishMobileEvent } from "@/lib/events";
import {
  authorizeMobileRequest,
  mobileJson,
  mobileOptionsResponse,
} from "@/lib/mobile-auth";
import type { Enquiry } from "@/lib/types";

const VALID_STATUSES: Enquiry["status"][] = [
  "new",
  "read",
  "replied",
  "archived",
];

export function OPTIONS() {
  return mobileOptionsResponse();
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await authorizeMobileRequest(request))) {
    return mobileJson({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return mobileJson({ error: "Invalid enquiry ID" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as { status?: Enquiry["status"] };
    if (!body.status || !VALID_STATUSES.includes(body.status)) {
      return mobileJson(
        { error: "Status must be one of: new, read, replied, archived" },
        { status: 400 }
      );
    }
    const updated = updateEnquiryStatus(numericId, body.status);
    if (!updated) {
      return mobileJson({ error: "Enquiry not found" }, { status: 404 });
    }
    publishMobileEvent("enquiry.updated", updated);
    return mobileJson({ ok: true, enquiry: updated });
  } catch {
    return mobileJson({ error: "Invalid JSON payload" }, { status: 400 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await authorizeMobileRequest(request))) {
    return mobileJson({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return mobileJson({ error: "Invalid enquiry ID" }, { status: 400 });
  }
  const ok = deleteEnquiry(numericId);
  return mobileJson({ ok });
}
