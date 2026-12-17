import DynamicHero from "@/components/DynamicHero";
import ProjectShowcase from "@/components/ProjectShowcase";
import AboutSection from "@/components/AboutSection";
import ContactSection from "@/components/ContactSection";
import {
  getHeroActions,
  getHeroState,
  getProjects,
  getSiteSettings,
} from "@/lib/db";
import { resolveHeroWeather } from "@/lib/weather";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = getSiteSettings();
  const rawHeroState = getHeroState();
  const publicHeroState = { ...rawHeroState, webhook_token: "" };
  const actions = getHeroActions(false);
  const activeAction =
    actions.find((a) => a.id === rawHeroState.active_action_id) ?? actions[0];
  const projects = getProjects(false);
  const weather = await resolveHeroWeather(rawHeroState);

  return (
    <>
      <DynamicHero
        settings={settings}
        heroState={publicHeroState}
        actions={actions}
        activeAction={activeAction}
        weather={weather}
      />
      <ProjectShowcase
        projects={projects}
        eyebrow={settings.work_eyebrow}
        heading={settings.work_heading}
        intro={settings.work_intro}
      />
      <AboutSection settings={settings} />
      <ContactSection settings={settings} />
    </>
  );
}
