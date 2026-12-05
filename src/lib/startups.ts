import seedRecords from "@/data/startups.json";

export type StartupRecord = {
  id: string;
  name: string;
  website: string;
  industry: string;
  description: string;
  location: string;
  stage: string;
  founderName: string;
  founderRole: string;
  founderProfileUrl: string | null;
  founderProfileStatus: string;
  founderContact: {
    email: string | null;
    status: string;
  };
  relevantSkills: string[];
  whyWork: string;
  funding: string;
  employees: string;
  founded: string;
  logo: string;
  color: string;
  tags: string[];
  score: number;
  signal: string;
};

export const startups: StartupRecord[] = seedRecords;
