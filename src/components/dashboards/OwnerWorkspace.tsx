import Link from "next/link";
import {redirect} from "next/navigation";
import {getTranslations} from "next-intl/server";
import {getAccountSession} from "@/lib/auth/account-session";
import {getAvatarUrls} from "@/lib/auth/avatars";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {getOwnerFacilityData} from "@/lib/data/services/owner-facilities";
import {getAccountBookings} from "@/lib/data/services/account-bookings";
import {DashboardLayout} from "@/components/navigation/DashboardLayout";
import {SportsHero} from "@/components/ui/SportsHero";
import {SiteImage,IllustrativeBadge} from "@/components/ui/SiteImage";
import {GENERIC_TURF_IMAGES,pickGeneric} from "@/lib/assets/site-images";
import {OwnerFacilitiesPanel} from "./OwnerFacilitiesPanel";
import {PublishedSlotsPanel,type OwnedFacility} from "./PublishedSlotsPanel";
import {AccountBookingList} from "./AccountBookingList";
import {PersonalAccountSettings} from "./PersonalAccountSettings";
import {ConnectedDashboard} from "./ConnectedDashboard";
import {AccountNotifications} from "./AccountNotifications";
import {OwnerProfileForm} from "./OwnerProfileForm";
import {EventManagementPanel,type ManagedEvent} from "@/components/events/EventManagementPanel";
import type {AppLocale} from "@/lib/i18n/config";

export const ownerSections=["overview","facilities","add-facility","availability","bookings","history","events","notifications","profile","settings"] as const;
export type OwnerSection=typeof ownerSections[number];
export async function OwnerWorkspace({locale,section="overview",facilityId}:{locale:AppLocale;section?:OwnerSection;facilityId?:string}){
 const session=await getAccountSession();
 if(!session.isAuthenticated)redirect(`/${locale}/login?next=${encodeURIComponent(`/owner/dashboard${section==="overview"?"":`/${section}`}`)}`);
 if(session.role!=="owner")return <ConnectedDashboard locale={locale} role="owner" accessIssue="denied"/>;
 const t=await getTranslations("owner.workspace"),tc=await getTranslations("common"),client=await createSupabaseServerClient();
 const facilities=["overview","facilities","add-facility","events"].includes(section)&&client?await getOwnerFacilityData(client).catch(()=>null):null;
 const bookings=["overview","bookings","history"].includes(section)?await getAccountBookings(session):null;
 const slots=section==="availability"?await client?.rpc("list_own_published_slot_facilities"):null;
 const events=section==="events"?await client?.rpc("list_manageable_community_events"):null;
 const profile=section==="profile"?await client?.rpc("get_my_owner_profile"):null;
 const avatarUrl=section==="settings"&&session.username?(await getAvatarUrls([session.username])).get(session.username):null;
 return <DashboardLayout connected><div className="space-y-6">
  <SportsHero eyebrow="PlayFinder AI" title={t(section)} description={t("subtitle")}><Link href={`/${locale}/owner/dashboard/add-facility`} className="sports-action">{t("add-facility")}</Link></SportsHero>
  {section==="overview"&&<><div className="grid gap-4 sm:grid-cols-2">{[["facilities",facilities?.facilities.length],["bookings",bookings?.length]].map(([key,count])=><Link key={key} href={`/${locale}/owner/dashboard/${key}`} className="rounded-2xl border border-border-subtle bg-bg-surface p-5"><p className="text-sm">{t(String(key))}</p><p className="mt-3 text-3xl font-bold text-brand-primary">{count??"—"}</p></Link>)}</div><AccountBookingList rows={bookings} role="owner"/></>}
  {(section==="overview"||section==="facilities")&&<section className="grid gap-4 sm:grid-cols-2">{facilities===null?<p role="alert">{t("unavailable")}</p>:facilities.facilities.length===0?<p>{t("empty")}</p>:facilities.facilities.map(facility=><article key={facility.id} className="space-y-3 overflow-hidden rounded-2xl border border-border-subtle bg-bg-surface p-5"><div className="relative -mx-5 -mt-5 mb-1 h-36 overflow-hidden"><SiteImage src={pickGeneric(GENERIC_TURF_IMAGES,facility.id)} sizes="(min-width: 640px) 50vw, 100vw"/><IllustrativeBadge label={tc("illustrative_image")}/></div><h2 className="text-h3">{facility.name}</h2><p className="break-words text-sm">{facility.display_address}</p><p className="text-sm">{facility.sports.join(" · ")}</p><Link href={`/${locale}/owner/dashboard/facilities?facility=${facility.id}`} className="inline-flex min-h-11 items-center font-semibold text-brand-primary">{t("edit")}</Link>{facility.verification_status==="active"&&<Link href={`/${locale}/facilities/${facility.slug}`} className="ml-4 inline-flex min-h-11 items-center text-brand-primary">{t("details")}</Link>}</article>)}</section>}
  {(section==="facilities"||section==="add-facility")&&<OwnerFacilitiesPanel data={facilities} initialFacilityId={facilityId} onlyNew={section==="add-facility"}/>}
  {section==="availability"&&<PublishedSlotsPanel facilities={!slots?.error&&Array.isArray(slots?.data)?slots.data as OwnedFacility[]:null}/>}
  {(section==="bookings"||section==="history")&&<AccountBookingList rows={bookings?.filter(row=>section==="bookings"?["Pending","Confirmed"].includes(row.status):!["Pending","Confirmed"].includes(row.status))??null} role="owner"/>}
  {section==="events"&&<EventManagementPanel locale={locale} events={!events?.error&&Array.isArray(events?.data)?events.data as ManagedEvent[]:null} facilities={facilities?.facilities.filter(row=>row.verification_status==="active").map(row=>({value:row.id,label:row.name}))??[]}/>}
  {section==="notifications"&&<AccountNotifications locale={locale}/>}
  {section==="profile"&&<OwnerProfileForm profile={!profile?.error&&Array.isArray(profile?.data)&&profile.data.length===1?profile.data[0]:null}/>}
  {section==="settings"&&<PersonalAccountSettings name={session.displayName??""} avatarUrl={avatarUrl}/>}
 </div></DashboardLayout>;
}
