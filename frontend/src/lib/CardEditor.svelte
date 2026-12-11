<script lang="ts">
  import { createEmptyCard } from 'ts-fsrs';
  import { kinds, serializeSchedule, type Card, type Note } from './domain';
  import { t } from './i18n';
  import { editorLayout, chooseEditorLayout, type EditorLayout } from './preferences';
  import Icon from './Icon.svelte';
  import GroupInput from './GroupInput.svelte';
  import CardContent from './CardContent.svelte';
  let {
    draft = $bindable(),
    collections,
    tags,
    busy,
    editing,
    onSave,
    onCreateTag,
    onCreateCollection
  }: {
    draft: Note;
    collections: string[];
    tags: string[];
    busy: boolean;
    editing: boolean;
    onSave: (event: SubmitEvent) => void;
    onCreateTag: (tag: string) => Promise<boolean>;
    onCreateCollection: (name: string) => Promise<boolean>;
  } = $props();
  let previewBack = $state(false);
  let showFocusPreview = $state(false);
  const layouts: EditorLayout[] = ['studio', 'focus', 'notebook'];
  const layoutMessages = {
    studio: { title: 'editor.layoutStudio', hint: 'editor.layoutStudioHint' },
    focus: { title: 'editor.layoutFocus', hint: 'editor.layoutFocusHint' },
    notebook: { title: 'editor.layoutNotebook', hint: 'editor.layoutNotebookHint' }
  } as const;
  const previewSchedule = serializeSchedule(createEmptyCard());
  const previewCard = $derived<Card>({
    id: `${draft.id}:preview`,
    noteId: draft.id,
    variant:
      draft.kind === 'cloze' ? `c${draft.prompt.match(/\{\{c([1-9]\d*)::/)?.[1] ?? '1'}` : 'front',
    schedule: previewSchedule,
    suspended: false,
    retired: false,
    needsImprovement: false
  });
</script>

<section class="composer-designs" aria-label={$t('editor.designLabel')}>
  <div class="designs-heading">
    <div>
      <h2>{$t('editor.designLabel')}</h2>
      <p>{$t('editor.designHint')}</p>
    </div>
    <span class="design-count">01 — 03</span>
  </div>
  <fieldset class="layout-options">
    <legend class="sr-only">{$t('editor.designLabel')}</legend>
    {#each layouts as layout, index}<label
        class="layout-option"
        class:chosen={$editorLayout === layout}
        ><input
          class="layout-radio"
          type="radio"
          name="editor-layout"
          value={layout}
          checked={$editorLayout === layout}
          onchange={() => chooseEditorLayout(layout)}
        /><span class={`layout-miniature miniature-${layout}`} aria-hidden="true"
          ><i></i><i></i><i></i></span
        ><span class="layout-option-copy"
          ><span class="layout-option-title"
            ><small>0{index + 1}</small>{$t(layoutMessages[layout].title)}</span
          ><span>{$t(layoutMessages[layout].hint)}</span></span
        ><span class="layout-check" aria-hidden="true"
          >{#if $editorLayout === layout}<Icon name="check" size={14} />{/if}</span
        ></label
      >{/each}
  </fieldset>
</section>

<form class={`composer-form composer-${$editorLayout}`} onsubmit={onSave}>
  <section class="composer-writing" aria-label={$t('editor.content')}>
    <div class="composer-meta">
      <label class="composer-field composer-title"
        >{$t('editor.title')}<input
          required
          maxlength="200"
          placeholder={$t('editor.titlePlaceholder')}
          bind:value={draft.title}
        /></label
      ><label class="composer-field composer-type"
        >{$t('editor.type')}<select bind:value={draft.kind} disabled={editing}
          >{#each Object.entries(kinds) as [value, label]}<option {value}>{$t(label)}</option
            >{/each}</select
        ></label
      >
    </div>
    <div class="composer-sides">
      <section class="writing-side side-front">
        <div class="writing-side-heading">
          <span class="side-number">01</span>
          <div>
            <h2>{$t('editor.front')}</h2>
            <p>{$t('editor.frontHint')}</p>
          </div>
          <Icon name="cards" size={19} />
        </div>
        {#if draft.kind === 'cloze'}<p class="cloze-callout">{$t('editor.clozeHint')}</p>{/if}
        <label class="composer-field"
          >{draft.kind === 'cloze'
            ? $t('editor.clozeText')
            : draft.kind === 'error'
              ? $t('editor.errorText')
              : draft.kind === 'html'
                ? $t('editor.htmlFront')
                : $t('editor.question')}<textarea
            required
            rows={$editorLayout === 'notebook' ? 10 : 6}
            maxlength="100000"
            placeholder={draft.kind === 'cloze'
              ? $t('editor.clozePlaceholder')
              : $t('editor.questionPlaceholder')}
            class:code-input={draft.kind === 'html'}
            bind:value={draft.prompt}></textarea></label
        >
      </section>
      <section class="writing-side side-back">
        <div class="writing-side-heading">
          <span class="side-number">02</span>
          <div>
            <h2>{$t('editor.back')}</h2>
            <p>{$t('editor.backHint')}</p>
          </div>
          <Icon name="check" size={19} />
        </div>
        <label class="composer-field"
          >{draft.kind === 'error'
            ? $t('editor.correction')
            : draft.kind === 'html'
              ? $t('editor.htmlBack')
              : draft.kind === 'cloze'
                ? $t('editor.extra')
                : $t('editor.answer')}<textarea
            required={draft.kind !== 'cloze'}
            rows={$editorLayout === 'notebook' ? 10 : 6}
            maxlength="100000"
            placeholder={$t('editor.answerPlaceholder')}
            class:code-input={draft.kind === 'html'}
            bind:value={draft.answer}></textarea></label
        >
      </section>
    </div>
    {#if draft.kind === 'html'}<div class="composer-css">
        <label class="composer-field"
          >{$t('editor.css')}<textarea
            rows="4"
            maxlength="20000"
            class="code-input"
            placeholder={'h1 { color: #28634b; }'}
            bind:value={draft.css}></textarea></label
        >
        <p class="field-hint">{$t('editor.htmlHint')}</p>
      </div>{/if}
  </section>

  <section class="composer-organization" aria-label={$t('editor.organization')}>
    <div class="organization-heading">
      <Icon name="folder" size={17} />
      <h2>{$t('editor.organization')}</h2>
    </div>
    <GroupInput
      kind="collections"
      id={`${draft.id}-collections`}
      bind:selected={draft.collections}
      available={collections}
      onCreate={onCreateCollection}
      disabled={busy}
    />
    <GroupInput
      id={`${draft.id}-tags`}
      bind:selected={draft.tags}
      available={tags}
      onCreate={onCreateTag}
      disabled={busy}
    />
    <div class="composer-tip">
      <span>✦</span>
      <p>{$t('editor.tipTitle')}<small>{$t('editor.tipDescription')}</small></p>
    </div>
    <div class="composer-save">
      <span><Icon name="lock" size={13} />{$t('editor.readyHint')}</span><button
        class="primary"
        type="submit"
        disabled={busy}
        >{busy ? $t('editor.saving') : $t('editor.save')}<Icon name="arrow" size={17} /></button
      >
    </div>
  </section>

  {#if $editorLayout === 'focus'}<button
      class="text-button focus-preview-toggle"
      type="button"
      onclick={() => {
        showFocusPreview = !showFocusPreview;
      }}
      aria-expanded={showFocusPreview}
      ><Icon name="eye" size={17} />{$t(
        showFocusPreview ? 'editor.previewHide' : 'editor.previewToggle'
      )}</button
    >{/if}
  {#if $editorLayout !== 'focus' || showFocusPreview}<aside class="composer-preview">
      <div class="preview-heading">
        <span><Icon name="eye" size={16} />{$t('editor.preview')}</span><span
          class="preview-live-dot"
        ></span>
      </div>
      <p class="preview-description">{$t('editor.previewHint')}</p>
      <div class="preview-switch">
        <button
          type="button"
          aria-pressed={!previewBack}
          class:active={!previewBack}
          onclick={() => {
            previewBack = false;
          }}>{$t('editor.front')}</button
        ><button
          type="button"
          aria-pressed={previewBack}
          class:active={previewBack}
          onclick={() => {
            previewBack = true;
          }}>{$t('editor.back')}</button
        >
      </div>
      <div class="preview-paper">
        <span class="preview-card-kind">{$t(kinds[draft.kind])}</span>
        {#if draft.prompt.trim() && (!previewBack || draft.answer.trim() || draft.kind === 'cloze')}<CardContent
            note={draft}
            card={previewCard}
            revealed={previewBack}
          />{:else}<p class="preview-placeholder">
            {$t(previewBack ? 'editor.previewAnswerHint' : 'editor.previewEmptyHint')}
          </p>
          <div class="preview-placeholder-lines" aria-hidden="true"><i></i><i></i><i></i></div>{/if}
        <div class="preview-paper-footer">
          <Icon name="cards" size={15} /><span>meu anki.</span>
        </div>
      </div>
    </aside>{/if}
</form>
