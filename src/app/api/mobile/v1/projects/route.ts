import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  createProjectRecord,
  listProjectsForAdmin,
  type ProjectInput,
} from "@/lib/services/projects";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async () => {
    const data = await listProjectsForAdmin();
    return mobileJsonResponse(data);
  });
}

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<ProjectInput>(r);
    const project = await createProjectRecord(body, ctx);
    return mobileJsonResponse({ project }, { status: 201 });
  });
}
