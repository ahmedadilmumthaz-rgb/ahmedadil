import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import {
  getEnquiries,
  getHeroActions,
  getHeroState,
  getProjects,
  getSiteSettings,
} from "@/lib/db";
import { resolveHeroWeather } from "@/lib/weather";
import AdminDashboard from "@/components/admin/AdminDashboard";
import "./admin.css";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const heroState = getHeroState();
  const actions = getHeroActions(true);
  const projects = getProjects(true);
  const settings = getSiteSettings();
  const enquiries = getEnquiries();
  const weather = await resolveHeroWeather(heroState);

  return (
    <AdminDashboard
      user={{ name: session.name, email: session.email }}
      initialHeroState={heroState}
      initialActions={actions}
      initialProjects={projects}
      initialSettings={settings}
      initialEnquiries={enquiries}
      initialWeather={weather}
    />
  );
}
