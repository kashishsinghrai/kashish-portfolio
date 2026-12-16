import { redirect } from "next/navigation";
import { getSecurityStatusAction } from "@/lib/actions/auth";
import { getVerifiedSession } from "@/lib/session";
import { SecurityManager } from "@/components/admin/SecurityManager";

export const instant = false;

async function loadStatus() {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/admin/login");
  }
  try {
    const status = await getSecurityStatusAction();
    return { ...status, dbAvailable: true };
  } catch {
    return {
      email: session.email,
      totpEnabled: false,
      activeSessions: 0,
      dbAvailable: false,
    };
  }
}

export default async function AdminSecurityPage() {
  const initialStatus = await loadStatus();
  return <SecurityManager initialStatus={initialStatus} />;
}
