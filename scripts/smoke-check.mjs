#!/usr/bin/env node

const baseUrl = (process.argv[2] || "http://127.0.0.1:3106").replace(/\/$/, "");

const BANNED_PATTERNS = [
  /kashishsingh124356@gmail\.com/i,
  /\bsoftware architect\b/i,
  /\bFounder & CEO\b/i,
  /\benterprise-grade\b/i,
  /\bworld-class\b/i,
  /\brevolutionary\b/i,
  /\bzero vulnerabilities\b/i,
  /\bTODO\b/i,
];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function run() {
  const publicRoutes = [
    "/",
    "/projects",
    "/projects/developer-portfolio-cms",
    "/about",
    "/contact",
    "/resume",
    "/sitemap.xml",
    "/robots.txt",
  ];

  for (const route of publicRoutes) {
    const res = await fetch(`${baseUrl}${route}`);
    assert(res.status === 200, `Expected 200 for ${route}, got ${res.status}`);

    if (!route.endsWith(".xml") && !route.endsWith(".txt")) {
      const csp = res.headers.get("content-security-policy");
      const xfo = res.headers.get("x-frame-options");
      const xcto = res.headers.get("x-content-type-options");
      assert(Boolean(csp), `${route} missing Content-Security-Policy header`);
      assert(Boolean(xfo), `${route} missing X-Frame-Options header`);
      assert(xcto === "nosniff", `${route} missing X-Content-Type-Options=nosniff`);

      const html = await res.text();
      for (const pattern of BANNED_PATTERNS) {
        assert(
          !pattern.test(html),
          `${route} matched banned wording/legacy email pattern: ${pattern}`,
        );
      }
    }
    console.log(`PASS GET ${route} -> ${res.status}`);
  }

  const homeHtml = await (await fetch(`${baseUrl}/`)).text();
  assert(
    homeHtml.includes("kashishsingh.tech@gmail.com"),
    "Home page missing updated contact email kashishsingh.tech@gmail.com",
  );

  const resumePageHtml = await (await fetch(`${baseUrl}/resume`)).text();
  const resumeRes = await fetch(`${baseUrl}/api/resume`);
  if (resumePageHtml.includes("Resume coming soon")) {
    assert(
      resumeRes.status === 404,
      `Expected 404 for /api/resume when no resume is uploaded, got ${resumeRes.status}`,
    );
    console.log("PASS GET /api/resume (unconfigured) -> 404");
  } else {
    assert(
      resumeRes.status === 200,
      `Expected 200 for /api/resume when resume is uploaded, got ${resumeRes.status}`,
    );
    assert(
      (resumeRes.headers.get("content-type") || "").includes("application/pdf"),
      "/api/resume did not return application/pdf",
    );
    console.log("PASS GET /api/resume -> application/pdf");
  }

  const adminRedirectRes = await fetch(`${baseUrl}/admin`, {
    redirect: "manual",
  });
  assert(
    adminRedirectRes.status >= 300 && adminRedirectRes.status < 400,
    `Expected redirect for unauthenticated /admin, got ${adminRedirectRes.status}`,
  );
  assert(
    (adminRedirectRes.headers.get("location") || "").includes("/admin/login"),
    "/admin redirect location did not target /admin/login",
  );
  console.log("PASS GET /admin (unauthenticated) -> redirect to /admin/login");

  const apiAdminRes = await fetch(`${baseUrl}/api/admin/media`, {
    method: "POST",
  });
  assert(
    apiAdminRes.status === 401,
    `Expected 401 for unauthenticated /api/admin/media, got ${apiAdminRes.status}`,
  );
  console.log("PASS POST /api/admin/media (unauthenticated) -> 401");

  console.log("\nAll smoke checks passed.");
}

run().catch((err) => {
  console.error("SMOKE CHECK FAILED:", err.message);
  process.exit(1);
});
