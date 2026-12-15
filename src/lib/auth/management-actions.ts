"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAccountSession } from "./account-session";
import { applyAdminOperation } from "./admin-operations";

export type ManagementStatus = "idle" | "saved" | "error";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function manageAccountNotification(_previous: ManagementStatus,form: FormData): Promise<ManagementStatus> {
  const id=String(form.get("id")??"");
  if(!uuid.test(id))return "error";
  const client=await createSupabaseServerClient();
  if(!client || !(await readAccountSession(client)).isAuthenticated)return "error";
  const result=await client.rpc("mark_my_account_notification",{p_id:id});
  if(result.error || result.data!==true)return "error";
  revalidatePath("/[locale]","layout");return "saved";
}
export async function manageContactStatus(_previous: ManagementStatus,form: FormData): Promise<ManagementStatus> {
  const id=String(form.get("id")??""),status=String(form.get("status")??"");
  if(!uuid.test(id)||!["New","Read","Closed","Spam"].includes(status))return "error";
  const client=await createSupabaseServerClient();
  if(!client || (await readAccountSession(client)).role!=="super_admin")return "error";
  const result=await client.rpc("set_contact_request_status",{p_id:id,p_status:status});
  if(result.error || result.data!==true)return "error";
  revalidatePath("/[locale]/admin/dashboard","layout");return "saved";
}
export async function manageAdminEntity(_previous: ManagementStatus,form: FormData): Promise<ManagementStatus> {
  const operation=String(form.get("operation")??""),state=String(form.get("state")??""),reason=String(form.get("reason")??"").trim();
  if(!reason || reason.length>1000)return "error";
  const targetId=String(form.get("id")??"");
  const command=operation==="account_status" && ["active","suspended"].includes(state)
    ? {operation:"account_status" as const,state:state as "active"|"suspended",targetId,reason}
    : operation==="report_decision" && ["Resolved","Dismissed"].includes(state)
      ? {operation:"report_decision" as const,state:state as "Resolved"|"Dismissed",targetId,reason} : null;
  if(!command || !(await applyAdminOperation(command)))return "error";
  revalidatePath("/[locale]/admin/dashboard","layout");return "saved";
}
export async function saveOwnerProfile(_previous: ManagementStatus,form: FormData): Promise<ManagementStatus> {
  const name=String(form.get("businessName")??"").trim(),phone=String(form.get("businessPhone")??"").trim(),email=String(form.get("businessEmail")??"").trim();
  if(!name||name.length>100||(phone&&!/^\+?[0-9 ()-]{7,24}$/.test(phone))||(email&&(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))))return "error";
  const client=await createSupabaseServerClient();
  if(!client||(await readAccountSession(client)).role!=="owner")return "error";
  const result=await client.rpc("save_my_owner_profile",{p_name:name,p_phone:phone||null,p_email:email||null});
  if(result.error)return "error";
  revalidatePath("/[locale]/owner/dashboard","layout");return "saved";
}
