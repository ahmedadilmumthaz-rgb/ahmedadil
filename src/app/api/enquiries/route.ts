import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { createEnquiry, getEnquiries, getHeroState } from "@/lib/db";
import {
  dispatchEnquiryPushWebhook,
  publishMobileEvent,
} from "@/lib/events";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ enquiries: getEnquiries() });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      project?: string;
      project_type?: string;
      budget?: string;
      message?: string;
    };

    const name = (body.name || "").trim();
    const email = (body.email || "").trim();
    const projectType = (body.project_type || body.project || "").trim();
    const budget = (body.budget || "").trim();
    const message = (body.message || "").trim();

    if (!name || !email || !projectType || !message) {
      return NextResponse.json(
        { error: "Please fill in your name, email, project type, and message." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    const enquiry = createEnquiry({
      name,
      email,
      project_type: projectType,
      budget,
      message,
    });

    // Notify connected mobile apps via SSE + optional outbound push webhook
    publishMobileEvent("enquiry.created", enquiry);
    const state = getHeroState();
    if (state.enquiry_webhook_url) {
      dispatchEnquiryPushWebhook(state.enquiry_webhook_url, enquiry).catch(
        () => {}
      );
    }

    return NextResponse.json(
      { ok: true, id: enquiry.id, message: "Thank you — your enquiry has been received." },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not save your enquiry. Please try again." },
      { status: 500 }
    );
  }
}
