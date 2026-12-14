"use server";

import { clearSessionCookie, isAuthenticated } from "@/lib/session";

export async function checkAuthAction(): Promise<boolean> {
  return isAuthenticated();
}

export async function logoutAction(): Promise<{ success: boolean }> {
  await clearSessionCookie();
  return { success: true };
}
