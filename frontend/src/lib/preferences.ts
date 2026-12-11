import { get, writable } from 'svelte/store';

export type Locale = 'pt-BR' | 'en';
export type Theme = 'light' | 'dark';
export type EditorLayout = 'studio' | 'focus' | 'notebook';
const editorLayoutKey = 'meu-anki.editor-layout';
export const localeKey = 'meu-anki.locale';
export const themeKey = 'meu-anki.theme';

function read(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export const locale = writable<Locale>(read(localeKey) === 'en' ? 'en' : 'pt-BR');
export const theme = writable<Theme>(
  read(themeKey) === 'dark' ? 'dark' : read(themeKey) === 'light' ? 'light' : systemTheme()
);
const storedLayout = read(editorLayoutKey);
export const editorLayout = writable<EditorLayout>(
  storedLayout === 'focus' || storedLayout === 'notebook' ? storedLayout : 'studio'
);
export function chooseEditorLayout(layout: EditorLayout) {
  persist(editorLayoutKey, layout);
  editorLayout.set(layout);
}

function persist(key: string, value: string) {
  // Preferences still work for this session when browser storage is unavailable.
  try {
    localStorage.setItem(key, value);
  } catch {
    /* No persistent storage. */
  }
}

export function toggleLocale() {
  const next: Locale = get(locale) === 'pt-BR' ? 'en' : 'pt-BR';
  persist(localeKey, next);
  locale.set(next);
}

export function toggleTheme() {
  const next: Theme = get(theme) === 'light' ? 'dark' : 'light';
  persist(themeKey, next);
  theme.set(next);
}

export function initializePreferences() {
  const stopLocale = locale.subscribe((value) => {
    document.documentElement.lang = value;
  });
  const stopTheme = theme.subscribe((value) => {
    document.documentElement.dataset.theme = value;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', value === 'dark' ? '#080e18' : '#f8f9f6');
  });
  const media = matchMedia('(prefers-color-scheme: dark)');
  const followSystem = () => {
    if (!read(themeKey)) theme.set(systemTheme());
  };
  const followStorage = (event: StorageEvent) => {
    if (event.key === localeKey || event.key === null)
      locale.set(read(localeKey) === 'en' ? 'en' : 'pt-BR');
    if (event.key === themeKey || event.key === null)
      theme.set(
        read(themeKey) === 'dark' ? 'dark' : read(themeKey) === 'light' ? 'light' : systemTheme()
      );
  };
  media.addEventListener('change', followSystem);
  window.addEventListener('storage', followStorage);
  return () => {
    stopLocale();
    stopTheme();
    media.removeEventListener('change', followSystem);
    window.removeEventListener('storage', followStorage);
  };
}
