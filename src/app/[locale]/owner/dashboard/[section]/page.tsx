import {hasLocale} from 'next-intl';
import {notFound} from 'next/navigation';
import {setRequestLocale} from 'next-intl/server';
import {routing} from '@/lib/i18n/routing';
import {ownerSections,OwnerWorkspace,type OwnerSection} from '@/components/dashboards/OwnerWorkspace';
export const metadata={robots:{index:false,follow:false}};
export default async function Page({params,searchParams}:{params:Promise<{locale:string;section:string}>;searchParams:Promise<{after?:string;facility?:string}>}){
 const {locale,section}=await params;
 if(!hasLocale(routing.locales,locale)||!ownerSections.includes(section as OwnerSection))notFound();
 setRequestLocale(locale);
 const query=await searchParams;
 return <OwnerWorkspace locale={locale} section={section as OwnerSection} facilityId={query.facility}/>;
}
