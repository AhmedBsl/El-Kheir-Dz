import {
  pgTable,
  pgEnum,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uuid,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ───────────────────────────── Enums ─────────────────────────────

export const userRoleEnum = pgEnum("user_role", ["DONOR", "PATIENT", "ADMIN"]);

/** Strict case lifecycle. A case is only publicly visible while ACTIVE (or COMPLETED). */
export const caseStatusEnum = pgEnum("case_status", [
  "PENDING_REVIEW",
  "CHANGES_REQUESTED",
  "ACTIVE",
  "REJECTED",
  "COMPLETED",
]);

export const specialtyEnum = pgEnum("specialty", [
  "SURGERY",
  "ONCOLOGY",
  "PEDIATRICS",
  "CHRONIC_MEDS",
  "PROSTHETICS",
  "OTHER",
]);

export const urgencyEnum = pgEnum("urgency", ["URGENT_24H", "HIGH", "NORMAL"]);

export const mediaKindEnum = pgEnum("media_kind", [
  "PHOTO",
  "PRESCRIPTION",
  "INVOICE",
  "LAB",
  "EVALUATION",
  "RECOVERY",
]);

export const paymentModeEnum = pgEnum("payment_mode", ["DIRECT", "POOL"]);

export const paymentMethodEnum = pgEnum("payment_method", ["CIB", "EDAHABIA", "BARIDIMOB", "CCP"]);

export const paymentStatusEnum = pgEnum("payment_status", ["PENDING", "PAID", "REJECTED", "FAILED"]);

export const payoutStatusEnum = pgEnum("payout_status", ["PROCESSING", "PAID"]);

export const distributionMethodEnum = pgEnum("distribution_method", [
  "EQUAL",
  "URGENCY",
  "ALMOST_FUNDED",
]);

export type CostItem = {
  labelFr: string;
  labelAr: string;
  amount: number;
};

// ───────────────────────────── Tables ─────────────────────────────

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  role: userRoleEnum("role").notNull().default("DONOR"),
  fullName: text("full_name").notNull(),
  email: text("email").unique(),
  phone: text("phone").unique(),
  passwordHash: text("password_hash").notNull(),
  wilayaCode: integer("wilaya_code"),
  organization: text("organization"),
  preferredLang: text("preferred_lang").notNull().default("ar"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    token: text("token").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const cases = pgTable(
  "cases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    patientName: text("patient_name").notNull(),
    age: integer("age").notNull(),
    gender: text("gender").notNull().default("M"),
    relation: text("relation"),
    wilayaCode: integer("wilaya_code").notNull(),
    specialty: specialtyEnum("specialty").notNull(),
    hospital: text("hospital").notNull(),
    summary: text("summary").notNull(),
    urgency: urgencyEnum("urgency").notNull().default("NORMAL"),
    targetAmount: integer("target_amount").notNull(),
    verifiedTargetAmount: integer("verified_target_amount"),
    raisedAmount: integer("raised_amount").notNull().default(0),
    status: caseStatusEnum("status").notNull().default("PENDING_REVIEW"),
    adminEvaluation: text("admin_evaluation"),
    adminNote: text("admin_note"),
    costItems: jsonb("cost_items").$type<CostItem[]>().notNull().default([]),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    activatedAt: timestamp("activated_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("cases_status_idx").on(t.status),
    index("cases_owner_idx").on(t.ownerId),
    index("cases_wilaya_idx").on(t.wilayaCode),
    index("cases_specialty_idx").on(t.specialty),
  ],
);

export const caseMedia = pgTable(
  "case_media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    kind: mediaKindEnum("kind").notNull(),
    url: text("url").notNull(),
    storageKey: text("storage_key"),
    caption: text("caption"),
    isCover: boolean("is_cover").notNull().default(false),
    blurred: boolean("blurred").notNull().default(false),
    redacted: boolean("redacted").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("case_media_case_idx").on(t.caseId)],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    receiptNumber: text("receipt_number").unique(),
    donorId: uuid("donor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mode: paymentModeEnum("mode").notNull(),
    patientId: uuid("patient_id").references(() => cases.id, { onDelete: "set null" }),
    amount: integer("amount").notNull(),
    method: paymentMethodEnum("method").notNull(),
    status: paymentStatusEnum("status").notNull().default("PENDING"),
    provider: text("provider").notNull().default("sandbox"),
    providerRef: text("provider_ref"),
    checkoutUrl: text("checkout_url"),
    receiptImageUrl: text("receipt_image_url"),
    isAnonymous: boolean("is_anonymous").notNull().default(false),
    isZakat: boolean("is_zakat").notNull().default(false),
    adminNote: text("admin_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    index("payments_donor_idx").on(t.donorId),
    index("payments_patient_idx").on(t.patientId),
    index("payments_status_idx").on(t.status),
    index("payments_mode_idx").on(t.mode),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    donorId: uuid("donor_id").references(() => users.id, { onDelete: "set null" }),
    displayName: text("display_name"),
    isAnonymous: boolean("is_anonymous").notNull().default(false),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("messages_case_idx").on(t.caseId)],
);

export const caseUpdates = pgTable(
  "case_updates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    mediaUrl: text("media_url"),
    storageKey: text("storage_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("case_updates_case_idx").on(t.caseId)],
);

export const savedCases = pgTable(
  "saved_cases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    donorId: uuid("donor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    caseId: uuid("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("saved_cases_unique_idx").on(t.donorId, t.caseId)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    titleFr: text("title_fr").notNull(),
    titleAr: text("title_ar").notNull(),
    bodyFr: text("body_fr").notNull(),
    bodyAr: text("body_ar").notNull(),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.readAt)],
);

export const poolDistributions = pgTable("pool_distributions", {
  id: uuid("id").primaryKey().defaultRandom(),
  method: distributionMethodEnum("method").notNull(),
  amount: integer("amount").notNull(),
  note: text("note"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const poolAllocations = pgTable(
  "pool_allocations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    distributionId: uuid("distribution_id")
      .notNull()
      .references(() => poolDistributions.id, { onDelete: "cascade" }),
    caseId: uuid("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
  },
  (t) => [index("pool_allocations_dist_idx").on(t.distributionId), index("pool_allocations_case_idx").on(t.caseId)],
);

export const poolShares = pgTable(
  "pool_shares",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    distributionId: uuid("distribution_id")
      .notNull()
      .references(() => poolDistributions.id, { onDelete: "cascade" }),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
    donorId: uuid("donor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
  },
  (t) => [index("pool_shares_dist_idx").on(t.distributionId), index("pool_shares_donor_idx").on(t.donorId)],
);

export const payouts = pgTable(
  "payouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    method: text("method").notNull(),
    reference: text("reference"),
    status: payoutStatusEnum("status").notNull().default("PROCESSING"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (t) => [index("payouts_case_idx").on(t.caseId)],
);

export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("push_sub_user_idx").on(t.userId)],
);

// ───────────────────────────── Relations ─────────────────────────────

export const casesRelations = relations(cases, ({ one, many }) => ({
  owner: one(users, { fields: [cases.ownerId], references: [users.id] }),
  media: many(caseMedia),
  messages: many(messages),
  updates: many(caseUpdates),
}));

export const caseMediaRelations = relations(caseMedia, ({ one }) => ({
  case: one(cases, { fields: [caseMedia.caseId], references: [cases.id] }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  donor: one(users, { fields: [payments.donorId], references: [users.id] }),
  patient: one(cases, { fields: [payments.patientId], references: [cases.id] }),
}));

// ───────────────────────────── Types ─────────────────────────────

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type PatientCase = typeof cases.$inferSelect;
export type NewPatientCase = typeof cases.$inferInsert;
export type CaseMedia = typeof caseMedia.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type CaseMessage = typeof messages.$inferSelect;
export type CaseUpdate = typeof caseUpdates.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type PoolDistribution = typeof poolDistributions.$inferSelect;
export type PoolAllocation = typeof poolAllocations.$inferSelect;
export type Payout = typeof payouts.$inferSelect;
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type CaseStatus = (typeof caseStatusEnum.enumValues)[number];
export type Specialty = (typeof specialtyEnum.enumValues)[number];
export type Urgency = (typeof urgencyEnum.enumValues)[number];
export type MediaKind = (typeof mediaKindEnum.enumValues)[number];
export type PaymentMode = (typeof paymentModeEnum.enumValues)[number];
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];
export type PaymentStatus = (typeof paymentStatusEnum.enumValues)[number];
export type DistributionMethod = (typeof distributionMethodEnum.enumValues)[number];
