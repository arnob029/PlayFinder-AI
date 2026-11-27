import {
  DEFAULT_LOCALE,
  I18N_NAMESPACES,
  isValidLocale,
  type AppLocale,
  type I18nNamespace,
} from "./config";

export type LocaleMessages = Record<I18nNamespace, Record<string, unknown>>;

export async function loadMessages(localeInput: string): Promise<LocaleMessages> {
  const locale: AppLocale = isValidLocale(localeInput)
    ? localeInput
    : DEFAULT_LOCALE;

  const entries = await Promise.all(
    I18N_NAMESPACES.map(async (ns) => {
      const mod = (await import(`../../../messages/${locale}/${ns}.json`)) as {
        default: Record<string, unknown>;
      };
      return [ns, mod.default] as const;
    }),
  );

  return Object.fromEntries(entries) as LocaleMessages;
}
