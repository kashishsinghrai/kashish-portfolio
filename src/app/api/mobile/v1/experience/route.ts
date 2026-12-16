import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  createExperienceRecord,
  experienceInputSchema,
  listExperiencesForAdmin,
} from "@/lib/services/experience";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async () => {
    const data = await listExperiencesForAdmin();
    return mobileJsonResponse(data);
  });
}

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<z.input<typeof experienceInputSchema>>(r);
    const experience = await createExperienceRecord(body, ctx);
    return mobileJsonResponse({ experience }, { status: 201 });
  });
}
