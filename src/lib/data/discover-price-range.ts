export function parseDiscoverPriceRange(input: string) {
  const text = input.trim().replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
  if (!text) return { kind: "empty" } as const;
  const match = /^(\d+)(?:\.(\d{1,2}))?\s*(?:[-–—]|to|থেকে)\s*(\d+)(?:\.(\d{1,2}))?$/i.exec(text);
  if (!match) return { kind: "invalid" } as const;

  const min = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  const max = Number(match[3]) * 100 + Number((match[4] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
    return { kind: "invalid" } as const;
  }
  return { kind: "valid", min, max } as const;
}
