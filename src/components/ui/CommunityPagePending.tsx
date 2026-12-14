import { getTranslations } from "next-intl/server";

export async function CommunityPagePending() {
  const t = await getTranslations("common");
  return <p role="status" className="mx-auto max-w-5xl px-4 py-10">{t("loading")}</p>;
}
