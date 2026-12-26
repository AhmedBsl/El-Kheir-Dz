import { fr, type TranslationKey } from "./fr";
import { ar } from "./ar";

export type Lang = "ar" | "fr";
export type TranslateVars = Record<string, string | number>;

export const LANGS: Lang[] = ["ar", "fr"];
export const DEFAULT_LANG: Lang = "ar";
export const LANG_COOKIE = "ek_lang";

export const dictionaries: Record<Lang, Record<TranslationKey, string>> = { fr, ar };

export function isLang(value: unknown): value is Lang {
  return value === "ar" || value === "fr";
}

export function dirOf(lang: Lang): "rtl" | "ltr" {
  return lang === "ar" ? "rtl" : "ltr";
}

export function translate(lang: Lang, key: TranslationKey, vars?: TranslateVars): string {
  let str: string = dictionaries[lang][key] ?? fr[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

export type TFunction = (key: TranslationKey, vars?: TranslateVars) => string;

export function createT(lang: Lang): TFunction {
  return (key, vars) => translate(lang, key, vars);
}

export type { TranslationKey };
export { fr, ar };
