import { getAdminSetting } from "@/lib/actions/settings";
import { GROUND_TRUTH_SETTING } from "@/lib/seed-data";
import {
  SettingsManager,
  type AdminSettingsState,
} from "@/components/admin/SettingsManager";

export const instant = false;

async function loadSettings(): Promise<{
  dbAvailable: boolean;
  settings: AdminSettingsState;
}> {
  try {
    const settings = await getAdminSetting();
    return {
      dbAvailable: true,
      settings: {
        ...settings,
        defaultTheme:
          settings.defaultTheme === "light" || settings.defaultTheme === "system"
            ? settings.defaultTheme
            : "dark",
      },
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
    };
  }
}

export default async function AdminSettingsPage() {
  const data = await loadSettings();
  return (
    <SettingsManager
      initialSettings={data.settings}
      dbAvailable={data.dbAvailable}
    />
  );
}
