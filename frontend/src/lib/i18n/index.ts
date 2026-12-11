import { derived } from 'svelte/store';
import { locale, type Locale } from '../preferences';
import ptBR from './locales/pt-BR.json';
import en from './locales/en.json';

export type MessageKey = keyof typeof ptBR;
export type ErrorCode = Extract<MessageKey, `error.${string}`>;
type PluralKey = {
  [K in MessageKey]: K extends `${infer Prefix}.one` ? Prefix : never;
}[MessageKey];
type Values = Record<string, string | number>;
const catalogs: Record<Locale, Record<MessageKey, string>> = { 'pt-BR': ptBR, en };

export function translate(language: Locale, key: MessageKey, values: Values = {}): string {
  const template = catalogs[language][key];
  // Named placeholders use single braces; cloze syntax {{c1::answer}} stays literal.
  return template.replace(/(?<!\{)\{(\w+)\}(?!\})/g, (placeholder, name: string) => {
    const value = values[name];
    return value === undefined
      ? placeholder
      : typeof value === 'number'
        ? new Intl.NumberFormat(language).format(value)
        : value;
  });
}

export function translatePlural(
  language: Locale,
  key: PluralKey,
  count: number,
  values: Values = {}
): string {
  const form = new Intl.PluralRules(language).select(count) === 'one' ? 'one' : 'other';
  return translate(language, `${key}.${form}` as MessageKey, { ...values, count });
}

export const t = derived(
  locale,
  (language) => (key: MessageKey, values?: Values) => translate(language, key, values)
);
export const plural = derived(
  locale,
  (language) => (key: PluralKey, count: number, values?: Values) =>
    translatePlural(language, key, count, values)
);
export const number = derived(
  locale,
  (language) => (value: number) => new Intl.NumberFormat(language).format(value)
);
