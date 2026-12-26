import type { Lang } from "@/lib/i18n";

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(n));
}

/** Formats an amount in Algerian Dinars: "150,000 DA" (fr) / "150,000 دج" (ar). */
export function formatDZD(amount: number, lang: Lang = "fr"): string {
  return `${formatNumber(amount)} ${lang === "ar" ? "دج" : "DA"}`;
}

export function formatDate(value: Date | string | null | undefined, lang: Lang = "fr"): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ-u-nu-latn" : "fr-DZ-u-nu-latn", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(value: Date | string | null | undefined, lang: Lang = "fr"): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ-u-nu-latn" : "fr-DZ-u-nu-latn", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatShortDate(value: Date | string | null | undefined, lang: Lang = "fr"): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ-u-nu-latn" : "fr-DZ-u-nu-latn", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function progressPercent(raised: number, target: number): number {
  if (!target || target <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((raised / target) * 100)));
}

export function remainingAmount(raised: number, target: number): number {
  return Math.max(0, target - raised);
}

export function parseAmount(input: string | number): number {
  if (typeof input === "number") return Math.round(input);
  const cleaned = input.replace(/[^\d]/g, "");
  return cleaned ? parseInt(cleaned, 10) : 0;
}

export type RelativeKey = "common.justNow" | "common.hoursAgo" | "common.daysAgo";

export function relativeTime(date: Date | string): { key: RelativeKey; count: number } {
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Date.now() - d.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return { key: "common.justNow", count: 0 };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { key: "common.hoursAgo", count: hours };
  return { key: "common.daysAgo", count: Math.floor(hours / 24) };
}

/** French number-to-words for receipt amounts (DZD). */
export function amountToFrenchWords(amount: number): string {
  const n = Math.round(Math.abs(amount));
  if (n === 0) return "zéro dinar algérien";

  const units = [
    "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf",
    "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf",
  ];
  const tens = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];

  function below100(x: number): string {
    if (x < 20) return units[x];
    const t = Math.floor(x / 10);
    const u = x % 10;
    if (t === 7 || t === 9) {
      // soixante-dix / quatre-vingt-dix use 60+10..19 / 80+10..19
      const base = tens[t];
      const rest = 10 + u;
      if (t === 7) return rest === 11 ? "soixante et onze" : `${base}-${units[rest]}`;
      return `${base}-${units[rest]}`;
    }
    if (u === 0) return t === 8 ? "quatre-vingts" : tens[t];
    if (u === 1 && t !== 8) return `${tens[t]} et un`;
    return `${tens[t]}-${units[u]}`;
  }

  function below1000(x: number): string {
    if (x < 100) return below100(x);
    const h = Math.floor(x / 100);
    const r = x % 100;
    const head = h === 1 ? "cent" : `${units[h]} cent${r === 0 ? "s" : ""}`;
    return r === 0 ? head : `${head} ${below100(r)}`;
  }

  function chunk(x: number): string {
    if (x < 1000) return below1000(x);
    const th = Math.floor(x / 1000);
    const r = x % 1000;
    const head = th === 1 ? "mille" : `${below1000(th)} mille`;
    return r === 0 ? head : `${head} ${below1000(r)}`;
  }

  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  const parts: string[] = [];
  if (millions > 0) parts.push(`${chunk(millions)} ${millions === 1 ? "million" : "millions"}`);
  if (thousands > 0) parts.push(thousands === 1 ? "mille" : `${below1000(thousands)} mille`);
  if (rest > 0) parts.push(below1000(rest));
  const words = parts.join(" ");
  return `${words} dinar${n > 1 ? "s" : ""} algérien${n > 1 ? "s" : ""}`;
}
