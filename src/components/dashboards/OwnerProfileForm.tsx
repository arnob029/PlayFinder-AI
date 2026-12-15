"use client";
import {useActionState} from "react";
import {useTranslations} from "next-intl";
import {saveOwnerProfile} from "@/lib/auth/management-actions";
export function OwnerProfileForm({profile}:{profile:{business_name:string;business_phone:string|null;business_email:string|null}|null}){
 const t=useTranslations("owner.workspace"),[status,submit,pending]=useActionState(saveOwnerProfile,"idle");
 if(!profile)return <p role="status">{t("unavailable")}</p>;
 return <form action={submit} className="max-w-2xl space-y-4 rounded-2xl border border-border-subtle bg-bg-surface p-6">
  {([["businessName","business_name","text"],["businessPhone","business_phone","tel"],["businessEmail","business_email","email"]] as const).map(([name,field,type])=><label key={name} className="block space-y-2 text-sm font-medium">{t(field)}<input name={name} type={type} required={name==="businessName"} maxLength={name==="businessPhone"?24:name==="businessName"?100:254} defaultValue={profile[field]??""} className="block min-h-11 w-full rounded-lg border border-border-strong px-3"/></label>)}
  <button disabled={pending} className="sports-action">{t("save")}</button>
  {status!=="idle"&&<p role={status==="saved"?"status":"alert"}>{t(status)}</p>}
 </form>;
}
