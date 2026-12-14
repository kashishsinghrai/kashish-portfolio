import { test, expect } from "@playwright/test";

const HAS_LIVE_DB = process.env.PLAYWRIGHT_WITH_DB === "1";

test.describe("Portfolio critical user flows", () => {
  test("1. Public pages render cleanly across desktop and 390px mobile without console errors", async ({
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

      await page.setViewportSize({ width: 390, height: 844 });
      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(hasHorizontalOverflow).toBe(false);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const initialClass = await page.locator("html").getAttribute("class");
    await page
      .getByRole("button", { name: /Switch to|Toggle theme/i })
      .first()
      .click();
    const toggledClass = await page.locator("html").getAttribute("class");
    expect(toggledClass).not.toBe(initialClass);

    const resumeRes = await page.request.get("/api/resume");
    expect(resumeRes.status()).toBe(200);
    expect(resumeRes.headers()["content-type"]).toContain("application/pdf");

    expect(errors).toEqual([]);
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
    const realRes = await request.post("/api/contact", {
      data: {
        name: "Playwright Verifier",
        email: "verifier@example.com",
        subject: "Internship check",
        message: "Testing end-to-end contact persistence cleanly.",
        website: "",
      },
    });
    expect(realRes.status()).toBe(201);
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

    await expect(page.getByText(title)).toBeVisible();

    await page.goto("/projects", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(title)).toBeVisible();

    // Flow 5: Soft delete disappears from /projects
    await page.goto("/admin/projects");
    await page
      .getByRole("button", { name: new RegExp(`Delete ${title}`, "i") })
      .click();
    await page.getByRole("button", { name: /Move to trash/i }).click();

    await page.goto("/projects", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(title)).toHaveCount(0);
  });
});
