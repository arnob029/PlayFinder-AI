/**
 * The name shown in the dashboard greeting. Whitespace is tidied and a name whose words are
 * the same word or phrase repeated ("arnob arnob") is shown once. Returns "" when there is no
 * usable name so the caller can use the no-name greeting.
 */
export function greetingName(displayName: string | null | undefined): string {
  const words = (displayName ?? "").trim().split(/\s+/).filter(Boolean);
  for (let size = 1; size <= words.length / 2; size += 1) {
    if (words.length % size !== 0) continue;
    const unit = words.slice(0, size);
    const repeated = words.every((word, index) => word.toLowerCase() === unit[index % size].toLowerCase());
    if (repeated) return unit.join(" ");
  }
  return words.join(" ");
}
