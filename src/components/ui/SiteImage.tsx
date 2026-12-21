import Image from "next/image";

/** Fills its nearest positioned parent. Decorative by default (empty alt). */
export function SiteImage({ src, alt = "", className = "", sizes = "100vw", priority = false }: {
  src: string; alt?: string; className?: string; sizes?: string; priority?: boolean;
}) {
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={`object-cover ${className}`} />;
}

/** Marks generic artwork so it is never mistaken for a photograph of the named place. */
export function IllustrativeBadge({ label }: { label: string }) {
  return (
    <span className="absolute left-2 top-2 z-10 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
      {label}
    </span>
  );
}
