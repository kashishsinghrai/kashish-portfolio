import type { MetadataRoute } from "next";
import { getPublicPosts, getPublicProjects } from "@/lib/content";
import { getSiteUrl } from "@/lib/env";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const [projects, posts] = await Promise.all([
    getPublicProjects(false),
    getPublicPosts(),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, changeFrequency: "weekly", priority: 1 },
    { url: `${baseUrl}/projects`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/about`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/resume`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/contact`, changeFrequency: "monthly", priority: 0.7 },
  ];

  const projectRoutes: MetadataRoute.Sitemap = projects.map((project) => ({
    url: `${baseUrl}/projects/${project.slug}`,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const postRoutes: MetadataRoute.Sitemap =
    posts.length > 0
      ? [
          {
            url: `${baseUrl}/blog`,
            changeFrequency: "weekly",
            priority: 0.7,
          },
          ...posts.map((post) => ({
            url: `${baseUrl}/blog/${post.slug}`,
            lastModified: post.publishedAt
              ? new Date(post.publishedAt)
              : undefined,
            changeFrequency: "monthly" as const,
            priority: 0.6,
          })),
        ]
      : [];

  return [...staticRoutes, ...projectRoutes, ...postRoutes];
}
