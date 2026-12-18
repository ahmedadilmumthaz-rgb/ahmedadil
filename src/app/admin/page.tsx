import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import {
  getEnquiries,
  getGalleryItems,
  getHeroActions,
  getHeroState,
  getProjects,
  getSiteSettings,
} from "@/lib/db";
import { getR2StorageStatus } from "@/lib/r2";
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
  const gallery = getGalleryItems({ includeDrafts: true });
  const settings = getSiteSettings();
  const enquiries = getEnquiries();
  const weather = await resolveHeroWeather(heroState);
  const storageStatus = getR2StorageStatus();

  return (
    <AdminDashboard
      user={{ name: session.name, email: session.email }}
      initialHeroState={heroState}
      initialActions={actions}
      initialProjects={projects}
      initialGallery={gallery}
      initialSettings={settings}
      initialEnquiries={enquiries}
      initialWeather={weather}
      storageStatus={storageStatus}
    />
  );
}
