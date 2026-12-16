import crypto from "node:crypto";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { resetEnvCacheForTests } from "@/lib/env";
import { GROUND_TRUTH_SETTING } from "@/lib/seed-data";
import { hashMobileToken, signMobileAccessToken } from "@/lib/mobile-auth";
import { proxy } from "@/proxy";

interface BaseEntity {
  id: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

const cacheMocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

const storageMocks = vi.hoisted(() => ({
  uploadFileToStorage: vi.fn(async () => ({
    url: "/uploads/test-asset.png",
    provider: "local" as const,
    storageKey: "test-asset.png",
  })),
  deleteFileFromStorage: vi.fn(async () => undefined),
}));

const dbState = vi.hoisted(() => ({
  projects: [] as Array<
    BaseEntity & {
      title: string;
      slug: string;
      summary: string;
      longDescription: string;
      techTags: string[];
      coverImage: string | null;
      featured: boolean;
      status: string;
      images: Array<{ id: string; url: string; deletedAt: Date | null }>;
    }
  >,
  skillCategories: [] as Array<
    BaseEntity & { name: string; slug: string; status: string }
  >,
  skills: [] as Array<
    BaseEntity & {
      categoryId: string;
      name: string;
      level: string;
      icon: string | null;
      status: string;
    }
  >,
  experiences: [] as Array<
    BaseEntity & {
      title: string;
      organization: string;
      type: string;
      startDate: string;
      endDate: string | null;
      description: string;
      certificateRef: string | null;
      certificateUrl: string | null;
      status: string;
    }
  >,
  achievements: [] as Array<
    BaseEntity & {
      title: string;
      issuer: string;
      year: string;
      description: string | null;
      url: string | null;
      status: string;
    }
  >,
  posts: [] as Array<
    BaseEntity & {
      title: string;
      slug: string;
      summary: string | null;
      content: string;
      coverImage: string | null;
      readTime: number;
      seoTitle: string | null;
      seoDescription: string | null;
      publishedAt: Date | null;
      status: string;
      tags: Array<{ id: string; name: string; slug: string; deletedAt: Date | null }>;
    }
  >,
  tags: [] as Array<{ id: string; name: string; slug: string; deletedAt: Date | null }>,
  messages: [] as Array<{
    id: string;
    name: string;
    email: string;
    subject: string | null;
    body: string;
    read: boolean;
    archived: boolean;
    deletedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }>,
  media: [] as Array<{
    id: string;
    filename: string;
    url: string;
    mimeType: string;
    sizeBytes: number;
    alt: string;
    provider: string;
    storageKey: string | null;
    status: string;
    deletedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }>,
  setting: null as (typeof GROUND_TRUTH_SETTING & { id: string; avatarUrl: string; resumeUrl: string }) | null,
  auditLogs: [] as Array<{
    id: string;
    actorId: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
    summary: string;
    metadata?: Record<string, unknown>;
    ipAddress: string | null;
    createdAt: Date;
  }>,
  mobileSession: null as {
    id: string;
    deviceId: string;
    userId: string;
    familyId: string;
    accessTokenHash: string;
    refreshTokenHash: string;
    replacedBySessionId: string | null;
    expiresAt: Date;
    rotatedAt: Date | null;
    revokedAt: Date | null;
    device: {
      id: string;
      userId: string;
      name: string;
      platform: string;
      lastIpHash: string | null;
      lastSeenAt: Date;
      revokedAt: Date | null;
    };
    user: { id: string; email: string; role: string; totpEnabled: boolean };
  } | null,
}));

function makeNotFoundError(): Error & { code: string } {
  const err = new Error("Record not found") as Error & { code: string };
  err.code = "P2025";
  return err;
}

const mockPrisma = vi.hoisted(() => {
  const api = {
    mobileSession: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        if (!dbState.mobileSession || dbState.mobileSession.id !== where.id) {
          return null;
        }
        return dbState.mobileSession;
      }),
    },
    mobileDevice: {
      update: vi.fn(async () => dbState.mobileSession?.device),
    },
    project: {
      count: vi.fn(async ({ where }: { where: { deletedAt: null; status?: string } }) => {
        return dbState.projects.filter(
          (p) =>
            p.deletedAt === null &&
            (!where.status || p.status === where.status),
        ).length;
      }),
      findMany: vi.fn(
        async ({
          where,
        }: {
          where?: { deletedAt?: null | { not: null }; coverImage?: string };
        }) => {
          return dbState.projects.filter((p) => {
            if (where?.deletedAt === null && p.deletedAt !== null) return false;
            if (where?.deletedAt && typeof where.deletedAt === "object" && p.deletedAt === null)
              return false;
            if (where?.coverImage && p.coverImage !== where.coverImage)
              return false;
            return true;
          });
        },
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return dbState.projects.find((p) => p.id === where.id) ?? null;
      }),
      aggregate: vi.fn(async () => ({
        _max: {
          sortOrder: dbState.projects.reduce((m, p) => Math.max(m, p.sortOrder), -1),
        },
      })),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const item = {
          id: crypto.randomUUID(),
          title: String(data.title),
          slug: String(data.slug),
          summary: String(data.summary),
          longDescription: String(data.longDescription),
          techTags: (data.techTags as string[]) ?? [],
          coverImage: (data.coverImage as string | null) ?? null,
          featured: Boolean(data.featured),
          status: String(data.status ?? "PUBLISHED"),
          sortOrder: Number(data.sortOrder ?? 0),
          images: [],
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        dbState.projects.push(item);
        return item;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const item = dbState.projects.find((p) => p.id === where.id);
          if (!item) throw makeNotFoundError();
          Object.assign(item, data, { updatedAt: new Date() });
          return item;
        },
      ),
    },
    projectImage: {
      deleteMany: vi.fn(async () => ({ count: 0 })),
      findMany: vi.fn(async () => []),
    },
    skillCategory: {
      findMany: vi.fn(async ({ where }: { where?: { deletedAt?: null | { not: null } } }) => {
        return dbState.skillCategories
          .filter((c) =>
            where?.deletedAt === null
              ? c.deletedAt === null
              : where?.deletedAt
                ? c.deletedAt !== null
                : true,
          )
          .map((c) => ({
            ...c,
            skills: dbState.skills.filter(
              (s) => s.categoryId === c.id && s.deletedAt === null,
            ),
          }));
      }),
      aggregate: vi.fn(async () => ({ _max: { sortOrder: 0 } })),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const item = {
          id: crypto.randomUUID(),
          name: String(data.name),
          slug: String(data.slug),
          status: String(data.status ?? "PUBLISHED"),
          sortOrder: Number(data.sortOrder ?? 0),
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        };
        dbState.skillCategories.push(item);
        return item;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const item = dbState.skillCategories.find((c) => c.id === where.id);
          if (!item) throw makeNotFoundError();
          Object.assign(item, data, { updatedAt: new Date() });
          return item;
        },
      ),
    },
    skill: {
      count: vi.fn(async () => dbState.skills.filter((s) => s.deletedAt === null).length),
      findMany: vi.fn(async () => []),
      aggregate: vi.fn(async () => ({ _max: { sortOrder: 0 } })),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const item = {
          id: crypto.randomUUID(),
          categoryId: String(data.categoryId),
          name: String(data.name),
          level: String(data.level ?? "CORE"),
          icon: (data.icon as string | null) ?? null,
          status: String(data.status ?? "PUBLISHED"),
          sortOrder: Number(data.sortOrder ?? 0),
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        };
        dbState.skills.push(item);
        return item;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const item = dbState.skills.find((s) => s.id === where.id);
          if (!item) throw makeNotFoundError();
          Object.assign(item, data, { updatedAt: new Date() });
          return item;
        },
      ),
    },
    experience: {
      count: vi.fn(
        async () => dbState.experiences.filter((e) => e.deletedAt === null).length,
      ),
      findMany: vi.fn(async ({ where }: { where?: { deletedAt?: null | { not: null } } }) =>
        dbState.experiences.filter((e) =>
          where?.deletedAt === null
            ? e.deletedAt === null
            : where?.deletedAt
              ? e.deletedAt !== null
              : true,
        ),
      ),
      aggregate: vi.fn(async () => ({ _max: { sortOrder: 0 } })),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const item = {
          id: crypto.randomUUID(),
          title: String(data.title),
          organization: String(data.organization),
          type: String(data.type),
          startDate: String(data.startDate),
          endDate: (data.endDate as string | null) ?? null,
          description: String(data.description),
          certificateRef: (data.certificateRef as string | null) ?? null,
          certificateUrl: (data.certificateUrl as string | null) ?? null,
          status: String(data.status ?? "PUBLISHED"),
          sortOrder: Number(data.sortOrder ?? 0),
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        };
        dbState.experiences.push(item);
        return item;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const item = dbState.experiences.find((e) => e.id === where.id);
          if (!item) throw makeNotFoundError();
          Object.assign(item, data, { updatedAt: new Date() });
          return item;
        },
      ),
    },
    achievement: {
      count: vi.fn(
        async ({ where }: { where: { deletedAt: null; status?: string } }) =>
          dbState.achievements.filter(
            (a) =>
              a.deletedAt === null &&
              (!where.status || a.status === where.status),
          ).length,
      ),
      findMany: vi.fn(async ({ where }: { where?: { deletedAt?: null | { not: null } } }) =>
        dbState.achievements.filter((a) =>
          where?.deletedAt === null
            ? a.deletedAt === null
            : where?.deletedAt
              ? a.deletedAt !== null
              : true,
        ),
      ),
      aggregate: vi.fn(async () => ({ _max: { sortOrder: 0 } })),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const item = {
          id: crypto.randomUUID(),
          title: String(data.title),
          issuer: String(data.issuer),
          year: String(data.year),
          description: (data.description as string | null) ?? null,
          url: (data.url as string | null) ?? null,
          status: String(data.status ?? "DRAFT"),
          sortOrder: Number(data.sortOrder ?? 0),
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        };
        dbState.achievements.push(item);
        return item;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const item = dbState.achievements.find((a) => a.id === where.id);
          if (!item) throw makeNotFoundError();
          Object.assign(item, data, { updatedAt: new Date() });
          return item;
        },
      ),
    },
    tag: {
      upsert: vi.fn(
        async ({
          where,
          create,
        }: {
          where: { slug: string };
          create: { name: string; slug: string };
        }) => {
          let tag = dbState.tags.find((t) => t.slug === where.slug);
          if (!tag) {
            tag = {
              id: crypto.randomUUID(),
              name: create.name,
              slug: create.slug,
              deletedAt: null,
            };
            dbState.tags.push(tag);
          }
          return tag;
        },
      ),
    },
    post: {
      count: vi.fn(
        async ({ where }: { where: { deletedAt: null; status?: string } }) =>
          dbState.posts.filter(
            (p) =>
              p.deletedAt === null &&
              (!where.status || p.status === where.status),
          ).length,
      ),
      findMany: vi.fn(
        async ({
          where,
        }: {
          where?: { deletedAt?: null | { not: null }; coverImage?: string };
        }) =>
          dbState.posts.filter((p) => {
            if (where?.deletedAt === null && p.deletedAt !== null) return false;
            if (where?.deletedAt && typeof where.deletedAt === "object" && p.deletedAt === null)
              return false;
            if (where?.coverImage && p.coverImage !== where.coverImage)
              return false;
            return true;
          }),
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return dbState.posts.find((p) => p.id === where.id) ?? null;
      }),
      aggregate: vi.fn(async () => ({ _max: { sortOrder: 0 } })),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const tagIds =
          ((data.tags as { connect?: Array<{ id: string }> })?.connect ?? []).map(
            (c) => c.id,
          );
        const item = {
          id: crypto.randomUUID(),
          title: String(data.title),
          slug: String(data.slug),
          summary: (data.summary as string | null) ?? null,
          content: String(data.content),
          coverImage: (data.coverImage as string | null) ?? null,
          readTime: Number(data.readTime ?? 1),
          seoTitle: (data.seoTitle as string | null) ?? null,
          seoDescription: (data.seoDescription as string | null) ?? null,
          publishedAt: (data.publishedAt as Date | null) ?? null,
          status: String(data.status ?? "DRAFT"),
          sortOrder: Number(data.sortOrder ?? 0),
          tags: dbState.tags.filter((t) => tagIds.includes(t.id)),
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        };
        dbState.posts.push(item);
        return item;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const item = dbState.posts.find((p) => p.id === where.id);
          if (!item) throw makeNotFoundError();
          Object.assign(item, data, { updatedAt: new Date() });
          return item;
        },
      ),
    },
    message: {
      count: vi.fn(
        async () =>
          dbState.messages.filter(
            (m) => m.deletedAt === null && !m.read && !m.archived,
          ).length,
      ),
      findMany: vi.fn(async ({ where }: { where?: { deletedAt?: null | { not: null } } }) =>
        dbState.messages.filter((m) =>
          where?.deletedAt === null
            ? m.deletedAt === null
            : where?.deletedAt
              ? m.deletedAt !== null
              : true,
        ),
      ),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const item = dbState.messages.find((m) => m.id === where.id);
          if (!item) throw makeNotFoundError();
          Object.assign(item, data, { updatedAt: new Date() });
          return item;
        },
      ),
    },
    media: {
      findMany: vi.fn(async ({ where }: { where?: { deletedAt?: null | { not: null } } }) =>
        dbState.media.filter((m) =>
          where?.deletedAt === null
            ? m.deletedAt === null
            : where?.deletedAt
              ? m.deletedAt !== null
              : true,
        ),
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return dbState.media.find((m) => m.id === where.id) ?? null;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const item = {
          id: crypto.randomUUID(),
          filename: String(data.filename),
          url: String(data.url),
          mimeType: String(data.mimeType),
          sizeBytes: Number(data.sizeBytes),
          alt: String(data.alt),
          provider: String(data.provider ?? "local"),
          storageKey: (data.storageKey as string | null) ?? null,
          status: String(data.status ?? "PUBLISHED"),
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        dbState.media.push(item);
        return item;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const item = dbState.media.find((m) => m.id === where.id);
          if (!item) throw makeNotFoundError();
          Object.assign(item, data, { updatedAt: new Date() });
          return item;
        },
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const idx = dbState.media.findIndex((m) => m.id === where.id);
        if (idx === -1) throw makeNotFoundError();
        const [removed] = dbState.media.splice(idx, 1);
        return removed;
      }),
    },
    setting: {
      findUnique: vi.fn(async () => dbState.setting),
      upsert: vi.fn(
        async ({
          update,
          create,
        }: {
          update: Partial<typeof GROUND_TRUTH_SETTING>;
          create: Partial<typeof GROUND_TRUTH_SETTING>;
        }) => {
          dbState.setting = {
            id: "default",
            ...GROUND_TRUTH_SETTING,
            ...(dbState.setting ?? create),
            ...update,
          } as typeof dbState.setting;
          return dbState.setting;
        },
      ),
    },
    auditLog: {
      findMany: vi.fn(async ({ take }: { take?: number }) =>
        [...dbState.auditLogs].reverse().slice(0, take ?? 50),
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const entry = {
          id: crypto.randomUUID(),
          actorId: (data.actorId as string | null) ?? null,
          action: String(data.action),
          entityType: String(data.entityType),
          entityId: (data.entityId as string | null) ?? null,
          summary: String(data.summary),
          metadata: data.metadata as Record<string, unknown> | undefined,
          ipAddress: (data.ipAddress as string | null) ?? null,
          createdAt: new Date(),
        };
        dbState.auditLogs.push(entry);
        return entry;
      }),
    },
    $transaction: vi.fn(async (arg: unknown) => {
      if (typeof arg === "function") {
        return (arg as (tx: typeof api) => Promise<unknown>)(api);
      }
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      return arg;
    }),
  };
  return api;
});

vi.mock("@/lib/db", () => ({ prisma: mockPrisma }));
vi.mock("next/cache", () => ({
  revalidatePath: cacheMocks.revalidatePath,
  revalidateTag: cacheMocks.revalidateTag,
  updateTag: cacheMocks.updateTag,
}));
vi.mock("@/lib/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/storage")>();
  return {
    ...actual,
    uploadFileToStorage: storageMocks.uploadFileToStorage,
    deleteFileFromStorage: storageMocks.deleteFileFromStorage,
  };
});

import { NextRequest } from "next/server";
import { GET as dashboardGet } from "@/app/api/mobile/v1/dashboard/route";
import { GET as auditGet } from "@/app/api/mobile/v1/audit/route";
import { GET as projectsGet, POST as projectsPost } from "@/app/api/mobile/v1/projects/route";
import { POST as projectsReorder } from "@/app/api/mobile/v1/projects/reorder/route";
import { PATCH as projectPatch, DELETE as projectDelete } from "@/app/api/mobile/v1/projects/[id]/route";
import { POST as projectRestore } from "@/app/api/mobile/v1/projects/[id]/restore/route";
import { GET as skillsGet, POST as skillsPost } from "@/app/api/mobile/v1/skills/route";
import { POST as skillCatPost } from "@/app/api/mobile/v1/skills/categories/route";
import { POST as expPost } from "@/app/api/mobile/v1/experience/route";
import { POST as achPost } from "@/app/api/mobile/v1/achievements/route";
import { GET as postsGet, POST as postsPost } from "@/app/api/mobile/v1/posts/route";
import { GET as messagesGet } from "@/app/api/mobile/v1/messages/route";
import { GET as messagesExport } from "@/app/api/mobile/v1/messages/export/route";
import { PATCH as messagePatch, DELETE as messageDelete } from "@/app/api/mobile/v1/messages/[id]/route";
import { POST as mediaPost } from "@/app/api/mobile/v1/media/route";
import { PATCH as mediaPatch, DELETE as mediaDelete } from "@/app/api/mobile/v1/media/[id]/route";
import { POST as mediaRestore } from "@/app/api/mobile/v1/media/[id]/restore/route";
import { DELETE as mediaPurge } from "@/app/api/mobile/v1/media/[id]/purge/route";
import { GET as settingsGet, PATCH as settingsPatch } from "@/app/api/mobile/v1/settings/route";

describe("Mobile API CRUD, media, settings & cache revalidation", () => {
  const originalEnv = { ...process.env };
  let bearerToken = "";

  function authReq(url: string, init?: RequestInit): Request {
    const headers = new Headers(init?.headers);
    headers.set("authorization", `Bearer ${bearerToken}`);
    return new Request(url, { ...init, headers });
  }

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "test",
      AUTH_SECRET: "0123456789abcdef0123456789abcdef",
      DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/test",
      MOBILE_API_ENABLED: "true",
    };
    resetEnvCacheForTests();
    vi.clearAllMocks();

    dbState.projects = [];
    dbState.skillCategories = [];
    dbState.skills = [];
    dbState.experiences = [];
    dbState.achievements = [];
    dbState.posts = [];
    dbState.tags = [];
    dbState.messages = [
      {
        id: "msg-1",
        name: "Recruiter",
        email: "recruiter@example.com",
        subject: "Backend internship",
        body: "Would love to connect.",
        read: false,
        archived: false,
        deletedAt: null,
        createdAt: new Date("2026-12-16T08:00:00Z"),
        updatedAt: new Date("2026-12-16T08:00:00Z"),
      },
    ];
    dbState.media = [];
    dbState.setting = {
      id: "default",
      ...GROUND_TRUTH_SETTING,
    };
    dbState.auditLogs = [];

    const sessionId = "sess-mobile-1";
    const deviceId = "dev-mobile-1";
    const familyId = "fam-mobile-1";
    bearerToken = signMobileAccessToken({
      sub: "owner-1",
      email: "kashishsingh.tech@gmail.com",
      role: "OWNER",
      sid: sessionId,
      did: deviceId,
      fid: familyId,
    });
    dbState.mobileSession = {
      id: sessionId,
      deviceId,
      userId: "owner-1",
      familyId,
      accessTokenHash: hashMobileToken(bearerToken),
      refreshTokenHash: "rt-hash",
      replacedBySessionId: null,
      expiresAt: new Date(Date.now() + 86400_000),
      rotatedAt: null,
      revokedAt: null,
      device: {
        id: deviceId,
        userId: "owner-1",
        name: "Moto Edge",
        platform: "android",
        lastIpHash: null,
        lastSeenAt: new Date(),
        revokedAt: null,
      },
      user: {
        id: "owner-1",
        email: "kashishsingh.tech@gmail.com",
        role: "OWNER",
        totpEnabled: false,
      },
    };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetEnvCacheForTests();
  });

  it("rejects unauthenticated requests with 401 and keeps web proxy scoped away from mobile API", async () => {
    const res = await projectsGet(
      new Request("https://example.com/api/mobile/v1/projects"),
    );
    expect(res.status).toBe(401);

    // Web proxy passes mobile routes through without cookie redirects while continuing to guard /admin and /api/admin
    const mobileProxyRes = proxy(
      new NextRequest("https://example.com/api/mobile/v1/projects"),
    );
    expect(mobileProxyRes.status).toBe(200);

    const adminProxyRes = proxy(
      new NextRequest("https://example.com/api/admin/media"),
    );
    expect(adminProxyRes.status).toBe(401);
  });

  it("creates, updates, reorders, soft-deletes, and restores projects with route cache revalidation", async () => {
    const createRes = await projectsPost(
      authReq("https://example.com/api/mobile/v1/projects", {
        method: "POST",
        body: JSON.stringify({
          title: "Mobile Test Project",
          slug: "mobile-test-project",
          summary: "Built to verify mobile API.",
          longDescription: "Detailed case study markdown.",
          techTags: ["TypeScript", "Next.js"],
          status: "PUBLISHED",
          featured: true,
        }),
      }),
    );
    expect(createRes.status).toBe(201);
    const { project } = (await createRes.json()) as { project: { id: string } };
    expect(cacheMocks.revalidateTag).toHaveBeenCalledWith(
      "portfolio:projects",
      "max",
    );
    expect(cacheMocks.revalidatePath).toHaveBeenCalledWith("/projects");

    const patchRes = await projectPatch(
      authReq(`https://example.com/api/mobile/v1/projects/${project.id}`, {
        method: "PATCH",
        body: JSON.stringify({ summary: "Updated summary cleanly." }),
      }),
      { params: Promise.resolve({ id: project.id }) },
    );
    expect(patchRes.status).toBe(200);

    const reorderRes = await projectsReorder(
      authReq("https://example.com/api/mobile/v1/projects/reorder", {
        method: "POST",
        body: JSON.stringify({ orderedIds: [project.id] }),
      }),
    );
    expect(reorderRes.status).toBe(200);

    const deleteRes = await projectDelete(
      authReq(`https://example.com/api/mobile/v1/projects/${project.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: project.id }) },
    );
    expect(deleteRes.status).toBe(200);
    expect(dbState.projects[0]!.deletedAt).not.toBeNull();

    const restoreRes = await projectRestore(
      authReq(
        `https://example.com/api/mobile/v1/projects/${project.id}/restore`,
        { method: "POST" },
      ),
      { params: Promise.resolve({ id: project.id }) },
    );
    expect(restoreRes.status).toBe(200);
    expect(dbState.projects[0]!.deletedAt).toBeNull();

    expect(
      dbState.auditLogs.every(
        (a) =>
          a.metadata?.source === "mobile" && a.metadata?.deviceName === "Moto Edge",
      ),
    ).toBe(true);
  });

  it("handles skills, experience, achievements, posts, dashboard, and audit endpoints", async () => {
    const catRes = await skillCatPost(
      authReq("https://example.com/api/mobile/v1/skills/categories", {
        method: "POST",
        body: JSON.stringify({ name: "Backend", slug: "backend" }),
      }),
    );
    expect(catRes.status).toBe(201);
    const { category } = (await catRes.json()) as { category: { id: string } };

    const skillRes = await skillsPost(
      authReq("https://example.com/api/mobile/v1/skills", {
        method: "POST",
        body: JSON.stringify({
          categoryId: category.id,
          name: "PostgreSQL",
          level: "CORE",
        }),
      }),
    );
    expect(skillRes.status).toBe(201);

    const listSkills = await skillsGet(
      authReq("https://example.com/api/mobile/v1/skills"),
    );
    expect(listSkills.status).toBe(200);

    const expRes = await expPost(
      authReq("https://example.com/api/mobile/v1/experience", {
        method: "POST",
        body: JSON.stringify({
          title: "Backend Intern",
          organization: "Example Org",
          type: "Internship",
          startDate: "2026-06",
          description: "Worked on REST APIs.",
        }),
      }),
    );
    expect(expRes.status).toBe(201);

    const achRes = await achPost(
      authReq("https://example.com/api/mobile/v1/achievements", {
        method: "POST",
        body: JSON.stringify({
          title: "Ideathon Runner-Up",
          issuer: "University",
          year: "2026",
          status: "PUBLISHED",
        }),
      }),
    );
    expect(achRes.status).toBe(201);

    const postRes = await postsPost(
      authReq("https://example.com/api/mobile/v1/posts", {
        method: "POST",
        body: JSON.stringify({
          title: "Session Rotation Notes",
          slug: "session-rotation-notes",
          content: "Notes on HMAC JWT and refresh token rotation.",
          tags: ["Security", "Auth"],
          status: "PUBLISHED",
        }),
      }),
    );
    expect(postRes.status).toBe(201);

    const postsListRes = await postsGet(
      authReq("https://example.com/api/mobile/v1/posts"),
    );
    expect(postsListRes.status).toBe(200);

    const dashRes = await dashboardGet(
      authReq("https://example.com/api/mobile/v1/dashboard"),
    );
    expect(dashRes.status).toBe(200);
    const dashBody = (await dashRes.json()) as {
      skillsCount: number;
      postsPublished: number;
      unreadMessages: number;
    };
    expect(dashBody.skillsCount).toBe(1);
    expect(dashBody.postsPublished).toBe(1);
    expect(dashBody.unreadMessages).toBe(1);

    const auditRes = await auditGet(
      authReq("https://example.com/api/mobile/v1/audit?limit=10"),
    );
    expect(auditRes.status).toBe(200);
    const auditBody = (await auditRes.json()) as { items: unknown[] };
    expect(auditBody.items.length).toBeGreaterThanOrEqual(5);
  });

  it("handles messages export/flags, media upload validation/usage-check/purge, and partial settings", async () => {
    const msgRes = await messagesGet(
      authReq("https://example.com/api/mobile/v1/messages"),
    );
    expect(msgRes.status).toBe(200);

    const patchMsg = await messagePatch(
      authReq("https://example.com/api/mobile/v1/messages/msg-1", {
        method: "PATCH",
        body: JSON.stringify({ read: true, archived: true }),
      }),
      { params: Promise.resolve({ id: "msg-1" }) },
    );
    expect(patchMsg.status).toBe(200);
    expect(dbState.messages[0]!.read).toBe(true);
    expect(dbState.messages[0]!.archived).toBe(true);

    const csvRes = await messagesExport(
      authReq("https://example.com/api/mobile/v1/messages/export"),
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    expect(await csvRes.text()).toContain("Recruiter");

    const delMsg = await messageDelete(
      authReq("https://example.com/api/mobile/v1/messages/msg-1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "msg-1" }) },
    );
    expect(delMsg.status).toBe(200);

    // Reject spoofed magic bytes on upload
    const badForm = new FormData();
    badForm.append(
      "file",
      new File([Buffer.from("not-really-a-png-header")], "fake.png", {
        type: "image/png",
      }),
    );
    badForm.append("alt", "Fake image");
    const badUpload = await mediaPost(
      authReq("https://example.com/api/mobile/v1/media", {
        method: "POST",
        body: badForm,
      }),
    );
    expect(badUpload.status).toBe(400);

    // Valid PNG upload
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const okForm = new FormData();
    okForm.append(
      "file",
      new File([pngBytes], "preview.png", { type: "image/png" }),
    );
    okForm.append("alt", "Portfolio preview screenshot");
    const okUpload = await mediaPost(
      authReq("https://example.com/api/mobile/v1/media", {
        method: "POST",
        body: okForm,
      }),
    );
    expect(okUpload.status).toBe(201);
    const { media } = (await okUpload.json()) as {
      media: { id: string; url: string };
    };

    const altPatch = await mediaPatch(
      authReq(`https://example.com/api/mobile/v1/media/${media.id}`, {
        method: "PATCH",
        body: JSON.stringify({ alt: "Updated preview alt text" }),
      }),
      { params: Promise.resolve({ id: media.id }) },
    );
    expect(altPatch.status).toBe(200);

    // Settings partial update references media URL -> usage check blocks media delete
    const settingsBefore = await settingsGet(
      authReq("https://example.com/api/mobile/v1/settings"),
    );
    expect(settingsBefore.status).toBe(200);

    const partialPatch = await settingsPatch(
      authReq("https://example.com/api/mobile/v1/settings", {
        method: "PATCH",
        body: JSON.stringify({
          showOpenToWork: false,
          avatarUrl: media.url,
        }),
      }),
    );
    expect(partialPatch.status).toBe(200);
    expect(dbState.setting?.showOpenToWork).toBe(false);
    expect(cacheMocks.revalidateTag).toHaveBeenCalledWith(
      "portfolio:settings",
      "max",
    );

    const blockedDelete = await mediaDelete(
      authReq(`https://example.com/api/mobile/v1/media/${media.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: media.id }) },
    );
    expect(blockedDelete.status).toBe(400);

    // Detach media from settings, then soft delete, restore, soft delete, and purge
    await settingsPatch(
      authReq("https://example.com/api/mobile/v1/settings", {
        method: "PATCH",
        body: JSON.stringify({ avatarUrl: "/me.jpg" }),
      }),
    );
    const softDel = await mediaDelete(
      authReq(`https://example.com/api/mobile/v1/media/${media.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: media.id }) },
    );
    expect(softDel.status).toBe(200);

    const restoreRes = await mediaRestore(
      authReq(`https://example.com/api/mobile/v1/media/${media.id}/restore`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: media.id }) },
    );
    expect(restoreRes.status).toBe(200);

    await mediaDelete(
      authReq(`https://example.com/api/mobile/v1/media/${media.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: media.id }) },
    );
    const purgeRes = await mediaPurge(
      authReq(`https://example.com/api/mobile/v1/media/${media.id}/purge`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: media.id }) },
    );
    expect(purgeRes.status).toBe(200);
    expect(storageMocks.deleteFileFromStorage).toHaveBeenCalledTimes(1);
  });
});
