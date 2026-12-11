<script lang="ts">
  import { clozeText, type Card, type Note } from './domain';
  import { htmlDocument } from './render';
  import { t } from './i18n';
  import { locale, theme } from './preferences';
  let { note, card, revealed = false }: { note: Note; card: Card; revealed?: boolean } = $props();
</script>

{#if note.kind === 'html'}
  <iframe
    title={$t(revealed ? 'card.answer' : 'card.question')}
    sandbox=""
    referrerpolicy="no-referrer"
    srcdoc={htmlDocument(revealed ? note.answer : note.prompt, note.css, $theme, $locale)}
  ></iframe>
{:else if note.kind === 'cloze'}
  <div class="plain-content">{clozeText(note, card, revealed)}</div>
  {#if revealed && note.answer}<p class="explanation">{note.answer}</p>{/if}
{:else}
  <div class="plain-content">{revealed ? note.answer : note.prompt}</div>
{/if}

<style>
  iframe {
    width: 100%;
    min-height: 300px;
    border: 0;
    background: var(--surface);
    border-radius: 0;
  }
  .plain-content {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-size: var(--reading-size, 1.15rem);
    line-height: 1.85;
  }
  .explanation {
    white-space: pre-wrap;
    border-top: 1px solid var(--line);
    padding-top: 20px;
  }
</style>
