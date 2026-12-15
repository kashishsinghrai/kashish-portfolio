import {
  Atom,
  Braces,
  Cloud,
  Code2,
  Database,
  FileCode2,
  GitBranch,
  KeyRound,
  Layers,
  PenTool,
  Server,
  ShieldCheck,
  Smartphone,
  Terminal,
  Triangle,
  Webhook,
  Wind,
} from "lucide-react";

const SLUG_ICON_MAP = {
  javascript: Code2,
  typescript: Braces,
  dart: FileCode2,
  c: Terminal,
  python: Terminal,
  react: Atom,
  "next.js": Layers,
  nextjs: Layers,
  "tailwind css": Wind,
  tailwindcss: Wind,
  "node.js": Server,
  nodejs: Server,
  express: Server,
  "rest apis": Webhook,
  jwt: KeyRound,
  argon2: ShieldCheck,
  flutter: Smartphone,
  mongodb: Database,
  postgresql: Database,
  prisma: Triangle,
  git: GitBranch,
  github: GitBranch,
  vercel: Cloud,
  figma: PenTool,
} as const;

export function SkillIcon({
  name,
  className = "h-4 w-4",
}: {
  name: string;
  className?: string;
}) {
  const key = name.trim().toLowerCase() as keyof typeof SLUG_ICON_MAP;
  const Icon = SLUG_ICON_MAP[key] ?? Code2;
  return <Icon className={className} aria-hidden="true" />;
}
