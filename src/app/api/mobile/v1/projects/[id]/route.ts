import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  softDeleteProjectRecord,
  updateProjectRecord,
  type ProjectInput,
} from "@/lib/services/projects";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const { id } = await context.params;
    const body = await parseJsonBody<Partial<ProjectInput>>(r);
    const project = await updateProjectRecord(id, body, ctx);
    return mobileJsonResponse({ project });
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const result = await softDeleteProjectRecord(id, ctx);
    return mobileJsonResponse(result);
  });
}
