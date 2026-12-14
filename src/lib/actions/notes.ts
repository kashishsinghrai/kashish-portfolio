"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";

const noteSchema = z.object({
  title: z.string().trim().min(1).max(160),
  content: z.string().trim().min(1),
  category: z.string().trim().max(60).nullable().optional(),
});

export async function getNotes() {
  return prisma.note.findMany({
    orderBy: { createdAt: "desc" },
  });
}

export async function createNote(data: z.input<typeof noteSchema>) {
  await requireAuth();
  const parsed = noteSchema.parse(data);

  const note = await prisma.note.create({
    data: {
      title: parsed.title,
      content: parsed.content,
      category: parsed.category ?? null,
    },
  });

  revalidatePath("/notes");
  revalidatePath("/admin");
  return note;
}

export async function updateNote(
  id: string,
  data: Partial<z.input<typeof noteSchema>>,
) {
  await requireAuth();
  const parsed = noteSchema.partial().parse(data);

  const note = await prisma.note.update({
    where: { id: z.string().uuid().parse(id) },
    data: parsed,
  });

  revalidatePath("/notes");
  revalidatePath("/admin");
  return note;
}

export async function deleteNote(id: string) {
  await requireAuth();
  await prisma.note.delete({
    where: { id: z.string().uuid().parse(id) },
  });

  revalidatePath("/notes");
  revalidatePath("/admin");
  return { success: true };
}
