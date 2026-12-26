import type { TranslationKey } from "@/lib/i18n";

export type BadgeKey = "FIRST" | "BRONZE" | "SILVER" | "GOLD" | "PLATINUM" | "ZAKAT" | "POOL" | "MULTI";

export const BADGE_TIERS: { key: BadgeKey; threshold: number }[] = [
  { key: "BRONZE", threshold: 10_000 },
  { key: "SILVER", threshold: 30_000 },
  { key: "GOLD", threshold: 75_000 },
  { key: "PLATINUM", threshold: 200_000 },
];

export type DonorStats = {
  totalPaid: number;
  paidCount: number;
  directPatients: number;
  zakatCount: number;
  poolCount: number;
};

export function computeDonorBadges(stats: DonorStats): {
  badges: BadgeKey[];
  next?: { key: BadgeKey; threshold: number };
} {
  const badges: BadgeKey[] = [];
  if (stats.paidCount >= 1) badges.push("FIRST");
  for (const tier of BADGE_TIERS) {
    if (stats.totalPaid >= tier.threshold) badges.push(tier.key);
  }
  if (stats.zakatCount >= 1) badges.push("ZAKAT");
  if (stats.poolCount >= 1) badges.push("POOL");
  if (stats.directPatients >= 3) badges.push("MULTI");
  const next = BADGE_TIERS.find((t) => stats.totalPaid < t.threshold);
  return { badges, next };
}

export const BADGE_I18N: Record<BadgeKey, TranslationKey> = {
  FIRST: "dd.badgeFirst",
  BRONZE: "dd.badgeBronze",
  SILVER: "dd.badgeSilver",
  GOLD: "dd.badgeGold",
  PLATINUM: "dd.badgePlatinum",
  ZAKAT: "dd.badgeZakat",
  POOL: "dd.badgePool",
  MULTI: "dd.badgeMulti",
};
