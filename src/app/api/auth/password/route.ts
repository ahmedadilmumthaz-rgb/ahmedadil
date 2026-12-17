import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getAdminByEmail, updateAdminPassword } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await request.json()) as {
    currentPassword?: string;
    newPassword?: string;
  };
  const currentPassword = body.currentPassword || "";
  const newPassword = body.newPassword || "";

  if (newPassword.length < 6) {
    return NextResponse.json(
      { error: "New password must be at least 6 characters." },
      { status: 400 }
    );
  }
  const user = getAdminByEmail(session.email);
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 400 }
    );
  }
  updateAdminPassword(user.id, newPassword);
  return NextResponse.json({ ok: true });
}
