import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const HAS_LIVE_DB =
  process.env.PLAYWRIGHT_WITH_DB === "1" ||
  process.env.PLAYWRIGHT_WITH_DB === "true";

test.describe("Portfolio critical user flows", () => {
  test("1. Public pages render cleanly across desktop and 390px mobile with zero console errors or placeholder text", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    const routes = [
      "/",
      "/projects",
      "/projects/developer-portfolio-cms",
      "/projects/navojit-auth-universe",
      "/about",
      "/contact",
      "/resume",
    ];

    for (const route of routes) {
      await page.setViewportSize({ width: 1440, height: 900 });
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(res?.status()).toBe(200);
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("h1").first()).toBeVisible();

      const bodyText = await page.evaluate(() => document.body.innerText);
      expect(bodyText).not.toMatch(/\bTODO\b/i);
      expect(bodyText).not.toMatch(/Could not validate instant/i);

      await page.setViewportSize({ width: 390, height: 844 });
      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(hasHorizontalOverflow).toBe(false);
    }

    // ContactForm renders interactively inside home page without instant validation errors
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator('form input[name="name"]')).toBeVisible();
    await expect(page.locator('form input[name="email"]')).toBeVisible();
    await expect(page.locator('form textarea[name="message"]')).toBeVisible();

    // Projects with incomplete TODO placeholders remain hidden from public routes
    await page.goto("/projects", { waitUntil: "domcontentloaded" });
    const projectsListText = await page.evaluate(() => document.body.innerText);
    for (const draftTitle of ["GradLink", "Service Connect", "CareerPath AI"]) {
      expect(projectsListText).not.toContain(draftTitle);
    }

    for (const draftSlug of ["gradlink", "service-connect", "careerpath-ai"]) {
      await page.goto(`/projects/${draftSlug}`, { waitUntil: "domcontentloaded" });
      await expect(
        page.getByRole("heading", { name: /This page could not be found|Page not found|404/i }),
      ).toBeVisible();
      const draftBodyText = await page.evaluate(() => document.body.innerText);
      expect(draftBodyText).not.toMatch(/\bTODO\b/i);
    }

    // /resume shows coming soon unless admin uploaded a real PDF
    await page.goto("/resume", { waitUntil: "domcontentloaded" });
    const hasComingSoon = await page
      .getByRole("heading", { name: /Resume coming soon/i })
      .isVisible()
      .catch(() => false);

    const resumeRes = await page.request.get("/api/resume");
    if (hasComingSoon) {
      expect(resumeRes.status()).toBe(404);
      await expect(
        page.locator('iframe[title="Kashish Singh Resume PDF"]'),
      ).toHaveCount(0);
    } else {
      expect(resumeRes.status()).toBe(200);
      expect(resumeRes.headers()["content-type"]).toContain("application/pdf");
    }

    expect(errors).toEqual([]);

    // Friendly 404 check (runs after zero-console-error check since Chromium logs 404 resource status)
    const missingRes = await page.goto("/definitely-missing-route-check", {
      waitUntil: "domcontentloaded",
    });
    expect(missingRes?.status()).toBe(404);
    await expect(page.getByText(/HTTP 404/i)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Page not found/i }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Back home/i })).toBeVisible();
  });

  test("1d. Accent color picker applies 6 presets without flash and persists after reload", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "load" });

    await expect(page.getByTestId("rotating-role")).toBeVisible();

    const trigger = page.getByTestId("accent-picker-trigger");
    await trigger.click();
    const menu = page.getByTestId("accent-picker-menu");
    await expect(menu).toBeVisible();
    await expect(menu.locator('[role="radio"]')).toHaveCount(6);

    const initialPrimary = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--primary").trim(),
    );

    await page.getByTestId("accent-option-indigo-cyan").click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-accent",
      "indigo-cyan",
    );

    const updatedPrimary = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--primary").trim(),
    );
    expect(updatedPrimary.toLowerCase()).not.toBe(initialPrimary.toLowerCase());

    await page.reload({ waitUntil: "load" });
    await expect(page.locator("html")).toHaveAttribute(
      "data-accent",
      "indigo-cyan",
    );

    // Skills icon grid tap interaction + Scrollspy nav check
    const tsTile = page.getByRole("button", { name: "TypeScript — Core" });
    await tsTile.click();
    await expect(tsTile).toHaveAttribute("aria-pressed", "true");
    await expect(tsTile).toHaveAttribute("data-revealed", "true");

    const scrollSpyNav = page.getByTestId("scrollspy-nav");
    await expect(scrollSpyNav).toBeVisible();
    await scrollSpyNav.getByRole("link", { name: "Skills" }).click();
    await expect(
      scrollSpyNav.getByRole("link", { name: "Skills" }),
    ).toHaveAttribute("data-active", "true");
  });

  test("1b. Theme toggle switches html class, background color, and persists after reload", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "load" });

    const getThemeSnapshot = () =>
      page.evaluate(() => ({
        isDark: document.documentElement.classList.contains("dark"),
        isLight: document.documentElement.classList.contains("light"),
        bgColor: getComputedStyle(document.body).backgroundColor,
      }));

    const before = await getThemeSnapshot();
    const toggle = page.getByTestId("theme-toggle").first();
    await expect(toggle).toBeVisible();
    await toggle.click();

    await expect
      .poll(async () => (await getThemeSnapshot()).bgColor)
      .not.toBe(before.bgColor);

    const afterClick = await getThemeSnapshot();
    expect(afterClick.isDark).toBe(!before.isDark);
    expect(afterClick.isLight).toBe(!before.isLight);

    await page.reload({ waitUntil: "load" });
    await expect(page.getByTestId("theme-toggle").first()).toBeVisible();
    const afterReload = await getThemeSnapshot();
    expect(afterReload.isDark).toBe(afterClick.isDark);
    expect(afterReload.bgColor).toBe(afterClick.bgColor);
  });

  test("1c. Featured Projects, Skills, and Navojit sections remain visible without scroll or JavaScript", async ({
    browser,
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const assertSectionsVisible = async (targetPage: typeof page) => {
      for (const headingId of [
        "#featured-projects-heading",
        "#skills-heading",
        "#experience-heading",
        "#navojit-card-heading",
        "#contact-cta-heading",
      ]) {
        const heading = targetPage.locator(headingId);
        await expect(heading).toBeAttached();
        const section = heading.locator("xpath=ancestor::section[1]");
        const metrics = await section.evaluate((el) => {
          const style = getComputedStyle(el);
          const reveals = Array.from(el.querySelectorAll(".reveal-visible"));
          const hiddenReveals = reveals.filter(
            (r) => Number.parseFloat(getComputedStyle(r).opacity) < 0.99,
          ).length;
          return {
            opacity: Number.parseFloat(style.opacity),
            height: el.getBoundingClientRect().height,
            revealCount: reveals.length,
            hiddenReveals,
          };
        });
        expect(metrics.opacity).toBeGreaterThanOrEqual(0.99);
        expect(metrics.height).toBeGreaterThan(50);
        expect(metrics.hiddenReveals).toBe(0);
      }
    };

    await assertSectionsVisible(page);

    const noJsContext = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1440, height: 900 },
    });
    const noJsPage = await noJsContext.newPage();
    await noJsPage.goto("/", { waitUntil: "domcontentloaded" });
    await assertSectionsVisible(noJsPage);
    await noJsContext.close();
  });

  test("2a. Contact form validates client input and silently ignores spam honeypot", async ({
    page,
    request,
  }) => {
    await page.goto("/contact", { waitUntil: "domcontentloaded" });
    await page.fill('input[name="name"]', "Recruiter");
    await page.fill('input[name="email"]', "recruiter@example.com");
    await page.fill('textarea[name="message"]', "Hi");
    await page.getByRole("button", { name: /Send message/i }).click();
    await expect(page.getByText(/at least 10 characters/i)).toBeVisible();

    const spamRes = await request.post("/api/contact", {
      data: {
        name: "Spammer",
        email: "spam@example.com",
        subject: "Test",
        message: "Valid length message here",
        website: "https://spam.invalid",
      },
    });
    expect(spamRes.status()).toBe(200);
  });

  test("2b. Contact form persists message to PostgreSQL when DB is active", async ({
    request,
  }) => {
    test.skip(!HAS_LIVE_DB, "Live DB required for persisted contact submission");
    const uniqueEmail = `verifier-${Date.now()}@example.com`;
    const prisma = process.env.DATABASE_URL ? new PrismaClient() : null;

    try {
      const realRes = await request.post("/api/contact", {
        data: {
          name: "Playwright Verifier",
          email: uniqueEmail,
          subject: "Internship check",
          message: "Testing end-to-end contact persistence cleanly.",
          website: "",
        },
      });
      expect([200, 201]).toContain(realRes.status());

      const body = (await realRes.json()) as {
        success?: boolean;
        message?: string;
      };
      expect(body.success).toBe(true);
      expect(body.message).toMatch(/Message sent/i);

      expect(prisma).not.toBeNull();
      const persisted = await prisma!.message.findFirst({
        where: { email: uniqueEmail },
        orderBy: { createdAt: "desc" },
      });
      expect(persisted).not.toBeNull();
      expect(persisted?.name).toBe("Playwright Verifier");
      expect(persisted?.subject).toBe("Internship check");
      expect(persisted?.body).toBe(
        "Testing end-to-end contact persistence cleanly.",
      );
    } finally {
      if (prisma) {
        await prisma.message
          .deleteMany({ where: { email: uniqueEmail } })
          .catch(() => {});
        await prisma.$disconnect();
      }
    }
  });

  test("3a. Unauthenticated /admin and /api/admin routes fail closed cleanly", async ({
    page,
    request,
  }) => {
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/admin\/login/);
    await expect(
      page.getByRole("heading", { name: /Admin sign in/i }),
    ).toBeVisible();

    const mediaRes = await request.post("/api/admin/media");
    expect(mediaRes.status()).toBe(401);
  });

  test("3b, 4 & 5. Admin login, project create revalidates publicly, and soft delete removes it", async ({
    page,
  }) => {
    test.skip(!HAS_LIVE_DB, "Live DB required for authenticated CMS flows");

    const email = process.env.ADMIN_EMAIL ?? "kashishsingh.tech@gmail.com";
    const password = process.env.ADMIN_PASSWORD ?? "";
    const slug = `pw-smoke-${Date.now()}`;
    const title = `Playwright Smoke ${slug.slice(-6)}`;
    const prisma = process.env.DATABASE_URL ? new PrismaClient() : null;

    try {
      // Flow 3: Login
      await page.goto("/admin/login");
      await page.fill('input[name="email"]', email);
      await page.fill('input[name="password"]', password);
      await page.getByRole("button", { name: /Sign in to CMS/i }).click();
      await page.waitForURL(/\/admin$/);
      await expect(
        page.getByRole("heading", { name: /Dashboard/i }),
      ).toBeVisible();

      // Flow 4: Create project
      await page.goto("/admin/projects");
      await page.getByRole("button", { name: /New Project/i }).click();
      const form = page.locator("form");
      await form.locator("input").nth(0).fill(title);
      await form.locator("input").nth(1).fill(slug);
      await form
        .locator("input")
        .nth(2)
        .fill("End-to-end Playwright revalidation check.");
      await form
        .locator("textarea")
        .first()
        .fill("Automated smoke test project description.");
      await form.locator("select").selectOption("PUBLISHED");
      await page.getByRole("button", { name: /Create project/i }).click();

      await expect(page.getByRole("table").getByText(title)).toBeVisible();

      await page.goto("/projects", { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: title })).toBeVisible();

      // Flow 5: Soft delete disappears from /projects
      await page.goto("/admin/projects");
      await page
        .getByRole("button", { name: new RegExp(`Delete ${title}`, "i") })
        .click();
      await page.getByRole("button", { name: /Move to trash/i }).click();

      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.getByText(/can be restored for 30 days/i)).toBeVisible();
      await expect(
        page.getByRole("button", { name: new RegExp(`Delete ${title}`, "i") }),
      ).toHaveCount(0);

      await page.goto("/projects", { waitUntil: "domcontentloaded" });
      await expect(page.getByText(title)).toHaveCount(0);
    } finally {
      if (prisma) {
        await prisma.project.deleteMany({ where: { slug } }).catch(() => {});
        await prisma.$disconnect();
      }
    }
  });
});
