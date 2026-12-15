"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { manageAdminEntity,manageContactStatus,manageAccountNotification } from "@/lib/auth/management-actions";

export function ManagementActionForm({id,kind,state}: {id:string;kind:"account"|"report"|"contact"|"notification";state?:string}) {
  const t=useTranslations("admin.management");
  const [result,submit,pending]=useActionState(kind==="contact"?manageContactStatus:kind==="notification"?manageAccountNotification:manageAdminEntity,"idle");
  return <form action={submit} className="mt-3 flex flex-wrap items-center gap-3 text-sm">
    <input type="hidden" name="id" value={id}/>
    <input type="hidden" name="operation" value={kind==="account"?"account_status":"report_decision"}/>
    {kind==="contact"?<label>{t("status")}<select name="status" defaultValue={state} className="ml-2 min-h-11 rounded-lg border border-border-strong px-3">{["New","Read","Closed","Spam"].map(value=><option key={value} value={value}>{t(value)}</option>)}</select></label>:
      kind==="notification"?null:<>
        <label className="min-w-0 flex-1">{t("reason")}<input name="reason" required maxLength={1000} className="block min-h-11 w-full rounded-lg border border-border-strong px-3"/></label>
        <input type="hidden" name="state" value={kind==="account"?(state==="active"?"suspended":"active"):"Resolved"}/>
      </>}
    <button disabled={pending} className="sports-action">{t(kind==="notification"?"mark_read":kind==="account"?(state==="active"?"suspend":"activate"):kind==="report"?"resolve":"save")}</button>
    {result!=="idle"&&<p role={result==="saved"?"status":"alert"}>{t(result)}</p>}
  </form>;
}
