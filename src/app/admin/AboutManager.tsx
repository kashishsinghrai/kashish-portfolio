"use client";

import React, { useState, useEffect } from "react";
import { getSettingForAdmin, upsertSetting } from "@/lib/actions/profile";

const inputClass =
  "w-full rounded-xl border border-border bg-elevated p-3 text-sm text-foreground focus:border-primary focus:outline-none";
const labelClass =
  "mb-2 block text-xs font-semibold uppercase tracking-wider text-muted";

export default function AboutManager() {
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [formData, setFormData] = useState({
    aboutBio: "",
    avatarUrl: "",
    resumeUrl: "",
    githubUrl: "",
    linkedinUrl: "",
    contactEmail: "",
    heroHeading: "",
    heroSubheading: "",
    heroChipText: "",
    showOpenToWork: true,
  });

  useEffect(() => {
    let active = true;
    getSettingForAdmin()
      .then((data) => {
        if (active && data) {
          setFormData({
            aboutBio: data.aboutBio || "",
            avatarUrl: data.avatarUrl || "",
            resumeUrl: data.resumeUrl || "",
            githubUrl: data.githubUrl || "",
            linkedinUrl: data.linkedinUrl || "",
            contactEmail: data.contactEmail || "",
            heroHeading: data.heroHeading || "",
            heroSubheading: data.heroSubheading || "",
            heroChipText: data.heroChipText || "",
            showOpenToWork: data.showOpenToWork,
          });
        }
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSuccessMsg("");
    try {
      await upsertSetting({
        aboutBio: formData.aboutBio,
        avatarUrl: formData.avatarUrl || undefined,
        resumeUrl: formData.resumeUrl || undefined,
        githubUrl: formData.githubUrl || undefined,
        linkedinUrl: formData.linkedinUrl || undefined,
        contactEmail: formData.contactEmail || undefined,
        heroHeading: formData.heroHeading || undefined,
        heroSubheading: formData.heroSubheading || undefined,
        heroChipText: formData.heroChipText || undefined,
        showOpenToWork: formData.showOpenToWork,
      });
      setSuccessMsg("Settings updated.");
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch {
      alert("Failed to update settings.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-sm text-muted">Loading settings...</div>;
  }

  return (
    <div className="surface-card space-y-6 p-6 sm:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Profile &amp; Settings</h2>
          <p className="mt-1 text-sm text-muted">
            Manage hero text, bio, and profile links.
          </p>
        </div>
        {successMsg && (
          <span className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
            {successMsg}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className={labelClass}>About Bio</label>
          <textarea
            required
            rows={6}
            value={formData.aboutBio}
            onChange={(e) =>
              setFormData((p) => ({ ...p, aboutBio: e.target.value }))
            }
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className={labelClass}>Contact Email</label>
            <input
              type="email"
              value={formData.contactEmail}
              onChange={(e) =>
                setFormData((p) => ({ ...p, contactEmail: e.target.value }))
              }
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Hero Chip</label>
            <input
              value={formData.heroChipText}
              onChange={(e) =>
                setFormData((p) => ({ ...p, heroChipText: e.target.value }))
              }
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>GitHub URL</label>
            <input
              value={formData.githubUrl}
              onChange={(e) =>
                setFormData((p) => ({ ...p, githubUrl: e.target.value }))
              }
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>LinkedIn URL</label>
            <input
              value={formData.linkedinUrl}
              onChange={(e) =>
                setFormData((p) => ({ ...p, linkedinUrl: e.target.value }))
              }
              className={inputClass}
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={formData.showOpenToWork}
            onChange={(e) =>
              setFormData((p) => ({ ...p, showOpenToWork: e.target.checked }))
            }
          />
          Show internship availability chip
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          className="h-11 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting ? "Saving..." : "Save Settings"}
        </button>
      </form>
    </div>
  );
}
