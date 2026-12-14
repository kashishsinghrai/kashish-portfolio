import { describe, it, expect } from "vitest";
import { contactApiSchema, contactFormSchema } from "@/lib/validation";

describe("contact schemas", () => {
  it("accepts a valid submission", () => {
    const res = contactFormSchema.safeParse({
      name: "Recruiter Name",
      email: "recruiter@example.com",
      subject: "Internship",
      message: "Hello Kashish, we reviewed your portfolio and want to connect.",
      website: "",
    });
    expect(res.success).toBe(true);
  });

  it("defaults optional subject and website in contactApiSchema", () => {
    const res = contactApiSchema.safeParse({
      name: "Recruiter Name",
      email: "recruiter@example.com",
      message: "Hello Kashish, we reviewed your portfolio and want to connect.",
    });
    expect(res.success).toBe(true);
  });

  it("rejects invalid email and short message", () => {
    const res = contactFormSchema.safeParse({
      name: "A",
      email: "not-an-email",
      subject: "",
      message: "Hi",
      website: "",
    });
    expect(res.success).toBe(false);
  });
});
