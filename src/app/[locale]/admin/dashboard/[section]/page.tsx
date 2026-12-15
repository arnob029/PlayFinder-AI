import {hasLocale} from 'next-intl';
import {notFound} from 'next/navigation';
import {setRequestLocale} from 'next-intl/server';
import {routing} from '@/lib/i18n/routing';
import {adminSections,AdminWorkspace,type AdminSection} from '@/components/dashboards/AdminWorkspace';
export const metadata={robots:{index:false,follow:false}};
export default async function Page({params,searchParams}:{params:Promise<{locale:string;section:string}>;searchParams:Promise<{after?:string;facility?:string}>}){
 const {locale,section}=await params;
 if(!hasLocale(routing.locales,locale)||!adminSections.includes(section as AdminSection))notFound();
 setRequestLocale(locale);
 const query=await searchParams;
 return <AdminWorkspace locale={locale} section={section as AdminSection} after={query.after}/>;
}
