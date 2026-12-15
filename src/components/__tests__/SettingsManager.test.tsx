// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { SettingsManager } from "@/components/admin/SettingsManager";
import { ToastProvider } from "@/components/ui/Toast";
import { GROUND_TRUTH_SETTING } from "@/lib/seed-data";

const setActiveResumeMock = vi.fn().mockResolvedValue({});

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

vi.mock("@/lib/actions/settings", () => ({
  updateSettingsAction: vi.fn().mockResolvedValue({}),
  setActiveResumeAction: (...args: unknown[]) => setActiveResumeMock(...args),
}));

afterEach(() => {
  cleanup();
  setActiveResumeMock.mockClear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const baseSettings = {
  ...GROUND_TRUTH_SETTING,
  defaultTheme: "dark" as const,
};

describe("SettingsManager resume upload and picker", () => {
  it("picks an existing PDF from the Media library dropdown, publishes it, and clears it", async () => {
    const existingUrl =
      "https://res.cloudinary.com/demo/raw/upload/v1/portfolio-media/resume.pdf";

    render(
      <ToastProvider>
        <SettingsManager
          initialSettings={baseSettings}
          initialPdfMedia={[
            {
              id: "med-1",
              filename: "resume.pdf",
              url: existingUrl,
              sizeBytes: 187829,
              provider: "cloudinary",
              createdAt: "2026-12-15T12:00:00.000Z",
            },
          ]}
          dbAvailable
        />
      </ToastProvider>,
    );

    const picker = screen.getByLabelText(
      /Choose uploaded PDF from Media library/i,
    ) as HTMLSelectElement;
    const urlInput = screen.getByLabelText(
      /Resume PDF URL/i,
    ) as HTMLInputElement;

    expect(urlInput.value).toBe("");

    fireEvent.change(picker, { target: { value: existingUrl } });

    expect(urlInput.value).toBe(existingUrl);
    expect(
      screen.getByRole("link", { name: /Preview linked PDF/i }),
    ).toBeDefined();

    fireEvent.click(
      screen.getByRole("button", { name: /Publish PDF now/i }),
    );
    await waitFor(() => {
      expect(setActiveResumeMock).toHaveBeenCalledWith(existingUrl, "");
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Clear resume link/i }),
    );
    expect(urlInput.value).toBe("");
  });

  it("uploads a new PDF directly from Settings, publishes it immediately, and rejects non-PDF files", async () => {
    const uploadedUrl =
      "https://res.cloudinary.com/demo/raw/upload/v2/portfolio-media/new-resume.pdf";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        media: {
          id: "med-2",
          filename: "new-resume.pdf",
          url: uploadedUrl,
          mimeType: "application/pdf",
          sizeBytes: 102400,
          alt: "Resume PDF (new-resume.pdf)",
          provider: "cloudinary",
          createdAt: "2026-12-15T12:05:00.000Z",
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <ToastProvider>
        <SettingsManager
          initialSettings={baseSettings}
          initialPdfMedia={[]}
          dbAvailable
        />
      </ToastProvider>,
    );

    const fileInput = screen.getByLabelText(
      /Upload Resume PDF/i,
    ) as HTMLInputElement;
    const urlInput = screen.getByLabelText(
      /Resume PDF URL/i,
    ) as HTMLInputElement;

    const badFile = new File(["plain text"], "notes.txt", {
      type: "text/plain",
    });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(fetchMock).not.toHaveBeenCalled();

    const pdfFile = new File(["%PDF-1.4\n..."], "new-resume.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(urlInput.value).toBe(uploadedUrl);
      expect(setActiveResumeMock).toHaveBeenCalledWith(uploadedUrl, "");
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(endpoint).toBe("/api/admin/media");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
    expect(
      screen.getByText(/Resume PDF uploaded & published/i),
    ).toBeDefined();
  });
});
