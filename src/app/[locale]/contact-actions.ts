"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function submitContactRequest(form: FormData) {
  if (!(form instanceof FormData)) return false;
  const name = form.get("name");
  const email = form.get("email");
  const type = form.get("type");
  const message = form.get("message");
  if (
    typeof name !== "string" || !name.trim() || name.length > 100 ||
    typeof email !== "string" || email.length > 254 ||
    (type !== "guest" && type !== "player" && type !== "owner") ||
    typeof message !== "string" || !message.trim() || message.length > 3000
  ) return false;

  const client = await createSupabaseServerClient();
  if (!client) return false;
  const { error } = await client.rpc("submit_contact_request", {
    p_name: name,
    p_email: email,
    p_sender_type: type,
    p_message: message,
  });
  return !error;
}
