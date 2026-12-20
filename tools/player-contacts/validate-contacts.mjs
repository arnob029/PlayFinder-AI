// Validates a CSV of AUTHORIZED Player contacts and optionally emits a reviewable SQL script. It never connects to a
// database and never fabricates numbers. Columns: username,phone,share_consent,whatsapp_consent,whatsapp_verification_ref
//   share_consent / whatsapp_consent: "yes" only when the Player explicitly agreed.
//   whatsapp_verification_ref: the external provider's proof reference; without it the number is NOT marked verified.
import { readFileSync, writeFileSync } from "node:fs";
import { normalizePhone } from "../../src/lib/data/services/player-contact-format.ts";

const yes = (v) => /^(yes|true|1)$/i.test((v ?? "").trim());
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

export function parseCsv(text) {
  const rows = text.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split(",").map((c) => c.trim()));
  const header = rows.shift() ?? [];
  const index = Object.fromEntries(header.map((h, i) => [h, i]));
  for (const col of ["username", "phone", "share_consent"]) if (!(col in index)) throw new Error(`missing column ${col}`);
  return rows.map((r) => ({ username: (r[index.username] ?? "").toLowerCase(), phone: r[index.phone] ?? "", share: yes(r[index.share_consent]),
    whatsappConsent: yes(r[index.whatsapp_consent]), ref: r[index.whatsapp_verification_ref] ?? "" }));
}

/** Returns accepted rows and rejected rows with reasons; duplicate normalised numbers reject every row involved. */
export function validateContacts(rows) {
  const accepted = [], rejected = [], byPhone = new Map(), byUser = new Map();
  for (const row of rows) {
    const phone = normalizePhone(row.phone);
    if (!/^[a-z0-9_]{3,30}$/.test(row.username)) { rejected.push({ row, reason: "invalid username" }); continue; }
    if (!phone) { rejected.push({ row, reason: "invalid phone number" }); continue; }
    if (!row.share) { rejected.push({ row, reason: "no documented consent to share" }); continue; }
    (byPhone.get(phone) ?? byPhone.set(phone, []).get(phone)).push(row.username);
    (byUser.get(row.username) ?? byUser.set(row.username, []).get(row.username)).push(phone);
    accepted.push({ ...row, phone });
  }
  const clean = [];
  for (const row of accepted) {
    if (byPhone.get(row.phone).length > 1) rejected.push({ row, reason: "duplicate number after normalisation" });
    else if (byUser.get(row.username).length > 1) rejected.push({ row, reason: "username listed more than once" });
    else clean.push({ ...row, verified: row.whatsappConsent && row.ref !== "" });
  }
  return { accepted: clean, rejected };
}

export function toSql(accepted) {
  const lines = ["-- Authorized Player contacts. Review before running; never overwrites an existing contact.", "BEGIN;"];
  for (const r of accepted) {
    lines.push(`INSERT INTO public.player_contacts (player_id, phone_e164, share_with_players, whatsapp_consent, whatsapp_verified_phone, whatsapp_verified_at, whatsapp_verification_ref)`,
      `SELECT p.id, ${q(r.phone)}, true, ${r.whatsappConsent}, ${r.verified ? q(r.phone) : "NULL"}, ${r.verified ? "now()" : "NULL"}, ${r.verified ? q(r.ref) : "NULL"}`,
      `FROM public.profiles p WHERE p.username = ${q(r.username)} AND p.role_key = 'player' ON CONFLICT DO NOTHING;`);
  }
  return [...lines, "COMMIT;", ""].join("\n");
}

if (process.argv[1]?.endsWith("validate-contacts.mjs")) {
  const [file, ...flags] = process.argv.slice(2);
  if (!file) { console.error("usage: node validate-contacts.mjs contacts.csv [--emit-sql out.sql]"); process.exit(2); }
  const { accepted, rejected } = validateContacts(parseCsv(readFileSync(file, "utf8")));
  console.log(`accepted ${accepted.length} (verified WhatsApp ${accepted.filter((r) => r.verified).length}), rejected ${rejected.length}`);
  for (const r of rejected) console.log(`  rejected ${r.row.username || "(blank)"}: ${r.reason}`);
  const out = flags[flags.indexOf("--emit-sql") + 1];
  if (flags.includes("--emit-sql") && out) { writeFileSync(out, toSql(accepted)); console.log(`wrote ${out} (not executed)`); }
}
