import en from '@/messages/en.json';
import id from '@/messages/id.json';

export type Locale = 'en' | 'id';
export type TranslationValues = Record<string, string | number>;

type Messages = Record<string, unknown>;

const dictionaries: Record<Locale, Messages> = { en, id };

export const LOCALE_STORAGE_KEY = 'organice-locale';

function resolveKey(dict: Messages, key: string): string | undefined {
  let current: unknown = dict;
  for (const part of key.split('.')) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export function translate(locale: Locale, key: string, values?: TranslationValues): string {
  const template = resolveKey(dictionaries[locale], key) ?? resolveKey(dictionaries.en, key) ?? key;
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, token: string) =>
    token in values ? String(values[token]) : match
  );
}
