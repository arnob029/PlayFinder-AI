/** Contact number helpers. `normalizePhone` mirrors `app_private.normalize_phone` in migration 028 exactly. */
export function normalizePhone(input: string | null | undefined): string | null {
  const raw = (input ?? "").trim();
  if (!/^\+?[0-9 ()-]{7,24}$/.test(raw)) return null;
  let digits = raw.replace(/[^0-9]/g, "");
  if (raw.startsWith("+")) { /* already international */ }
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("880") && digits.length === 13) { /* national number with country code */ }
  else if (digits.startsWith("01") && digits.length === 11) digits = `880${digits.slice(1)}`;
  else return null;
  if (!/^[1-9][0-9]{7,14}$/.test(digits)) return null;
  if (digits.startsWith("880") && !/^8801[3-9][0-9]{8}$/.test(digits)) return null;
  return `+${digits}`;
}

/** Readable international format. Bangladesh mobiles: +880 1XXX-XXXXXX; other numbers: grouped by country code. */
export function formatPhoneDisplay(e164: string): string {
  const bd = /^\+880(1[0-9]\d{2})(\d{6})$/.exec(e164);
  if (bd) return `+880 ${bd[1]}-${bd[2]}`;
  const other = /^\+(\d{1,3})(\d+)$/.exec(e164);
  return other ? `+${other[1]} ${other[2]}` : e164;
}

/** Direct chat link for a number offered for WhatsApp (provider-verified, or shown by the project's display setting; this is not proof that a WhatsApp account exists). Returns null for anything that is not a normalised international number. */
export function whatsappUrl(e164: string | null | undefined): string | null {
  return e164 && /^\+[1-9][0-9]{7,14}$/.test(e164) ? `https://wa.me/${e164.slice(1)}` : null;
}

export interface WhatsappDistribution {
  total: number; withContact: number; verifiedWhatsapp: number; withoutWhatsapp: number;
  verifiedPercent: number; targetPercent: number; targetCount: number; additionalNeeded: number;
}

/** Actual WhatsApp coverage versus the 60% target; the gap is never closed by counting unverified numbers. */
export function computeWhatsappDistribution(total: number, withContact: number, verifiedWhatsapp: number, targetPercent = 60): WhatsappDistribution {
  const targetCount = Math.ceil((total * targetPercent) / 100);
  return {
    total, withContact, verifiedWhatsapp, withoutWhatsapp: total - verifiedWhatsapp,
    verifiedPercent: total === 0 ? 0 : Math.round((verifiedWhatsapp / total) * 1000) / 10,
    targetPercent, targetCount, additionalNeeded: Math.max(0, targetCount - verifiedWhatsapp),
  };
}
