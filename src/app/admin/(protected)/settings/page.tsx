import { redirect } from "next/navigation";
import { getAdminSetting } from "@/lib/actions/settings";
import {
  getAdminPdfMedia,
  type ResumeMediaOption,
} from "@/lib/actions/media";
import { getVerifiedSession } from "@/lib/session";
import { GROUND_TRUTH_SETTING } from "@/lib/seed-data";
import {
  SettingsManager,
  type AdminSettingsState,
} from "@/components/admin/SettingsManager";

export const instant = false;

async function loadSettings(): Promise<{
  dbAvailable: boolean;
  settings: AdminSettingsState;
  pdfOptions: ResumeMediaOption[];
}> {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/admin/login");
  }
  try {
    const [settings, pdfOptions] = await Promise.all([
      getAdminSetting(),
      getAdminPdfMedia(),
    ]);
    return {
      dbAvailable: true,
      settings: {
        ...settings,
        defaultTheme:
          settings.defaultTheme === "light" || settings.defaultTheme === "system"
            ? settings.defaultTheme
            : "dark",
      },
      pdfOptions,
    };
  } catch {
    return {
      dbAvailable: false,
      settings: {
        ...GROUND_TRUTH_SETTING,
        defaultTheme:
          GROUND_TRUTH_SETTING.defaultTheme === "light" ||
          GROUND_TRUTH_SETTING.defaultTheme === "system"
            ? GROUND_TRUTH_SETTING.defaultTheme
            : "dark",
      },
      pdfOptions: [],
    };
  }
}

export default async function AdminSettingsPage() {
  const data = await loadSettings();
  return (
    <SettingsManager
      initialSettings={data.settings}
      initialPdfMedia={data.pdfOptions}
      dbAvailable={data.dbAvailable}
    />
  );
}
