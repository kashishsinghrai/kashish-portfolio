import { getSecurityStatusAction } from "@/lib/actions/auth";
import { requireAuth } from "@/lib/session";
import { SecurityManager } from "@/components/admin/SecurityManager";

async function loadStatus() {
  const session = await requireAuth();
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
