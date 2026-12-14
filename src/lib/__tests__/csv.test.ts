import { describe, it, expect } from "vitest";
import { escapeCsvCell, formatMessagesCsv } from "@/lib/csv";

describe("CSV export helper", () => {
  it("escapes quotes, commas, newlines, and spreadsheet formulas", () => {
    expect(escapeCsvCell('Hello, "world"')).toBe('"Hello, ""world"""');
    expect(escapeCsvCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
    expect(escapeCsvCell("+1234")).toBe("'+1234");
    expect(escapeCsvCell("-42")).toBe("'-42");
    expect(escapeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("formats inbox rows cleanly with header and CRLF line endings", () => {
    const out = formatMessagesCsv([
      {
        id: "m1",
        createdAt: "2026-12-14T10:00:00.000Z",
        name: "Recruiter",
        email: "hr@example.com",
        subject: "Backend Intern",
        body: "Hello,\nInterested in chatting.",
        read: false,
        archived: false,
      },
    ]);
    expect(out).toContain("ID,Received At,Name,Email,Subject,Message,Read,Archived\r\n");
    expect(out).toContain('"Hello,\nInterested in chatting."');
    expect(out).toContain(",No,No\r\n");
  });
});
