import * as React from "react";
import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/session";
import { AdminShell } from "@/components/admin/AdminShell";

export const instant = false;

async function ProtectedGate({ children }: { children: React.ReactNode }) {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/admin/login");
  }

  return <AdminShell email={session.email}>{children}</AdminShell>;
}

export default function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted">
          Verifying admin session...
        </div>
      }
    >
      <ProtectedGate>{children}</ProtectedGate>
    </React.Suspense>
  );
}
