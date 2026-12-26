import Link from "next/link";
import { FileQuestion, Home, Store } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { Button } from "@/components/ui/button";

export default async function NotFound() {
  const { t, lang } = await getI18n();
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16">
      <div className="mx-auto flex max-w-lg flex-col items-center gap-4 text-center">
        <span className="grid size-20 place-items-center rounded-3xl bg-muted text-muted-foreground">
          <FileQuestion className="size-10" />
        </span>
        <p className="font-mono text-5xl font-extrabold text-primary/25">404</p>
        <h1 className="text-2xl font-extrabold">{t("patient.unavailable")}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("patient.unavailableDesc")}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link href="/">
              <Store className="size-4" /> {t("nav.store")}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">
              <Home className="size-4" /> {lang === "ar" ? "الرئيسية" : "Accueil"}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
