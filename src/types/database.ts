export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// Row shapes are `type` aliases (not interfaces): supabase-js requires rows to
// be assignable to Record<string, unknown>, which interfaces are not.
type TableDefinition<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export type ProfileRow = {
  id: string;
  created_at: string;
  name: string | null;
  initials: string | null;
  url: string | null;
  location: string | null;
  location_link: string | null;
  descriptions: string | null;
  summary: string | null;
  avatar_url: string | null;
  contact: Json | null;
  skills: string | null;
}; 

export type ProjectRow = {
  id: number;
  created_at: string;
  title: string | null;
  active: string | null;
  description: string | null;
  href: string | null;
  dates: string | null;
  technologies: string | null;
  image_url: string | null;
  video_url: string | null;
  links: Json | null;
  profile_id: string | null;
};

export type WorkExperienceRow = {
  id: number;
  created_at: string;
  company: string | null;
  title: string | null;
  location: string | null;
  logo_url: string | null;
  href: string | null;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  badge: string | null;
  profile_id: string | null;
};

export type EducationRow = {
  id: number;
  created_at: string;
  school: string | null;
  degree: string | null;
  logo_url: string | null;
  href: string | null;
  start_date: string | null;
  end_date: string | null;
  profile_id: string | null;
};

export type EventRow = {
  id: number;
  created_at: string;
  profile_id: string | null;
  title: string;
  event_type: string | null;
  description: string | null;
  display_date: string | null;
  image_url: string | null;
  sort_order: number | null;
};

export type PortfolioData = {
  profile: ProfileRow;
  projects: ProjectRow[];
  workExperience: WorkExperienceRow[];
  education: EducationRow[];
  events: EventRow[];
};

export type ContactMessageRow = {
  id: number;
  created_at: string;
  name: string;
  email: string | null;
  subject: string | null;
  message: string;
  is_read: boolean;
};

export interface Database {
  public: {
    Tables: {
      profiles: TableDefinition<ProfileRow>;
      projects: TableDefinition<ProjectRow>;
      work_experience: TableDefinition<WorkExperienceRow>;
      education: TableDefinition<EducationRow>;
      events: TableDefinition<EventRow>;
      contact_messages: TableDefinition<ContactMessageRow>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
