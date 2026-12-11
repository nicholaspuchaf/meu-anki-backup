import DOMPurify from 'dompurify';
import type { Locale, Theme } from './preferences';
import { catalog } from './templates';

export function htmlDocument(
  html: string,
  css = '',
  theme: Theme = 'light',
  locale: Locale = 'pt-BR'
): string {
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: catalog.html.allowedTags,
    ALLOWED_ATTR: catalog.html.allowedAttributes,
    ALLOW_DATA_ATTR: false
  });
  // Prevent user CSS from ending the style element. CSP independently blocks all scripts and network access.
  const safeCss = css.replace(/</g, '\\3c ');
  const dark = theme === 'dark';
  return `<!doctype html><html lang="${locale}" style="color-scheme:${theme}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{font-family:system-ui,sans-serif;color:${dark ? '#f4f7fb' : '#243a31'};background:${dark ? '#121d2b' : '#fff'};line-height:1.7;padding:clamp(12px,4vw,20px);margin:0;overflow-wrap:anywhere}pre{white-space:pre-wrap}table{max-width:100%;border-collapse:collapse}td,th{padding:8px;border:1px solid ${dark ? '#35445a' : '#ddd'}}${safeCss}</style></head><body>${clean}</body></html>`;
}
