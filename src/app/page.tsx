import { getTranslations } from "next-intl/server";
import SearchBar from "@/components/search-bar";
import AineExplainer from "@/components/aine-explainer";
import Disclaimer from "@/components/disclaimer";
import DataSource from "@/components/data-source";

type HomeProps = {
  searchParams?: Promise<{ q?: string | string[] }>;
};

export default async function Home({ searchParams }: HomeProps = {}) {
  const t = await getTranslations("app");
  const params = searchParams ? await searchParams : {};
  const rawQ = Array.isArray(params.q) ? params.q[0] : params.q;
  const initialQuery = typeof rawQ === "string" ? rawQ.trim() : "";

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-8">
      <div className="flex w-full max-w-2xl flex-col items-center gap-2">
        <h1 className="text-2xl font-bold md:text-3xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </div>
      <SearchBar initialQuery={initialQuery} />
      <div className="w-full max-w-2xl">
        <AineExplainer />
      </div>
      <div className="w-full max-w-2xl">
        <Disclaimer />
      </div>
      <div className="w-full max-w-2xl">
        <DataSource />
      </div>
    </main>
  );
}
