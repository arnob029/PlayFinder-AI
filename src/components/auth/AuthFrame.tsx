import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { SportsHero } from "@/components/ui/SportsHero";

export function AuthFrame({ children, image }: { children: ReactNode; image?: string }) {
  const t = useTranslations("auth.design");
  return <main className="auth-frame mx-auto grid max-w-6xl gap-0 px-4 py-8 sm:py-12 lg:grid-cols-2">
    <div className="auth-story"><SportsHero eyebrow="PlayFinder AI" title={t("title")} description={t("description")} image={image} />
      <div className="grid gap-5 p-8 sm:grid-cols-3 lg:py-10">
        {["discover", "connect", "play"].map((key, index) => <div key={key}>
          <span className="text-sm font-bold text-brand-primary">0{index + 1}</span>
          <p className="mt-2 font-semibold">{t(key)}</p>
        </div>)}
      </div>
    </div>
    <div className="auth-form-panel">{children}</div>
  </main>;
}
