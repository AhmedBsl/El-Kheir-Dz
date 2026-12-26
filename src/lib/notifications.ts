import { eq } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { notifications, users } from "@/db/schema";
import { sendPushToUser } from "@/lib/push";

export type NotifyInput = {
  type: string;
  titleFr: string;
  titleAr: string;
  bodyFr: string;
  bodyAr: string;
  link?: string | null;
};

/** Inserts an in-app notification and fires a Web Push (best effort). */
export async function notifyUser(db: Database, userId: string, input: NotifyInput): Promise<void> {
  await db.insert(notifications).values({
    userId,
    type: input.type,
    titleFr: input.titleFr,
    titleAr: input.titleAr,
    bodyFr: input.bodyFr,
    bodyAr: input.bodyAr,
    link: input.link ?? null,
  });
  // Fire-and-forget push; never block the main flow.
  void sendPushToUser(userId, {
    title: input.titleAr ? `${input.titleAr} — El-Khair DZ` : "El-Khair DZ",
    body: input.bodyAr || input.bodyFr,
    url: input.link ?? "/",
    tag: input.type,
  }).catch(() => {});
}

export async function notifyAdmins(db: Database, input: NotifyInput): Promise<void> {
  const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "ADMIN"));
  for (const admin of admins) {
    await notifyUser(db, admin.id, input);
  }
}

export async function notifyMany(db: Database, userIds: string[], input: NotifyInput): Promise<void> {
  const unique = [...new Set(userIds)];
  for (const id of unique) {
    await notifyUser(db, id, input);
  }
}
