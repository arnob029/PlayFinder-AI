import type { ReactNode } from "react";
import { SiteImage } from "@/components/ui/SiteImage";

/** A sports identity surface; the court illustration is decorative, never player data. */
export function SportsHero({ eyebrow, title, description, children, media, image }: {
  eyebrow: string; title: string; description?: string; children?: ReactNode; media?: ReactNode;
  /** Optional non-personal cover picture (public path), shown beneath a dark overlay. */
  image?: string;
}) {
  return (
    <header className="sports-hero">
      {image && <>
        <SiteImage src={image} sizes="(min-width: 1152px) 1152px, 100vw" className="-z-10 opacity-50" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0c231c] via-[#0c231c]/70 to-transparent" />
      </>}
      <div className="sports-court" aria-hidden="true"><span /><i /></div>
      <div className={media ? "relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center" : "relative z-10 max-w-2xl"}>
        {media}
        <div className="min-w-0 max-w-2xl">
        <p className="sports-eyebrow">{eyebrow}</p>
        <h1 className="mt-4 break-words font-heading text-3xl font-bold leading-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-3 max-w-lg text-base leading-relaxed text-white/80">{description}</p>}
        {children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}
        </div>
      </div>
    </header>
  );
}

export function PlayerInitials({ name, large = false, avatarUrl }: { name: string; large?: boolean; avatarUrl?: string | null }) {
  if (avatarUrl) {
    // Private signed avatar URLs are intentionally served directly, without a public image cache.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={avatarUrl} alt="" aria-hidden="true" className={`rounded-full object-cover ${large ? "size-24" : "size-11"}`} />;
  }
  return <span aria-hidden="true" className={`player-initials ${large ? "player-initials-large" : ""}`}>
    {name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase() || "P"}
  </span>;
}
