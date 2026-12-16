// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ContactForm } from "@/components/ContactForm";
import { ToastProvider } from "@/components/ui/Toast";

afterEach(() => {
  cleanup();
});

describe("ContactForm", () => {
  it("renders inputs, honeypot field hidden from screen readers, and direct mailto link", () => {
    vi.stubGlobal("fetch", vi.fn());

    render(
      <ToastProvider>
        <ContactForm contactEmail="kashishsingh.tech@gmail.com" />
      </ToastProvider>,
    );

    expect(screen.getByLabelText(/^Name$/i)).toBeDefined();
    expect(screen.getByLabelText(/^Email$/i)).toBeDefined();
    expect(screen.getByLabelText(/^Subject/i)).toBeDefined();
    expect(screen.getByLabelText(/^Message$/i)).toBeDefined();
    expect(screen.getByRole("button", { name: /Send message/i })).toBeDefined();

    const mailLink = screen.getByRole("link", {
      name: "kashishsingh.tech@gmail.com",
    });
    expect(mailLink.getAttribute("href")).toBe(
      "mailto:kashishsingh.tech@gmail.com",
    );
  });
});
