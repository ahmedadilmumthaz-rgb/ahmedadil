import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { rotateWebhookToken } from "@/lib/db";

export async function POST() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const next = rotateWebhookToken();
  return NextResponse.json({ heroState: next });
}
