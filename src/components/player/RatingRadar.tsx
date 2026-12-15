/** A reference-inspired radar drawn only when every real/source rating exists. */
export function RatingRadar({ items, label }: { items: { label: string; value: number | null }[]; label: string }) {
  if (items.length !== 5 || items.some(({ value }) => value === null || !Number.isFinite(value))) return null;
  const point = (index: number, radius: number) => {
    const angle = (index * 2 * Math.PI) / 5 - Math.PI / 2;
    return `${130 + Math.cos(angle) * radius},${130 + Math.sin(angle) * radius}`;
  };
  return <figure className="mt-5 rounded-xl bg-[#102e26] p-4">
    <svg viewBox="0 0 260 260" role="img" aria-label={label} className="mx-auto w-full max-w-64">
      <title>{label}</title>
      <desc>{items.map((item) => `${item.label}: ${item.value} / 5`).join("; ")}</desc>
      {[20, 40, 60, 80, 100].map((radius) => <polygon key={radius} points={items.map((_, index) => point(index, radius)).join(" ")} fill="none" stroke="#ffffff25" />)}
      {items.map((_, index) => <line key={index} x1="130" y1="130" x2={point(index, 100).split(",")[0]} y2={point(index, 100).split(",")[1]} stroke="#ffffff20" />)}
      <polygon points={items.map((item, index) => point(index, Math.max(0, Math.min(5, item.value!)) * 20)).join(" ")} fill="#b7d86a35" stroke="#b7d86a" strokeWidth="2" />
      {items.map((item, index) => <circle key={index} cx={point(index, Math.max(0, Math.min(5, item.value!)) * 20).split(",")[0]} cy={point(index, Math.max(0, Math.min(5, item.value!)) * 20).split(",")[1]} r="4" fill="#b7d86a" />)}
    </svg>
  </figure>;
}
