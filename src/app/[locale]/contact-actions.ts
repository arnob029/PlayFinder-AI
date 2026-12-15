"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function submitContactRequest(form: FormData) {
  if (!(form instanceof FormData)) return false;
  const name = form.get("name");
  const email = form.get("email");
  const type = form.get("type");
  const message = form.get("message");
  const subject = form.get("subject");
  const phone = form.get("phone");
  if (form.get("website")) return false;
  if (
    typeof name !== "string" || !name.trim() || name.length > 100 ||
    typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    (type !== "guest" && type !== "player" && type !== "owner") ||
    typeof message !== "string" || !message.trim() || message.length > 3000 ||
    (subject !== null && (typeof subject !== "string" || !subject.trim() || subject.length > 160)) ||
    (phone !== null && (typeof phone !== "string" || (phone.trim() && !/^\+?[0-9 ()-]{7,24}$/.test(phone.trim()))))
  ) return false;

  const client = await createSupabaseServerClient();
  if (!client) return false;
  let { error } = await client.rpc(subject !== null || phone !== null ? "submit_contact_request_v2" : "submit_contact_request", {
    p_name: name,
    p_email: email,
    p_sender_type: type,
    p_message: message,
    ...(subject !== null || phone !== null ? { p_subject: subject, p_phone: typeof phone === "string" ? phone.trim() || null : null } : {}),
  });
  if (error && ["PGRST202","42883"].includes(error.code) && (subject !== null || phone !== null)) {
    const recorded = [typeof subject === "string" ? `Subject: ${subject.trim()}` : "", typeof phone === "string" && phone.trim() ? `Phone: ${phone.trim()}` : "", message.trim()].filter(Boolean).join("\n\n");
    if (recorded.length > 3000) return false;
    ({error} = await client.rpc("submit_contact_request",{p_name:name,p_email:email,p_sender_type:type,p_message:recorded}));
  }
  return !error;
}
