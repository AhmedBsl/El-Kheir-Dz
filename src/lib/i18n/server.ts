import { cookies } from "next/headers";
import { LANG_COOKIE, DEFAULT_LANG, isLang, createT, dirOf, type Lang, type TFunction } from "./index";

export async function getLang(): Promise<Lang> {
  const store = await cookies();
  const value = store.get(LANG_COOKIE)?.value;
  return isLang(value) ? value : DEFAULT_LANG;
}

export async function getI18n(): Promise<{ lang: Lang; dir: "rtl" | "ltr"; t: TFunction }> {
  const lang = await getLang();
  return { lang, dir: dirOf(lang), t: createT(lang) };
}
