import {getTranslations} from "next-intl/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {formatDateTime} from "@/lib/i18n/formatters";
import type {AppLocale} from "@/lib/i18n/config";
import {ManagementActionForm} from "./ManagementActionForm";
export async function AccountNotifications({locale}:{locale:AppLocale}){
 const t=await getTranslations("admin.management"),client=await createSupabaseServerClient();
 const result=await client?.rpc("list_my_account_notifications",{p_limit:100,p_after:null});
 const rows=!result?.error&&Array.isArray(result?.data)?result.data:null;
 return <section className="space-y-4 rounded-2xl border border-border-subtle bg-bg-surface p-6">
  {rows===null?<p role="alert">{t("unavailable")}</p>:rows.length===0?<p>{t("empty")}</p>:<ul className="divide-y divide-border-subtle">{rows.map((row)=><li key={row.id} className="space-y-2 py-4"><h2 className="font-semibold">{row.title}</h2><p className="whitespace-pre-wrap break-words text-sm">{row.message}</p><time className="text-sm text-text-secondary" dateTime={row.created_at}>{formatDateTime(row.created_at,locale)}</time>{row.status==="Unread"&&<ManagementActionForm id={row.id} kind="notification"/>}</li>)}</ul>}
 </section>;
}
