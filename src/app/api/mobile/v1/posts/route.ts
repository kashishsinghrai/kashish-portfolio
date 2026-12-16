import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  createPostRecord,
  listPostsForAdmin,
  postInputSchema,
} from "@/lib/services/posts";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async () => {
    const data = await listPostsForAdmin();
    return mobileJsonResponse(data);
  });
}

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<z.input<typeof postInputSchema>>(r);
    const post = await createPostRecord(body, ctx);
    return mobileJsonResponse({ post }, { status: 201 });
  });
}
