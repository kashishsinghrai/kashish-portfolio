import "server-only";
import { revalidatePath, revalidateTag, updateTag } from "next/cache";

export const PORTFOLIO_TAGS = {
  settings: "portfolio:settings",
  projects: "portfolio:projects",
  skills: "portfolio:skills",
  experiences: "portfolio:experiences",
  achievements: "portfolio:achievements",
  posts: "portfolio:posts",
} as const;

export type PortfolioTag = (typeof PORTFOLIO_TAGS)[keyof typeof PORTFOLIO_TAGS];

/**
 * Immediate cache invalidation inside Server Actions (read-your-own-writes).
 */
export function invalidatePortfolioTags(
  tags: PortfolioTag[],
  paths: string[] = ["/"],
): void {
  for (const tag of tags) {
    updateTag(tag);
  }
  for (const p of paths) {
    revalidatePath(p);
  }
}

/**
 * Background stale-while-revalidate invalidation inside Route Handlers.
 */
export function revalidatePortfolioFromRoute(
  tags: PortfolioTag[],
  paths: string[] = ["/"],
): void {
  for (const tag of tags) {
    revalidateTag(tag, "max");
  }
  for (const p of paths) {
    revalidatePath(p);
  }
}
