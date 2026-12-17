import { verifyOtpAndResetAdminPassword } from "@/lib/password-reset-otp";
import { handleWebAuthResetRoute } from "@/lib/web-auth-reset";

export async function POST(req: Request) {
  return handleWebAuthResetRoute(req, ({ body, ipHash }) =>
    verifyOtpAndResetAdminPassword(body, { ipHash, source: "web" }),
  );
}
