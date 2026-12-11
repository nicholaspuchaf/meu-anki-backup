<script lang="ts">
  import { locale, theme, toggleLocale, toggleTheme } from './preferences';
  import { t } from './i18n';
  import Icon from './Icon.svelte';
</script>

<div class="appearance-controls">
  <button
    class="icon-button language-button"
    type="button"
    onclick={toggleLocale}
    aria-label={$t($locale === 'pt-BR' ? 'settings.toEnglish' : 'settings.toPortuguese')}
    title={$t($locale === 'pt-BR' ? 'settings.toEnglish' : 'settings.toPortuguese')}
  >
    <svg class="language-flag" viewBox="0 0 30 20" aria-hidden="true">
      {#if $locale === 'pt-BR'}
        <path fill="#168447" d="M0 0h30v20H0z" />
        <path fill="#ffdf42" d="m15 2 12 8-12 8L3 10z" />
        <circle cx="15" cy="10" r="5" fill="#2352a1" />
        <path d="M10.5 8.5q5-1 9 3" stroke="#fff" stroke-width="1" fill="none" />
      {:else}
        <path fill="#fff" d="M0 0h30v20H0z" />
        <path
          d="M0 .77h30M0 3.85h30M0 6.92h30M0 10h30M0 13.08h30M0 16.15h30M0 19.23h30"
          stroke="#c44350"
          stroke-width="1.54"
        />
        <path fill="#304574" d="M0 0h13v10.77H0z" />
        {#each [1.5, 4, 6.5, 9] as y}{#each [2, 5, 8, 11] as x}<circle
              cx={x}
              cy={y}
              r=".5"
              fill="#fff"
            />{/each}{/each}
      {/if}
    </svg>
  </button>
  <button
    class="icon-button"
    type="button"
    onclick={toggleTheme}
    aria-label={$t($theme === 'light' ? 'settings.dark' : 'settings.light')}
    title={$t($theme === 'light' ? 'settings.dark' : 'settings.light')}
  >
    <Icon name={$theme === 'light' ? 'moon' : 'sun'} size={19} />
  </button>
</div>
