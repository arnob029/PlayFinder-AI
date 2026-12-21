import Link from "next/link";
import {redirect} from "next/navigation";
import {getTranslations} from "next-intl/server";
import {getAccountSession} from "@/lib/auth/account-session";
import {getAvatarUrls} from "@/lib/auth/avatars";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {getAccountBookings} from "@/lib/data/services/account-bookings";
import {getPendingFacilityReviews} from "@/lib/data/services/facility-reviews";
import {getPlayerFacilityListings} from "@/lib/data/services/pending-facility-previews";
import {DashboardLayout} from "@/components/navigation/DashboardLayout";
import {SportsHero} from "@/components/ui/SportsHero";
import {ConnectedDashboard} from "./ConnectedDashboard";
import {AccountBookingList} from "./AccountBookingList";
import {FacilityReviewPanel} from "./FacilityReviewPanel";
import {FacilityPinReviewPanel,type FacilityPinReview} from "./FacilityPinReviewPanel";
import {PersonalAccountSettings} from "./PersonalAccountSettings";
import {ContactRequestsPanel} from "./ContactRequestsPanel";
import {AccountNotifications} from "./AccountNotifications";
import {ManagementActionForm} from "./ManagementActionForm";
import {EventManagementPanel,type ManagedEvent} from "@/components/events/EventManagementPanel";
import type {AppLocale} from "@/lib/i18n/config";
import type {ContactInquiry} from "@/lib/data/services/mock-contact-inquiries";
import {formatDateTime} from "@/lib/i18n/formatters";
import {ConnectedOwnerApplications} from "./ConnectedOwnerApplications";

export const adminSections=["overview","facilities","bookings","events","contacts","users","reports","audit","notifications","settings"] as const;
export type AdminSection=typeof adminSections[number];
export async function AdminWorkspace({locale,section="overview",after}:{locale:AppLocale;section?:AdminSection;after?:string}){
 const session=await getAccountSession();
 if(!session.isAuthenticated)redirect(`/${locale}/login?next=${encodeURIComponent(`/admin/dashboard${section==="overview"?"":`/${section}`}`)}`);
 if(session.role!=="super_admin")return <ConnectedDashboard locale={locale} role="super_admin" accessIssue="denied"/>;
 const client=await createSupabaseServerClient(),t=await getTranslations("admin.management");
 const cursor=after&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(after)?after:null;
 const params={p_after:cursor,p_limit:25};
 const accounts=section==="users"?await client?.rpc("list_admin_accounts",params):null;
 const reports=section==="reports"?await client?.rpc("list_admin_reports",params):null;
 let auditQuery=client?.from("audit_logs").select("id,actor_role,action,target_entity_type,target_entity_id,reason,created_at").order("id").limit(25);
 if(cursor)auditQuery=auditQuery?.gt("id",cursor);
 const audit=section==="audit"?await auditQuery:null;
 let inquiries:ContactInquiry[]|null=null;
 if(section==="contacts"&&client){
  const fields="id,sender_name,sender_email,message,created_at";
  const result=await client.from("contact_requests").select(`${fields},subject,sender_phone,status`).order("created_at",{ascending:false}).limit(100);
  if(result.error&&["42703","PGRST204"].includes(result.error.code)){
    const legacy=await client.from("contact_requests").select(fields).order("created_at",{ascending:false}).limit(100);
    if(!legacy.error&&Array.isArray(legacy.data))inquiries=legacy.data;
  }else if(!result.error&&Array.isArray(result.data))inquiries=result.data as ContactInquiry[];
 }
 const rows=section==="users"?accounts?.data:section==="reports"?reports?.data:audit?.data;
 const rowError=section==="users"?accounts?.error:section==="reports"?reports?.error:audit?.error;
 const avatarUrl=section==="settings"&&session.username?(await getAvatarUrls([session.username])).get(session.username):null;
 const bookings=section==="bookings"?await getAccountBookings(session):null;
 const events=section==="events"?await client?.rpc("list_manageable_community_events"):null;
 const facilities=section==="facilities"?await getPendingFacilityReviews():null;
 const previews=section==="facilities"?await getPlayerFacilityListings():null;
 const pins=section==="facilities"?await client?.rpc("list_facility_pin_reviews"):null;
 const allFacilities=section==="facilities"?await client?.rpc("list_admin_facilities",params):null;
 return <DashboardLayout connected><div className="space-y-6">
  <SportsHero eyebrow="PlayFinder AI / Super Admin" title={t(section)} description={t("subtitle")}/>
  {section==="overview"&&<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{adminSections.filter(key=>key!=="overview").map(key=><Link key={key} href={`/${locale}/admin/dashboard/${key}`} className="flex min-h-24 items-center justify-between rounded-2xl border border-border-subtle bg-bg-surface p-5 font-semibold text-brand-primary">{t(key)}<span aria-hidden="true">↗︎</span></Link>)}</div>}
  {section==="facilities"&&<>
    {!allFacilities?.error&&Array.isArray(allFacilities?.data)&&<section className="grid gap-4 sm:grid-cols-2">{allFacilities.data.map(row=><article key={row.id} className="space-y-2 rounded-2xl border border-border-subtle bg-bg-surface p-5"><h2 className="text-h3">{row.name}</h2><p className="text-sm">{row.display_address}</p><p className="text-sm">{row.business_phone}</p><p className="text-sm">{row.verification_status}</p>{row.owner_id&&<p className="break-all text-sm">{t("owner_id")}: {row.owner_id}</p>}</article>)}{allFacilities.data.length===25&&<Link href={`/${locale}/admin/dashboard/facilities?after=${allFacilities.data.at(-1).id}`} className="inline-flex min-h-11 items-center font-semibold text-brand-primary">{t("next")}</Link>}</section>}
    <FacilityReviewPanel facilities={facilities} previews={previews}/><FacilityPinReviewPanel pins={!pins?.error&&Array.isArray(pins?.data)?pins.data as FacilityPinReview[]:null}/>
  </>}
  {section==="bookings"&&<AccountBookingList rows={bookings} role="super_admin"/>}
  {section==="events"&&<EventManagementPanel locale={locale} events={!events?.error&&Array.isArray(events?.data)?events.data as ManagedEvent[]:null}/>}
  {section==="contacts"&&<ContactRequestsPanel inquiries={inquiries} locale={locale}/>}
  {["users","reports","audit"].includes(section)&&<section className="space-y-4 rounded-2xl border border-border-subtle bg-bg-surface p-5">
   {rowError||!Array.isArray(rows)?<p role="alert">{t("unavailable")}</p>:rows.length===0?<p>{t("empty")}</p>:<ul className="divide-y divide-border-subtle">{rows.map(row=><li key={row.id} className="space-y-2 break-words py-4">
    {section==="users"?<><h2 className="font-semibold">{row.display_name} <span className="text-sm text-text-secondary">@{row.username}</span></h2><p className="text-sm">{row.role_key} · {row.account_status} · {t(row.email_confirmed?"verified":"unverified")}</p>{row.role_key!=="super_admin"&&["active","suspended"].includes(row.account_status)&&<ManagementActionForm id={row.id} kind="account" state={row.account_status}/>}</>:
     section==="reports"?<><p>{row.reason}</p><p>{row.status}</p>{["Submitted","Under Review"].includes(row.status)&&<ManagementActionForm id={row.id} kind="report"/>}</>:
      <><h2 className="font-semibold">{row.action}</h2><p className="text-sm">{row.actor_role} · {row.target_entity_type} · {row.target_entity_id}</p><p>{row.reason}</p><time dateTime={row.created_at} className="text-sm text-text-secondary">{formatDateTime(row.created_at,locale)}</time></>}
   </li>)}</ul>}
   {Array.isArray(rows)&&rows.length===25&&<Link href={`/${locale}/admin/dashboard/${section}?after=${rows.at(-1).id}`} className="inline-flex min-h-11 items-center font-semibold text-brand-primary">{t("next")}</Link>}
  </section>}
  {section==="users"&&<ConnectedOwnerApplications locale={locale}/>}
  {section==="notifications"&&<AccountNotifications locale={locale}/>}
  {section==="settings"&&<PersonalAccountSettings name={session.displayName??""} avatarUrl={avatarUrl}/>}
 </div></DashboardLayout>;
}
