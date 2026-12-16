import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  createSkillRecord,
  listSkillsForAdmin,
  skillInputSchema,
} from "@/lib/services/skills";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async () => {
    const data = await listSkillsForAdmin();
    return mobileJsonResponse(data);
  });
}

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<z.input<typeof skillInputSchema>>(r);
    const skill = await createSkillRecord(body, ctx);
    return mobileJsonResponse({ skill }, { status: 201 });
  });
}
