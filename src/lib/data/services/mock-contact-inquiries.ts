"use client";

export interface ContactInquiry {
  id: string;
  sender_name: string;
  sender_email: string;
  message: string;
  created_at: string;
  subject?: string | null;
  sender_phone?: string | null;
  status?: "New" | "Read" | "Closed" | "Spam";
}

const empty: ContactInquiry[] = [];
let inquiries = empty;
const listeners = new Set<() => void>();

export function addMockContactInquiry(form: FormData) {
  const sender_name = String(form.get("name") ?? "").trim();
  const sender_email = String(form.get("email") ?? "").trim();
  const message = String(form.get("message") ?? "").trim();
  if (!sender_name || !sender_email || !message || sender_name.length > 100 ||
      sender_email.length > 254 || message.length > 3000) return false;
  inquiries = [{
    id: crypto.randomUUID(), sender_name, sender_email, message, created_at: new Date().toISOString(),
  }, ...inquiries].slice(0, 100);
  listeners.forEach((listener) => listener());
  return true;
}

export function subscribeToMockContactInquiries(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getMockContactInquiries() {
  return inquiries;
}

export function getEmptyMockContactInquiries() {
  return empty;
}
