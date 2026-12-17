import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getHeroState } from "@/lib/db";
import { dispatchEnquiryPushWebhook } from "@/lib/events";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let targetUrl = getHeroState().enquiry_webhook_url;
  try {
    const body = (await request.json()) as { url?: string };
    if (body.url?.trim()) targetUrl = body.url.trim();
  } catch {
    // Use saved URL
  }

  if (!targetUrl) {
    return NextResponse.json(
      { error: "Enter a push webhook URL first." },
      { status: 400 }
    );
  }

  const result = await dispatchEnquiryPushWebhook(targetUrl, {
    id: 0,
    name: "Test Visitor",
    email: "test@example.com",
    project_type: "Mobile Push Verification",
    budget: "Let's discuss",
    message:
      "This is a test notification from Ahmed Adil Studio CMS. Real enquiries will arrive just like this!",
    status: "new",
    created_at: new Date().toISOString(),
  });

  if (!result.delivered) {
    return NextResponse.json(
      {
        error:
          result.error ||
          `Webhook responded with HTTP ${result.status ?? "error"}`,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, status: result.status });
}
