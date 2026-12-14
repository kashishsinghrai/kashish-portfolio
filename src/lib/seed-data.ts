export type SnapshotSkillLevel = "CORE" | "COMFORTABLE" | "LEARNING";
export type SnapshotStatus = "DRAFT" | "PUBLISHED";

export interface SnapshotSetting {
  siteTitle: string;
  siteDescription: string;
  heroChipText: string;
  showOpenToWork: boolean;
  heroHeading: string;
  heroSubheading: string;
  aboutBio: string;
  aboutFocus: string[];
  avatarUrl: string;
  resumeUrl: string;
  resumeFilename: string;
  contactEmail: string;
  githubUrl: string;
  linkedinUrl: string;
  siteUrl: string;
  navojitTitle: string;
  navojitText: string;
  footerText: string;
  defaultTheme: string;
  showProjectsNav: boolean;
  showAboutNav: boolean;
  showResumeNav: boolean;
  showContactNav: boolean;
  showBlogNav: boolean;
}

export interface SnapshotProject {
  id: string;
  title: string;
  slug: string;
  summary: string;
  longDescription: string;
  role: string | null;
  problem: string | null;
  approach: string | null;
  architectureDiagram: string | null;
  challenges: string | null;
  results: string | null;
  techTags: string[];
  liveUrl: string | null;
  githubUrl: string | null;
  docsUrl: string | null;
  coverImage: string | null;
  featured: boolean;
  startDate: string | null;
  endDate: string | null;
  status: SnapshotStatus;
  sortOrder: number;
  images: Array<{
    id: string;
    url: string;
    alt: string;
    caption: string | null;
    sortOrder: number;
  }>;
}

export interface SnapshotSkillCategory {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  skills: Array<{
    id: string;
    name: string;
    level: SnapshotSkillLevel;
    icon: string | null;
    sortOrder: number;
  }>;
}

export interface SnapshotExperience {
  id: string;
  title: string;
  organization: string;
  type: string;
  startDate: string;
  endDate: string | null;
  description: string;
  certificateRef: string | null;
  certificateUrl: string | null;
  status: SnapshotStatus;
  sortOrder: number;
}

export interface SnapshotAchievement {
  id: string;
  title: string;
  issuer: string;
  year: string;
  description: string | null;
  url: string | null;
  status: SnapshotStatus;
  sortOrder: number;
}

export interface SnapshotPost {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  coverImage: string | null;
  readTime: number;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
  status: SnapshotStatus;
  sortOrder: number;
  tags: string[];
}

export interface PortfolioSnapshot {
  generatedAt: string;
  setting: SnapshotSetting;
  projects: SnapshotProject[];
  skillCategories: SnapshotSkillCategory[];
  experiences: SnapshotExperience[];
  achievements: SnapshotAchievement[];
  posts: SnapshotPost[];
}

export const GROUND_TRUTH_SETTING: SnapshotSetting = {
  siteTitle: "Kashish Singh | Full-Stack Developer",
  siteDescription:
    "B.Tech CSE student (2028) building web and mobile apps with Next.js, Node.js, Flutter and Python. Open to internships.",
  heroChipText: "Open to internships | Ahmedabad, India",
  showOpenToWork: true,
  heroHeading: "Hi, I'm Kashish Singh.",
  heroSubheading:
    "I build full-stack web and mobile products with a focus on backend systems: authentication, databases and APIs.",
  aboutBio:
    "Draft for owner review: I am Kashish Singh, a backend-focused full-stack developer based in Ahmedabad, Gujarat, India. I am pursuing a B.Tech in Computer Science and Engineering at Rai University (Jul 2024 – Jul 2028, currently in my 6th semester) and am open to backend and full-stack software engineering internships.\n\nMy day-to-day stack includes JavaScript, TypeScript, React, Next.js, Tailwind CSS, Node.js, Express, PostgreSQL, MongoDB, Prisma, and Flutter. I care about authentication flows, clean REST APIs, relational data modeling, and reliable deployments.",
  aboutFocus: [
    "Python backend development",
    "SQL and relational database optimization",
    "Data structures and algorithms",
  ],
  avatarUrl: "/me.jpg",
  resumeUrl: "/Kashish_Singh_Resume.pdf",
  resumeFilename: "Kashish_Singh_Resume.pdf",
  contactEmail: "kashishsingh.tech@gmail.com",
  githubUrl: "https://github.com/kashishsinghrai",
  linkedinUrl: "https://www.linkedin.com/in/kashishsinghrai",
  siteUrl: "https://kashishsinghrai.vercel.app",
  navojitTitle: "Navojit Technologies",
  navojitText:
    "Navojit Technologies, my Udyam-registered sole proprietorship (est. Sep 2025) providing software development services.",
  footerText:
    "Kashish Singh — Backend-focused full-stack developer based in Ahmedabad, India.",
  defaultTheme: "dark",
  showProjectsNav: true,
  showAboutNav: true,
  showResumeNav: true,
  showContactNav: true,
  showBlogNav: true,
};

export const GROUND_TRUTH_PROJECTS: SnapshotProject[] = [
  {
    id: "seed-proj-portfolio",
    title: "Developer Portfolio & CMS",
    slug: "developer-portfolio-cms",
    summary:
      "Full-stack developer portfolio and private admin CMS with Argon2id auth, static caching with on-demand revalidation, and snapshot fallback.",
    longDescription:
      "Built with Next.js 16 App Router, TypeScript, Tailwind CSS, Prisma, and PostgreSQL. Public routes render statically with on-demand cache revalidation and a committed JSON snapshot fallback so pages stay reachable even during database cold starts.",
    role: "Sole developer",
    problem:
      "Need a fast, recruiter-focused developer portfolio with full content management from desktop or mobile without redeploying code or risking downtime from free-tier database cold starts.",
    approach:
      "Separated public cached reads from authenticated admin mutations, implemented Argon2id + server-backed session cookies, and added a committed content snapshot fallback.",
    architectureDiagram:
      "flowchart LR\n  Visitor[Visitor Browser] --> Public[Next.js Cached Routes]\n  Public --> Cache[(Next.js Cache)]\n  Cache -->|Revalidate| DB[(PostgreSQL)]\n  Cache -->|Fallback| Snap[content/snapshot.json]\n  Owner[Admin CMS] -->|Server Actions + Auth| DB\n  Owner -->|updateTag / revalidateTag| Cache",
    challenges:
      "Balancing instant public page loads with immediate CMS updates while avoiding client bundle leakage of admin dependencies.",
    results: "TODO: owner to fill verified production metrics after deploy.",
    techTags: [
      "Next.js",
      "TypeScript",
      "Tailwind CSS",
      "Prisma",
      "PostgreSQL",
      "Argon2",
    ],
    liveUrl: "https://kashishsinghrai.vercel.app",
    githubUrl: "https://github.com/kashishsinghrai/kashish-portfolio",
    docsUrl: null,
    coverImage: null,
    featured: true,
    startDate: "2025",
    endDate: "2026",
    status: "PUBLISHED",
    sortOrder: 0,
    images: [],
  },
  {
    id: "seed-proj-navojit-auth",
    title: "Navojit Auth Universe",
    slug: "navojit-auth-universe",
    summary:
      "Authentication engine built with Flutter and Rust supporting JWT-based workflows.",
    longDescription:
      "Open-source authentication project combining Flutter and Rust with JWT authentication. TODO: owner to fill expanded case-study details in the admin panel.",
    role: "TODO: owner to fill",
    problem: "TODO: owner to fill",
    approach: "TODO: owner to fill",
    architectureDiagram: null,
    challenges: "TODO: owner to fill",
    results: null,
    techTags: ["Flutter", "Rust", "JWT"],
    liveUrl: null,
    githubUrl: "https://github.com/kashishsinghrai/navojit-auth-universe",
    docsUrl: null,
    coverImage: null,
    featured: true,
    startDate: "2026",
    endDate: null,
    status: "PUBLISHED",
    sortOrder: 1,
    images: [],
  },
  {
    id: "seed-proj-gradlink",
    title: "GradLink",
    slug: "gradlink",
    summary: "Alumni management system. TODO: owner to fill.",
    longDescription: "Alumni management system. TODO: owner to fill.",
    role: "TODO: owner to fill",
    problem: "TODO: owner to fill",
    approach: "TODO: owner to fill",
    architectureDiagram: null,
    challenges: "TODO: owner to fill",
    results: null,
    techTags: [],
    liveUrl: null,
    githubUrl: null,
    docsUrl: null,
    coverImage: null,
    featured: true,
    startDate: "2026",
    endDate: null,
    status: "PUBLISHED",
    sortOrder: 2,
    images: [],
  },
  {
    id: "seed-proj-service-connect",
    title: "Service Connect",
    slug: "service-connect",
    summary:
      "Flutter application paired with a Node.js backend (private repository). TODO: owner to fill.",
    longDescription:
      "Flutter application paired with a Node.js backend (private repository). TODO: owner to fill.",
    role: "TODO: owner to fill",
    problem: "TODO: owner to fill",
    approach: "TODO: owner to fill",
    architectureDiagram: null,
    challenges: "TODO: owner to fill",
    results: null,
    techTags: ["Flutter", "Node.js"],
    liveUrl: null,
    githubUrl: null,
    docsUrl: null,
    coverImage: null,
    featured: false,
    startDate: "2026",
    endDate: null,
    status: "PUBLISHED",
    sortOrder: 3,
    images: [],
  },
  {
    id: "seed-proj-careerpath-ai",
    title: "CareerPath AI",
    slug: "careerpath-ai",
    summary: "TypeScript application. TODO: owner to fill.",
    longDescription: "TypeScript application. TODO: owner to fill.",
    role: "TODO: owner to fill",
    problem: "TODO: owner to fill",
    approach: "TODO: owner to fill",
    architectureDiagram: null,
    challenges: "TODO: owner to fill",
    results: null,
    techTags: ["TypeScript"],
    liveUrl: null,
    githubUrl: null,
    docsUrl: null,
    coverImage: null,
    featured: false,
    startDate: "2026",
    endDate: null,
    status: "PUBLISHED",
    sortOrder: 4,
    images: [],
  },
];

export const GROUND_TRUTH_SKILL_CATEGORIES: SnapshotSkillCategory[] = [
  {
    id: "seed-cat-languages",
    name: "Languages",
    slug: "languages",
    sortOrder: 0,
    skills: [
      { id: "sk-js", name: "JavaScript", level: "CORE", icon: null, sortOrder: 0 },
      { id: "sk-ts", name: "TypeScript", level: "CORE", icon: null, sortOrder: 1 },
      { id: "sk-dart", name: "Dart", level: "COMFORTABLE", icon: null, sortOrder: 2 },
      { id: "sk-c", name: "C", level: "COMFORTABLE", icon: null, sortOrder: 3 },
      { id: "sk-py", name: "Python", level: "LEARNING", icon: null, sortOrder: 4 },
    ],
  },
  {
    id: "seed-cat-frontend",
    name: "Frontend",
    slug: "frontend",
    sortOrder: 1,
    skills: [
      { id: "sk-react", name: "React", level: "CORE", icon: null, sortOrder: 0 },
      { id: "sk-next", name: "Next.js", level: "CORE", icon: null, sortOrder: 1 },
      { id: "sk-tw", name: "Tailwind CSS", level: "CORE", icon: null, sortOrder: 2 },
    ],
  },
  {
    id: "seed-cat-backend",
    name: "Backend",
    slug: "backend",
    sortOrder: 2,
    skills: [
      { id: "sk-node", name: "Node.js", level: "CORE", icon: null, sortOrder: 0 },
      { id: "sk-exp", name: "Express", level: "CORE", icon: null, sortOrder: 1 },
      { id: "sk-rest", name: "REST APIs", level: "CORE", icon: null, sortOrder: 2 },
      { id: "sk-jwt", name: "JWT", level: "CORE", icon: null, sortOrder: 3 },
      { id: "sk-argon2", name: "Argon2", level: "COMFORTABLE", icon: null, sortOrder: 4 },
    ],
  },
  {
    id: "seed-cat-mobile",
    name: "Mobile",
    slug: "mobile",
    sortOrder: 3,
    skills: [
      { id: "sk-flutter", name: "Flutter", level: "COMFORTABLE", icon: null, sortOrder: 0 },
    ],
  },
  {
    id: "seed-cat-databases",
    name: "Databases",
    slug: "databases",
    sortOrder: 4,
    skills: [
      { id: "sk-mongo", name: "MongoDB", level: "CORE", icon: null, sortOrder: 0 },
      { id: "sk-pg", name: "PostgreSQL", level: "CORE", icon: null, sortOrder: 1 },
      { id: "sk-prisma", name: "Prisma", level: "CORE", icon: null, sortOrder: 2 },
    ],
  },
  {
    id: "seed-cat-tools",
    name: "Tools",
    slug: "tools",
    sortOrder: 5,
    skills: [
      { id: "sk-git", name: "Git", level: "CORE", icon: null, sortOrder: 0 },
      { id: "sk-gh", name: "GitHub", level: "CORE", icon: null, sortOrder: 1 },
      { id: "sk-vercel", name: "Vercel", level: "COMFORTABLE", icon: null, sortOrder: 2 },
      { id: "sk-figma", name: "Figma", level: "LEARNING", icon: null, sortOrder: 3 },
    ],
  },
];

export const GROUND_TRUTH_EXPERIENCES: SnapshotExperience[] = [
  {
    id: "seed-exp-ibm",
    title: "Machine Learning and Applied AI Internship",
    organization: "AICTE | IBM SkillsBuild",
    type: "Training",
    startDate: "2026",
    endDate: "Sep 2026",
    description:
      "Completed the AICTE and IBM SkillsBuild internship program in Machine Learning and Applied AI.",
    certificateRef: null,
    certificateUrl: null,
    status: "PUBLISHED",
    sortOrder: 0,
  },
  {
    id: "seed-exp-bserc",
    title: "Def-Space Artificial Intelligence Internship",
    organization: "Bharat Space Education Research Centre",
    type: "Training",
    startDate: "2026",
    endDate: "15 days",
    description:
      "Completed a 15-day Def-Space Artificial Intelligence internship program.",
    certificateRef: "BSERC-2026-AI-0344",
    certificateUrl: null,
    status: "PUBLISHED",
    sortOrder: 1,
  },
  {
    id: "seed-exp-rai",
    title: "B.Tech in Computer Science and Engineering",
    organization: "Rai University, Ahmedabad",
    type: "Education",
    startDate: "Jul 2024",
    endDate: "Jul 2028",
    description:
      "Undergraduate Computer Science and Engineering program (currently in 6th semester).",
    certificateRef: null,
    certificateUrl: null,
    status: "PUBLISHED",
    sortOrder: 2,
  },
];

export const GROUND_TRUTH_ACHIEVEMENTS: SnapshotAchievement[] = [
  {
    id: "seed-ach-ideathon",
    title: "Runner-Up (Social Impact)",
    issuer: "IDEATHON 2.0",
    year: "2026",
    description: "Pending owner confirmation before public display.",
    url: null,
    status: "DRAFT",
    sortOrder: 0,
  },
  {
    id: "seed-ach-techfest",
    title: "Campus Ambassador",
    issuer: "Techfest, IIT Bombay",
    year: "2026",
    description: "Pending owner confirmation before public display.",
    url: null,
    status: "DRAFT",
    sortOrder: 1,
  },
];

export function buildDefaultSnapshot(): PortfolioSnapshot {
  return {
    generatedAt: "2026-12-14T00:00:00.000Z",
    setting: GROUND_TRUTH_SETTING,
    projects: GROUND_TRUTH_PROJECTS,
    skillCategories: GROUND_TRUTH_SKILL_CATEGORIES,
    experiences: GROUND_TRUTH_EXPERIENCES,
    achievements: GROUND_TRUTH_ACHIEVEMENTS,
    posts: [],
  };
}
