<script lang="ts">
  import { canonicalTags, canonicalCollections, tagKey, type Mutation, type Note } from './domain';
  import { t, plural, number, type MessageKey } from './i18n';
  import Icon from './Icon.svelte';
  import {
    collectionContains,
    collectionTree,
    collectionParent,
    collectionLabel
  } from './collection-paths';
  import { saveJson } from './transfer';
  let {
    items,
    kind = 'tags',
    notes,
    busy,
    onChange,
    onStudy
  }: {
    items: string[];
    kind?: 'tags' | 'collections';
    notes: Note[];
    busy: boolean;
    onChange: (mutation: Mutation, notice: MessageKey) => Promise<boolean>;
    onStudy?: (path: string) => void;
  } = $props();
  const tags = $derived(items);
  const notices = {
    tags: {
      created: 'notice.tagCreated',
      renamed: 'notice.tagRenamed',
      deleted: 'notice.tagDeleted',
      imported: 'notice.tagsImported'
    },
    collections: {
      created: 'notice.collectionCreated',
      renamed: 'notice.collectionRenamed',
      deleted: 'notice.collectionDeleted',
      imported: 'notice.collectionsImported'
    }
  } as const;
  function addMutation(names: string[]): Mutation {
    return kind === 'tags'
      ? { kind: 'addTags', tags: names }
      : { kind: 'addCollections', collections: names };
  }
  let name = $state('');
  let parent = $state('');
  let newParent = $state('');
  let collapsed = $state<string[]>([]);
  let nameInput: HTMLInputElement;
  const tree = $derived(kind === 'collections' ? collectionTree(items) : []);
  const validParents = $derived(
    tree.filter((row) => !editing || !collectionContains(editing, row.path))
  );
  const rowByPath = $derived(new Map(tree.map((row) => [row.path, row])));
  let query = $state('');
  let filter = $state<'all' | 'used' | 'unused'>('all');
  let editing = $state('');
  let newName = $state('');
  let deleting = $state('');
  let invalidFile = $state(false);
  let fileInput: HTMLInputElement;
  let dialog = $state<HTMLDialogElement>();
  const usage = $derived(
    new Map(
      tags.map((tag) => [
        tag,
        notes.filter((note) =>
          (kind === 'tags' ? note.tags : note.collections).some((value) =>
            kind === 'tags' ? tagKey(value) === tagKey(tag) : collectionContains(tag, value)
          )
        ).length
      ])
    )
  );
  const filtered = $derived(
    (kind === 'collections'
      ? tree.map((row) => row.path)
      : [...tags].sort((a, b) => a.localeCompare(b))
    ).filter(
      (tag) =>
        tagKey(tag).includes(tagKey(query)) &&
        (kind === 'tags' ||
          query.trim() ||
          filter !== 'all' ||
          !rowByPath.get(tag)?.ancestors.some((path) => collapsed.includes(path))) &&
        (filter === 'all' || (filter === 'used' ? usage.get(tag)! > 0 : usage.get(tag) === 0))
    )
  );
  $effect(() => {
    if (deleting && dialog && !dialog.open) dialog.showModal();
    if (!deleting && dialog?.open) dialog.close();
  });

  async function create(event: SubmitEvent) {
    event.preventDefault();
    if (
      name.trim() &&
      (await onChange(
        addMutation([kind === 'collections' && parent ? `${parent}/${name.trim()}` : name.trim()]),
        notices[kind].created
      ))
    )
      name = '';
  }
  async function rename(event: SubmitEvent) {
    event.preventDefault();
    if (
      newName.trim() &&
      (await onChange(
        {
          kind: kind === 'tags' ? 'renameTag' : 'renameCollection',
          from: editing,
          to:
            kind === 'collections' && newParent ? `${newParent}/${newName.trim()}` : newName.trim()
        },
        notices[kind].renamed
      ))
    )
      editing = '';
  }
  async function remove() {
    if (
      await onChange(
        kind === 'tags'
          ? { kind: 'deleteTag', tag: deleting }
          : { kind: 'deleteCollection', collection: deleting },
        notices[kind].deleted
      )
    )
      deleting = '';
  }
  let exporting = $state(false);
  let exportError = $state(false);
  async function exportTags() {
    if (exporting) return;
    exporting = true;
    exportError = false;
    try {
      await saveJson(
        {
          format: `meu-anki-${kind}`,
          version: 1,
          exportedAt: new Date().toISOString(),
          [kind]: tags
        },
        `meu-anki-${kind}-${new Date().toISOString().slice(0, 10)}.json`
      );
    } catch {
      exportError = true;
    } finally {
      exporting = false;
    }
  }
  async function importTags(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    invalidFile = false;
    try {
      if (file.size > (kind === 'collections' ? 20 : 1) * 1024 * 1024) throw new Error('Too large');
      const data = JSON.parse(await file.text());
      if (
        data.format !== `meu-anki-${kind}` ||
        data.version !== 1 ||
        !Array.isArray(data[kind]) ||
        data[kind].length > 10000 ||
        data[kind].some((tag: unknown) => typeof tag !== 'string')
      )
        throw new Error('Invalid format');
      await onChange(
        addMutation(kind === 'tags' ? canonicalTags(data[kind]) : canonicalCollections(data[kind])),
        notices[kind].imported
      );
    } catch {
      invalidFile = true;
    }
  }
</script>

<section class="tags-page">
  <div class="page-heading">
    <div>
      <p class="eyebrow">{$t(`${kind}.eyebrow`)}</p>
      <h1>{$t(`${kind}.title`)}<span class="heading-dot">.</span></h1>
      <p>{$t(`${kind}.description`)}</p>
    </div>
    <div class="tags-transfer">
      <button class="secondary" onclick={exportTags} disabled={!tags.length || busy || exporting}
        ><Icon name="download" size={17} />{$t(`${kind}.export`)}</button
      ><button class="secondary" onclick={() => fileInput.click()} disabled={busy}
        ><Icon name="upload" size={17} />{$t(`${kind}.import`)}</button
      >
    </div>
  </div>
  {#if exportError}<div role="alert" class="alert error">{$t('error.exportFailed')}</div>{/if}
  {#if invalidFile}<div role="alert" class="alert error">
      {$t(kind === 'tags' ? 'error.invalidTags' : 'error.invalidCollections')}
    </div>{/if}
  <form class="new-tag-panel" onsubmit={create}>
    <span class="new-tag-icon"><Icon name={kind === 'tags' ? 'tag' : 'folder'} size={26} /></span>
    <div>
      <label class="composer-label" for="new-tag">{$t(`${kind}.new`)}</label>
      {#if kind === 'collections'}<label class="collection-parent-field"
          >{$t('collections.parent')}<select
            aria-label={$t('collections.parent')}
            bind:value={parent}
            ><option value="">{$t('collections.root')}</option>{#each tree as row}<option
                value={row.path}>{row.path.replaceAll('/', ' › ')}</option
              >{/each}</select
          ></label
        >{/if}
      <div class="new-tag-fields">
        <input
          id="new-tag"
          bind:this={nameInput}
          aria-label={$t(`${kind}.name`)}
          required
          maxlength={kind === 'tags' ? 80 : 100}
          placeholder={$t(`${kind}.namePlaceholder`)}
          bind:value={name}
        /><button type="submit" class="primary" disabled={busy || !name.trim()}
          ><Icon name="plus" size={18} />{$t(`${kind}.create`)}</button
        >
      </div>
    </div>
    {#if kind === 'collections'}<p class="collection-path-hint">
        {$t('collections.pathHint')}
      </p>{/if}
  </form>
  <div class="tags-toolbar">
    <label class="search-field"
      ><Icon name="search" size={18} /><input
        aria-label={$t(`${kind}.search`)}
        placeholder={$t(`${kind}.searchPlaceholder`)}
        bind:value={query}
      /></label
    >
    <div class="tag-filters">
      {#each ['all', 'used', 'unused'] as option}<button
          class:selected={filter === option}
          onclick={() => {
            filter = option as typeof filter;
          }}
          aria-pressed={filter === option}
          >{$t(
            option === 'all' ? `${kind}.all` : option === 'used' ? `${kind}.used` : `${kind}.unused`
          )}</button
        >{/each}
    </div>
    <span class="tags-total">{$number(filtered.length)}</span>
  </div>
  <div class="managed-tags" class:collection-hierarchy={kind === 'collections'}>
    {#each filtered as tag}<article
        class="managed-tag"
        class:collection-item={kind === 'collections'}
        data-path={kind === 'collections' ? tag : undefined}
        style={`--folder-depth:${Math.min(rowByPath.get(tag)?.depth ?? 0, 5)}`}
      >
        {#if kind === 'collections'}{#if rowByPath.get(tag)?.hasChildren}<button
              class="folder-toggle"
              aria-label={$t(
                collapsed.includes(tag) ? 'collections.expand' : 'collections.collapse',
                { tag }
              )}
              aria-expanded={!collapsed.includes(tag)}
              onclick={() => {
                collapsed = collapsed.includes(tag)
                  ? collapsed.filter((path) => path !== tag)
                  : [...collapsed, tag];
              }}
              ><Icon
                name={collapsed.includes(tag) ? 'chevronRight' : 'chevronDown'}
                size={14}
              /></button
            >{:else}<span class="folder-toggle-spacer"></span>{/if}{/if}
        <span class="tag-symbol"
          >{#if kind === 'tags'}#{:else}<Icon name="folder" size={17} />{/if}</span
        >
        <div class="managed-tag-content">
          {#if editing === tag}<form class="rename-tag-form" onsubmit={rename}>
              <input
                required
                maxlength={kind === 'tags' ? 80 : 100}
                aria-label={$t(`${kind}.renameLabel`, { tag })}
                bind:value={newName}
              />
              {#if kind === 'collections'}<label class="collection-parent-field"
                  >{$t('collections.newParent')}<select
                    aria-label={$t('collections.newParent')}
                    bind:value={newParent}
                    ><option value="">{$t('collections.root')}</option
                    >{#each validParents as row}<option value={row.path}
                        >{row.path.replaceAll('/', ' › ')}</option
                      >{/each}</select
                  ></label
                >{/if}
              <div>
                <button class="primary" type="submit" disabled={busy}>{$t(`${kind}.save`)}</button
                ><button
                  class="text-button"
                  type="button"
                  onclick={() => {
                    editing = '';
                  }}
                  disabled={busy}>{$t('common.cancel')}</button
                >
              </div>
              <p class="field-hint">{$t(`${kind}.renameHint`)}</p>
            </form>{:else}<h2>{kind === 'collections' ? collectionLabel(tag) : tag}</h2>
            {#if kind === 'collections' && collectionParent(tag)}<p class="collection-breadcrumb">
                {collectionParent(tag).replaceAll('/', ' › ')}
              </p>{/if}
            <p>{$plural(`${kind}.usage`, usage.get(tag) ?? 0)}</p>{/if}
        </div>
        {#if editing !== tag}<div class="tag-row-actions">
            {#if kind === 'collections'}<button
                class="icon-button"
                title={$t('collections.study', { tag })}
                aria-label={$t('collections.study', { tag })}
                onclick={() => onStudy?.(tag)}
                disabled={busy || !usage.get(tag)}><Icon name="study" size={17} /></button
              ><button
                class="icon-button"
                title={$t('collections.addChild', { tag })}
                aria-label={$t('collections.addChild', { tag })}
                onclick={() => {
                  parent = tag;
                  nameInput?.focus();
                  nameInput?.scrollIntoView({ block: 'center' });
                }}
                disabled={busy}><Icon name="plus" size={17} /></button
              >{/if}
            <button
              class="icon-button"
              aria-label={`${$t(`${kind}.rename`)}: ${tag}`}
              title={$t(`${kind}.rename`)}
              onclick={() => {
                editing = tag;
                newName = kind === 'collections' ? collectionLabel(tag) : tag;
                newParent = kind === 'collections' ? collectionParent(tag) : '';
              }}
              disabled={busy}><Icon name="edit" size={17} /></button
            ><button
              class="icon-button"
              aria-label={$t(`${kind}.delete`, { tag })}
              title={$t(`${kind}.delete`, { tag })}
              onclick={() => {
                deleting = tag;
              }}
              disabled={busy}><Icon name="trash" size={17} /></button
            >
          </div>{/if}
      </article>{/each}
  </div>
  {#if !filtered.length}<div class="empty-state tags-empty">
      <span class="empty-icon"><Icon name={kind === 'tags' ? 'tag' : 'folder'} size={30} /></span>
      <h2>{tags.length ? $t(`${kind}.noResults`) : $t(`${kind}.empty`)}</h2>
      <p>{$t(`${kind}.emptyHint`)}</p>
    </div>{/if}
  <p class="tags-import-hint">{$t(`${kind}.importHint`)}</p>
  <input
    type="file"
    class="sr-only"
    aria-label={$t(`${kind}.selectFile`)}
    bind:this={fileInput}
    accept="application/json,.json"
    onchange={importTags}
  />
</section>
<dialog
  class="restore-dialog"
  bind:this={dialog}
  aria-labelledby="delete-tag-title"
  oncancel={(event) => {
    event.preventDefault();
    if (!busy) deleting = '';
  }}
>
  <h2 id="delete-tag-title">{$t(`${kind}.deleteTitle`)}</h2>
  <p>{$t(`${kind}.deleteHint`, { tag: deleting })}</p>
  <div class="dialog-actions">
    <button
      class="secondary"
      onclick={() => {
        deleting = '';
      }}
      disabled={busy}>{$t('common.cancel')}</button
    ><button class="primary danger-button" onclick={remove} disabled={busy}
      >{$t(`${kind}.deleteConfirm`)}</button
    >
  </div>
</dialog>
