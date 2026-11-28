import IntroOverlay from "../components/intro/IntroOverlay";
import Navbar from "../components/Navbar";
import Contact from "../components/sections/Contact";
import Events from "../components/sections/Events";
import Footer from "../components/sections/Footer";
import Hero from "../components/sections/Hero";
import Projects from "../components/sections/Projects";
import Resume from "../components/sections/Resume";
import TechStack from "../components/sections/TechStack";
import {
  fallbackEducation,
  fallbackEvents,
  fallbackPortfolioData,
  fallbackProfile,
  fallbackProjects,
  fallbackWorkExperience,
} from "../lib/fallback-data";
import { splitList } from "../lib/data-utils";
import { introInitScript } from "../lib/intro-script";
import { getSupabaseClient } from "../lib/supabase";
import type {
  EducationRow,
  EventRow,
  PortfolioData,
  ProjectRow,
  WorkExperienceRow,
} from "../types/database";

export const revalidate = 300;

export default async function Home() {
  const data = await getPortfolioData();

  const nameParts = (data.profile.name ?? "Annas Sovianto").trim().split(/\s+/);
  const introTitles = splitList(data.profile.descriptions);
  const introImages = data.events.flatMap((event) =>
    event.image_url ? [{ src: event.image_url, title: event.title }] : [],
  );

  return (
    <main className="relative overflow-x-clip">
      {/* Must run before the overlay paints to decide whether the intro shows. */}
      <script dangerouslySetInnerHTML={{ __html: introInitScript }} />
      <IntroOverlay
        firstName={nameParts[0] ?? "Annas"}
        lastName={nameParts.slice(1).join(" ")}
        initials={data.profile.initials ?? "AS"}
        titles={
          introTitles.length > 0
            ? introTitles
            : ["Software Engineer and AI Builder"]
        }
        location={data.profile.location ?? "Indonesia"}
        images={introImages}
      />
      <Navbar
        initials={data.profile.initials ?? "AS"}
        name={data.profile.name ?? "Annas"}
      />
      <Hero profile={data.profile} />
      <Resume education={data.education} workExperience={data.workExperience} />
      <TechStack />
      <Projects projects={data.projects} />
      <Events events={data.events} />
      <Contact profile={data.profile} />
      <Footer profile={data.profile} />
    </main>
  );
}

async function getPortfolioData(): Promise<PortfolioData> {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return fallbackPortfolioData;
  }

  const [
    profileResult,
    projectsResult,
    workResult,
    educationResult,
    eventsResult,
  ] = await Promise.all([
    supabase.from("profiles").select("*").limit(1).maybeSingle(),
    supabase
      .from("projects")
      .select("*")
      .eq("active", "true")
      .order("id", { ascending: true }),
    supabase
      .from("work_experience")
      .select("*")
      .order("id", { ascending: true }),
    supabase.from("education").select("*").order("id", { ascending: true }),
    supabase
      .from("events")
      .select("*")
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("id", { ascending: true }),
  ]);

  const errors = [
    profileResult.error,
    projectsResult.error,
    workResult.error,
    educationResult.error,
    eventsResult.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    console.warn(
      "Supabase portfolio fetch failed, rendering fallback data:",
      errors.map((error) => error?.message).join("; "),
    );

    return fallbackPortfolioData;
  }

  return {
    profile: profileResult.data ?? fallbackProfile,
    projects: withFallback<ProjectRow>(projectsResult.data, fallbackProjects),
    workExperience: withFallback<WorkExperienceRow>(
      workResult.data,
      fallbackWorkExperience,
    ),
    education: withFallback<EducationRow>(
      educationResult.data,
      fallbackEducation,
    ),
    events: withFallback<EventRow>(eventsResult.data, fallbackEvents),
  };
}

function withFallback<Row>(rows: Row[] | null, fallbackRows: Row[]): Row[] {
  return rows && rows.length > 0 ? rows : fallbackRows;
}
