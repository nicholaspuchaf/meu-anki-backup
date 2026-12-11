<script lang="ts">
  import { onMount } from 'svelte';
  import type { Library } from './domain';
  import { t, plural } from './i18n';

  let {
    library,
    busy,
    error,
    onCancel,
    onRestore
  }: {
    library: Library;
    busy: boolean;
    error: string;
    onCancel: () => void;
    onRestore: () => void;
  } = $props();
  let dialog: HTMLDialogElement;

  onMount(() => {
    dialog.showModal();
  });
</script>

<dialog
  class="restore-dialog"
  bind:this={dialog}
  aria-labelledby="restore-title"
  oncancel={(event) => {
    event.preventDefault();
    if (!busy) onCancel();
  }}
>
  <h2 id="restore-title">{$t('restore.title')}</h2>
  <p>
    {$t('restore.summary', {
      notes: $plural('restore.notes', library.notes.length),
      cards: $plural('restore.cards', library.cards.length),
      reviews: $plural('restore.reviews', library.reviews.length)
    })}
  </p>
  <p>
    {$t('restore.warning')}
  </p>
  {#if error}<p role="alert">{error}</p>{/if}
  <div class="dialog-actions">
    <button class="secondary" onclick={onCancel} disabled={busy}>{$t('common.cancel')}</button>
    <button class="primary" onclick={onRestore} disabled={busy}>{$t('restore.confirm')}</button>
  </div>
</dialog>

<style>
  dialog {
    border: 1px solid var(--line);
    color: inherit;
  }
  dialog::backdrop {
    background: var(--overlay);
  }
</style>
