<script lang="ts">
  import { onMount, tick } from 'svelte';
  import Icon from '$lib/Icon.svelte';
  import AppearanceControls from '$lib/AppearanceControls.svelte';
  import { t, plural, number, type MessageKey, type ErrorCode } from '$lib/i18n';
  import { locale } from '$lib/preferences';
  import { AppError, errorCode } from '$lib/errors';
  import CardContent from '$lib/CardContent.svelte';
  import CardEditor from '$lib/CardEditor.svelte';
  import GroupManager from '$lib/GroupManager.svelte';
  import CollectionTree from '$lib/CollectionTree.svelte';
  import {
    collectionContains,
    collectionTree,
    normalizeCollectionPath
  } from '$lib/collection-paths';
  import RestoreDialog from '$lib/RestoreDialog.svelte';
  import { saveJson } from '$lib/transfer';
  import { prepareFlashcardImport } from '$lib/flashcard-import';
  import { createRepository, type Repository } from '$lib/repository';
  import {
    emptyLibrary,
    tagKey,
    kinds,
    grades,
    dueCards,
    reviewCardsForCollection,
    prepareNote,
    prepareReview,
    previewReview,
    validateLibrary,
    type Note,
    type Card,
    type Library,
    type Grade,
    type Mutation
  } from '$lib/domain';

  let repository: Repository;
  let library = $state(emptyLibrary());
  let ready = $state(false);
  let busy = $state(false);
  let error = $state<ErrorCode | ''>('');
  let notice = $state<MessageKey | ''>('');
  let storageLabel = $state<MessageKey | ''>('');
  let view = $state<'library' | 'editor' | 'review' | 'tags' | 'collections'>('library');
  let query = $state('');
  let selectedCollection = $state('');
  let includeDescendants = $state(true);
  let selectedTag = $state('');
  let clock = $state(new Date());
  let draft = $state<Note | null>(null);
  let editing = $state(false);
  let queue = $state<string[]>([]);
  let reviewed = $state(0);
  let retiredInSession = $state(0);
  let statusFilter = $state<'active' | 'retired' | 'improvement'>('active');
  let revealed = $state(false);
  let answerTime = $state(new Date());
  let pendingBackup = $state<Library | null>(null);
  let importInput: HTMLInputElement;
  let cardsInput: HTMLInputElement;
  let readingFocus = $state(false);
  let readingSize = $state(19);
  let readingStart = $state<HTMLDivElement>();
  const sessionTotal = $derived(reviewed + retiredInSession + queue.length);
  const sessionDone = $derived(reviewed + retiredInSession);
  const visibleStatusCards = $derived(
    library.cards.filter(
      (card) =>
        !card.suspended &&
        (statusFilter === 'retired'
          ? card.retired
          : statusFilter === 'improvement'
            ? card.needsImprovement
            : !card.retired)
    )
  );

  const collections = $derived([...library.collections].sort((a, b) => a.localeCompare(b)));
  const collectionRows = $derived(collectionTree(collections));
  const hasSelectedChildren = $derived(
    !!selectedCollection &&
      collections.some(
        (path) => path !== selectedCollection && collectionContains(selectedCollection, path)
      )
  );
  const tags = $derived([...library.tags].sort((a, b) => a.localeCompare(b)));
  const visibleStatusNoteIds = $derived(new Set(visibleStatusCards.map((card) => card.noteId)));
  const visibleStatusCardIds = $derived(new Set(visibleStatusCards.map((card) => card.id)));
  const notesById = $derived(new Map(library.notes.map((note) => [note.id, note])));
  const due = $derived(dueCards(library, clock));
  const filtered = $derived(
    library.notes
      .filter(
        (note) =>
          visibleStatusNoteIds.has(note.id) &&
          (!selectedCollection ||
            note.collections.some((path) =>
              includeDescendants
                ? collectionContains(selectedCollection, path)
                : tagKey(path) === tagKey(selectedCollection)
            )) &&
          (!selectedTag || note.tags.includes(selectedTag)) &&
          `${note.title} ${note.prompt} ${note.answer} ${note.tags.join(' ')} ${note.collections.join(' ')}`
            .toLocaleLowerCase($locale)
            .includes(query.toLocaleLowerCase($locale))
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  );
  const filteredNoteIds = $derived(new Set(filtered.map((note) => note.id)));
  const sessionDue = $derived(
    due.filter((card) => visibleStatusCardIds.has(card.id) && filteredNoteIds.has(card.noteId))
  );
  const currentCard = $derived(library.cards.find((card) => card.id === queue[0]));
  const currentNote = $derived(library.notes.find((note) => note.id === currentCard?.noteId));
  const preview = $derived(currentCard && revealed ? previewReview(currentCard, answerTime) : null);
  const activeCards = $derived(library.cards.filter((card) => !card.suspended && !card.retired));
  const todayCount = $derived(
    library.reviews.filter(
      (review) => new Date(review.reviewedAt).toDateString() === clock.toDateString()
    ).length
  );

  onMount(() => {
    let disposed = false;
    void (async () => {
      try {
        repository = await createRepository();
        if (disposed) {
          repository.close();
          return;
        }
        library = await repository.load();
        storageLabel = repository.label;
        ready = true;
      } catch (cause) {
        error = message(cause);
      }
    })();
    const timer = setInterval(() => {
      clock = new Date();
    }, 30_000);
    return () => {
      disposed = true;
      clearInterval(timer);
      repository?.close();
    };
  });

  function message(cause: unknown) {
    return errorCode(cause);
  }

  async function commit(mutation: Mutation): Promise<boolean> {
    if (!ready || busy) return false;
    busy = true;
    error = '';
    notice = '';
    try {
      library = await repository.commit($state.snapshot(library), $state.snapshot(mutation));
      clock = new Date();
      return true;
    } catch (cause) {
      error = message(cause);
      return false;
    } finally {
      busy = false;
    }
  }

  async function reload() {
    if (!repository || busy) return;
    busy = true;
    try {
      library = await repository.load();
      error = '';
      clock = new Date();
    } catch (cause) {
      error = message(cause);
    } finally {
      busy = false;
    }
  }

  function edit(note?: Note) {
    const now = new Date().toISOString();
    draft = note
      ? $state.snapshot(note)
      : {
          id: crypto.randomUUID(),
          kind: 'basic',
          title: '',
          prompt: '',
          answer: '',
          css: '',
          tags: [],
          collection: selectedCollection || $t('editor.defaultCollection'),
          collections: [selectedCollection || $t('editor.defaultCollection')],
          createdAt: now,
          updatedAt: now
        };
    editing = !!note;
    error = '';
    notice = '';
    view = 'editor';
  }

  async function saveNote(event: SubmitEvent) {
    event.preventDefault();
    if (!draft) return;
    try {
      const note = {
        ...draft,
        updatedAt: new Date().toISOString(),
        tags: [...draft.tags]
      };
      if (await commit(prepareNote(note, library))) {
        draft = null;
        view = 'library';
        notice = 'notice.saved';
      }
    } catch (cause) {
      error = message(cause);
    }
  }

  async function changeGroups(mutation: Mutation, success: MessageKey): Promise<boolean> {
    if (!(await commit(mutation))) return false;
    if (mutation.kind === 'renameTag' && tagKey(selectedTag) === tagKey(mutation.from))
      selectedTag = library.tags.find((name) => tagKey(name) === tagKey(mutation.to)) ?? '';
    if (
      mutation.kind === 'renameCollection' &&
      selectedCollection &&
      collectionContains(mutation.from, selectedCollection)
    ) {
      const base = library.collections.find(
        (name) => tagKey(name) === tagKey(normalizeCollectionPath(mutation.to))
      );
      const destination = base ? base + selectedCollection.slice(mutation.from.length) : '';
      selectedCollection =
        library.collections.find((name) => tagKey(name) === tagKey(destination)) ?? '';
    }
    if (
      mutation.kind === 'deleteCollection' &&
      selectedCollection &&
      collectionContains(mutation.collection, selectedCollection)
    )
      selectedCollection = '';
    if (mutation.kind === 'deleteTag' && selectedTag === mutation.tag) selectedTag = '';
    notice = success;
    return true;
  }

  function createTag(tag: string): Promise<boolean> {
    return changeGroups({ kind: 'addTags', tags: [tag] }, 'notice.tagCreated');
  }

  function createCollection(name: string): Promise<boolean> {
    return changeGroups(
      { kind: 'addCollections', collections: [name] },
      'notice.collectionCreated'
    );
  }

  function startReview() {
    const allowedNotes = new Set(filtered.map((note) => note.id));
    const allowedCards = new Set(visibleStatusCards.map((card) => card.id));
    queue = dueCards(library)
      .filter((card) => allowedNotes.has(card.noteId) && allowedCards.has(card.id))
      .map((card) => card.id);
    reviewed = 0;
    retiredInSession = 0;
    revealed = false;
    error = '';
    notice = '';
    view = 'review';
  }

  function startCollectionReview(path: string) {
    selectedCollection = path;
    includeDescendants = true;
    query = '';
    selectedTag = '';
    queue = reviewCardsForCollection(library, path).map((card) => card.id);
    reviewed = 0;
    retiredInSession = 0;
    revealed = false;
    error = '';
    notice = '';
    view = 'review';
  }

  function reveal() {
    revealed = true;
    answerTime = new Date();
  }

  async function rate(grade: Grade) {
    if (!currentCard || !revealed || busy) return;
    try {
      if (await commit(prepareReview(currentCard, grade, new Date()))) {
        queue = queue.slice(1);
        reviewed += 1;
        revealed = false;
        await tick();
        readingStart?.scrollIntoView({ block: 'start', behavior: 'auto' });
      }
    } catch (cause) {
      error = message(cause);
    }
  }

  async function updateCardStatus(
    cardId: string,
    status: { retired?: boolean; needsImprovement?: boolean }
  ) {
    if (await commit({ kind: 'setCardStatus', cardId, ...status })) {
      notice =
        status.retired === true
          ? 'notice.cardRetired'
          : status.retired === false
            ? 'notice.cardReactivated'
            : status.needsImprovement
              ? 'notice.cardFlagged'
              : 'notice.cardUnflagged';
      if (status.retired && queue.includes(cardId)) {
        queue = queue.filter((id) => id !== cardId);
        retiredInSession += 1;
        revealed = false;
        await tick();
        readingStart?.scrollIntoView({ block: 'start', behavior: 'auto' });
      }
    }
  }

  function interval(date: Date) {
    const minutes = Math.max(1, Math.round((date.getTime() - answerTime.getTime()) / 60_000));
    if (minutes < 60) return `${$number(minutes)} min`;
    if (minutes < 1440) return `${$number(Math.round(minutes / 60))} h`;
    return `${$number(Math.round(minutes / 1440))} d`;
  }

  function cardCount(note: Note) {
    return activeCards.filter((card) => card.noteId === note.id).length;
  }
  function noteDue(note: Note) {
    return due.filter((card) => card.noteId === note.id).length;
  }

  async function downloadBackup() {
    if (busy) return;
    busy = true;
    error = '';
    notice = '';
    try {
      const result = await saveJson(
        {
          format: 'meu-anki-backup',
          version: 1,
          exportedAt: new Date().toISOString(),
          library: $state.snapshot(library)
        },
        `meu-anki-${new Date().toISOString().slice(0, 10)}.json`
      );
      if (result === 'saved') notice = 'notice.exported';
      if (result === 'downloaded') notice = 'notice.downloadStarted';
    } catch {
      error = 'error.exportFailed';
    } finally {
      busy = false;
    }
  }

  async function readCards(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024) throw new AppError('error.backupTooLarge');
      const mutation = prepareFlashcardImport(
        JSON.parse(await file.text()),
        $state.snapshot(library)
      );
      if (await commit(mutation)) notice = 'notice.cardsImported';
    } catch {
      error = 'error.invalidFlashcards';
    }
  }

  async function readBackup(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024) throw new AppError('error.backupTooLarge');
      const data = JSON.parse(await file.text());
      if (data.format !== 'meu-anki-backup' || data.version !== 1)
        throw new AppError('error.invalidBackup');
      pendingBackup = validateLibrary(data.library);
      error = '';
    } catch (cause) {
      error = cause instanceof AppError ? cause.code : 'error.invalidBackup';
    }
  }

  async function restoreBackup() {
    if (!pendingBackup) return;
    if (await commit({ kind: 'replace', library: pendingBackup })) {
      pendingBackup = null;
      selectedCollection = '';
      selectedTag = '';
      query = '';
      view = 'library';
      notice = 'notice.restored';
    }
  }

  function keyboard(event: KeyboardEvent) {
    if (view !== 'review' || !currentCard || busy || pendingBackup) return;
    const target = event.target as HTMLElement;
    if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)) return;
    if (event.code === 'Space' && !revealed) {
      event.preventDefault();
      reveal();
    }
    const grade = grades.find((item) => item.key === event.key);
    if (grade && revealed) {
      event.preventDefault();
      void rate(grade.value);
    }
  }
</script>

<svelte:head>
  <title>{$t('app.title')}</title>
  <meta name="description" content={$t('app.description')} />
</svelte:head>
<svelte:window onkeydown={keyboard} />

<div
  class="app-shell"
  class:reviewing={view === 'review'}
  class:reading-focus={view === 'review' && readingFocus}
>
  <aside class="sidebar" aria-label={$t('nav.main')}>
    <a class="brand" href="/" aria-label={$t('nav.home')}
      ><span class="brand-mark"><Icon name="cards" size={23} /></span>meu anki<span
        class="brand-dot">.</span
      ></a
    >
    <div class="workspace-name">
      <span class="avatar">N</span>
      <div>{$t('nav.workspace')}<span>{$t('nav.tagline')}</span></div>
    </div>
    <p class="nav-label">{$t('nav.studySpace')}</p>
    <nav class="main-navigation" aria-label={$t('nav.sections')}>
      <button
        class:active={view === 'library' || view === 'editor'}
        aria-current={view === 'library' || view === 'editor' ? 'page' : undefined}
        onclick={() => {
          view = 'library';
        }}
        ><Icon name="grid" />{$t('nav.library')}<span class="nav-count"
          >{$number(library.notes.length)}</span
        ></button
      >
      <button
        class:active={view === 'review'}
        aria-current={view === 'review' ? 'page' : undefined}
        onclick={() => {
          statusFilter = 'active';
          startReview();
        }}
        disabled={!ready || busy}
        ><Icon name="study" />{$t('nav.review')}<span class="nav-count">{$number(due.length)}</span
        ></button
      >
      <button
        class:active={view === 'tags'}
        aria-current={view === 'tags' ? 'page' : undefined}
        onclick={() => {
          view = 'tags';
        }}
        disabled={!ready || busy}
        ><Icon name="tag" />{$t('nav.manageTags')}<span class="nav-count"
          >{$number(tags.length)}</span
        ></button
      >
      <button
        class:active={view === 'collections'}
        aria-current={view === 'collections' ? 'page' : undefined}
        onclick={() => {
          view = 'collections';
        }}
        disabled={!ready || busy}
        ><Icon name="folder" />{$t('nav.manageCollections')}<span class="nav-count"
          >{$number(collections.length)}</span
        ></button
      >
    </nav>
    <div class="section-label">
      <p class="nav-label">{$t('nav.collections')}</p>
      <button
        type="button"
        class="sidebar-manage"
        aria-label={$t('collections.manage')}
        title={$t('collections.manage')}
        onclick={() => {
          view = 'collections';
        }}
        disabled={!ready || busy}><Icon name="edit" size={15} /></button
      >
    </div>
    <nav class="collection-nav">
      <button
        class:chosen={!selectedCollection}
        onclick={() => {
          selectedCollection = '';
          view = 'library';
        }}><span class="collection-dot all"></span>{$t('nav.allCards')}</button
      >
      <CollectionTree
        items={collections}
        selected={selectedCollection}
        disabled={!ready || busy}
        onSelect={(path) => {
          selectedCollection = path;
          includeDescendants = true;
          view = 'library';
        }}
      />
      {#if !collections.length}<p class="sidebar-hint">{$t('nav.collectionHint')}</p>{/if}
    </nav>
    {#if tags.length}
      <p class="nav-label">{$t('nav.tags')}</p>
      <div class="sidebar-tags">
        {#each tags as tag}<button
            class:selected={selectedTag === tag}
            onclick={() => {
              selectedTag = selectedTag === tag ? '' : tag;
              view = 'library';
            }}>#{tag}</button
          >{/each}
      </div>
    {/if}
    <div class="sidebar-bottom">
      <span class="status-dot"></span>
      <div>
        {$t(storageLabel || 'loading.status')}<small>{$t('nav.storageHint')}</small>
      </div>
    </div>
  </aside>

  <main>
    {#if view !== 'review'}<header class="topbar">
        <span>{$t('header.tagline')}</span>
        <div class="topbar-actions">
          <AppearanceControls />
          <div class="local-badge"><span class="status-dot"></span>{$t('header.personal')}</div>
        </div>
      </header>{/if}
    <div class="page-content" class:reading-page={view === 'review'}>
      {#if error}<div class="alert error" role="alert">
          <span>{$t(error)}</span>{#if ready}<button onclick={reload} disabled={busy}
              >{$t('common.reload')}</button
            >{/if}
        </div>{/if}
      {#if notice}<div class="alert success" role="status">{$t(notice)}</div>{/if}
      {#if !ready}
        <section class="empty-state">
          <Icon name="cards" size={40} />
          <h1>{$t('loading.title')}</h1>
          <p>{$t('loading.description')}</p>
          {#if error}<button class="primary" onclick={() => location.reload()}
              >{$t('common.retry')}</button
            >{/if}
        </section>
      {:else if view === 'library'}
        <div class="page-heading">
          <div>
            <p class="eyebrow">{$t('library.eyebrow')}</p>
            <h1>{$t('library.title')}<span class="heading-dot">.</span></h1>
            <p>{$t('library.description')}</p>
          </div>
          <div class="library-heading-actions">
            {#if library.notes.length}<button
                class="secondary"
                onclick={startReview}
                disabled={busy || !sessionDue.length}
                ><Icon name="study" size={17} />{$t('banner.start')}</button
              >{/if}<button class="primary" onclick={() => edit()}
              ><Icon name="plus" />{$t('library.create')}</button
            >
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat">
            <span class="stat-icon"><Icon name="cards" /></span>
            <div>
              <span>{$t('stats.total')}</span><strong>{$number(activeCards.length)}</strong>
            </div>
          </div>
          <div class="stat">
            <span class="stat-icon amber"><Icon name="clock" /></span>
            <div>
              <span>{$t('stats.due')}</span><strong
                >{$number(due.length)}<small>{$t('stats.available')}</small></strong
              >
            </div>
          </div>
          <div class="stat">
            <span class="stat-icon green"><Icon name="check" /></span>
            <div>
              <span>{$t('stats.today')}</span><strong
                >{$number(todayCount)}<small>{$t('stats.encouragement')}</small></strong
              >
            </div>
          </div>
        </div>

        <section class="library-section" aria-label={$t('library.cardsLabel')}>
          <div class="library-heading">
            <h2>
              {selectedCollection || $t('nav.allCards')}<span>{$number(filtered.length)}</span>
            </h2>
            <div class="transfer-actions">
              <button
                class="text-button"
                title={$t('flashcards.import')}
                onclick={() => cardsInput.click()}
                disabled={busy}><Icon name="plus" size={17} />{$t('flashcards.import')}</button
              >
              <button
                class="text-button"
                title={$t('backup.export')}
                onclick={downloadBackup}
                disabled={busy}><Icon name="download" size={17} />{$t('backup.export')}</button
              ><button
                class="text-button"
                title={$t('backup.restore')}
                onclick={() => importInput.click()}
                disabled={busy}><Icon name="upload" size={17} />{$t('backup.restore')}</button
              >
            </div>
          </div>
          <div class="filter-row">
            <label class="search-field"
              ><Icon name="search" /><input
                aria-label={$t('search.label')}
                placeholder={$t('search.placeholder')}
                bind:value={query}
              /></label
            ><label class="collection-select"
              ><span class="sr-only">{$t('search.collection')}</span><select
                bind:value={selectedCollection}
                onchange={() => {
                  includeDescendants = true;
                }}
                ><option value="">{$t('search.allCollections')}</option
                >{#each collectionRows as row}<option value={row.path}
                    >{'  '.repeat(Math.min(row.depth, 8))}{row.depth ? '↳ ' : ''}{row.label}</option
                  >{/each}</select
              ></label
            >
          </div>
          <div class="library-status-filters" role="group" aria-label={$t('library.statusFilter')}>
            {#each ['active', 'retired', 'improvement'] as status}
              <button
                class="secondary"
                aria-pressed={statusFilter === status}
                onclick={() => {
                  statusFilter = status as typeof statusFilter;
                }}
                >{$t(
                  status === 'retired'
                    ? 'library.retired'
                    : status === 'improvement'
                      ? 'library.improvement'
                      : 'library.active'
                )}</button
              >
            {/each}
          </div>
          {#if hasSelectedChildren}<div class="collection-scope">
              <label
                ><input type="checkbox" bind:checked={includeDescendants} />{$t(
                  'collections.includeChildren'
                )}</label
              >
              <p>{$t(includeDescendants ? 'collections.scopeHint' : 'collections.exactHint')}</p>
            </div>{/if}
          {#if tags.length}<label class="mobile-tag-filter"
              ><span class="sr-only">{$t('search.tag')}</span><select
                aria-label={$t('search.tag')}
                bind:value={selectedTag}
                ><option value="">{$t('search.allTags')}</option>{#each tags as tag}<option
                    value={tag}>#{tag}</option
                  >{/each}</select
              ></label
            >{/if}
          {#if selectedTag}<div class="active-filter">
              <span class="active-filter-label">{$t('common.tag')}: #{selectedTag}</span><button
                onclick={() => (selectedTag = '')}
                aria-label={$t('search.removeTag')}>×</button
              >
            </div>{/if}
          {#if filtered.length}
            <div class="note-grid">
              {#each filtered as note}<button class="note-card" onclick={() => edit(note)}
                  ><div class="note-top">
                    <span
                      class="type-badge"
                      class:cloze={note.kind === 'cloze'}
                      class:html={note.kind === 'html'}>{$t(kinds[note.kind])}</span
                    ><Icon name="edit" size={16} />
                  </div>
                  <h3>{note.title}</h3>
                  <p class="note-excerpt">
                    {note.kind === 'html'
                      ? $t('library.customHtml')
                      : note.prompt.replace(/\{\{c\d+::([^{}]+)\}\}/g, '$1')}
                  </p>
                  <div class="note-tags">
                    {#each note.tags.slice(0, 3) as tag}<span>#{tag}</span>{/each}
                  </div>
                  <div class="note-footer">
                    <span
                      ><Icon name="folder" size={14} />{note.collections.join(' · ') ||
                        $t('collection.none')}</span
                    ><span class:due={noteDue(note) > 0}
                      >{noteDue(note)
                        ? $plural('library.due', noteDue(note))
                        : $plural('library.cards', cardCount(note))}</span
                    >
                  </div></button
                >{/each}
            </div>
            {#if statusFilter !== 'active'}<section
                class="card-status-panel"
                aria-label={$t(
                  statusFilter === 'retired' ? 'library.retired' : 'library.improvement'
                )}
              >
                {#each visibleStatusCards.filter( (card) => filteredNoteIds.has(card.noteId) ) as card}
                  {@const note = notesById.get(card.noteId)!}
                  <div class="card-status-row">
                    <span>{note.title} <small>({card.variant})</small></span>
                    <div>
                      <button class="secondary" disabled={busy} onclick={() => edit(note)}
                        >{$t('library.editContent')}</button
                      >
                      {#if statusFilter === 'retired'}
                        <button
                          class="secondary"
                          disabled={busy}
                          onclick={() => updateCardStatus(card.id, { retired: false })}
                          >{$t('library.reactivate')}</button
                        >
                      {:else}
                        <button
                          class="secondary"
                          disabled={busy}
                          onclick={() => updateCardStatus(card.id, { needsImprovement: false })}
                          >{$t('review.unflagImprovement')}</button
                        >
                      {/if}
                    </div>
                  </div>
                {/each}
              </section>{/if}
          {:else}<div class="empty-state library-empty">
              <span class="empty-icon"
                ><Icon name={library.notes.length ? 'search' : 'cards'} size={30} /></span
              >
              <h3>
                {library.notes.length ? $t('empty.noResults') : $t('empty.title')}
              </h3>
              <p>
                {library.notes.length ? $t('empty.noResultsHint') : $t('empty.description')}
              </p>
              {#if !library.notes.length}<button class="secondary" onclick={() => edit()}
                  ><Icon name="plus" size={17} />{$t('empty.create')}</button
                >{/if}
            </div>{/if}
        </section>
        <p class="page-footnote">{$t('library.footnote')}</p>
      {:else if view === 'editor' && draft}
        <button
          class="back-button"
          onclick={() => {
            view = 'library';
            draft = null;
          }}
          disabled={busy}><Icon name="back" size={17} />{$t('common.back')}</button
        >
        <div class="page-heading">
          <div>
            <p class="eyebrow">{$t('editor.eyebrow')}</p>
            <h1>
              {editing ? $t('editor.edit') : $t('editor.new')}<span class="heading-dot">.</span>
            </h1>
            <p>{$t('editor.description')}</p>
          </div>
        </div>
        <CardEditor
          bind:draft
          {collections}
          {tags}
          {busy}
          {editing}
          onSave={saveNote}
          onCreateTag={createTag}
          onCreateCollection={createCollection}
        />
      {:else if view === 'tags'}
        <GroupManager items={tags} notes={library.notes} {busy} onChange={changeGroups} />
      {:else if view === 'collections'}
        <GroupManager
          kind="collections"
          onStudy={startCollectionReview}
          items={collections}
          notes={library.notes}
          {busy}
          onChange={changeGroups}
        />
      {:else if view === 'review'}
        <div
          class="reading-room"
          style={`--reading-size:${readingSize}px`}
          bind:this={readingStart}
        >
          <button
            class="back-button"
            onclick={() => {
              view = 'library';
            }}
            disabled={busy}><Icon name="back" size={17} />{$t('common.back')}</button
          >
          <div class="reading-toolbar">
            <div class="reading-progress">
              <span>{$t('review.reading')}</span>
              <div>
                <progress
                  max={sessionTotal || 1}
                  value={sessionDone}
                  aria-label={$t('review.progress')}
                ></progress><small
                  >{$t('review.progressText', { done: sessionDone, total: sessionTotal })}</small
                >
              </div>
            </div>
            <div class="reading-tools">
              <div role="group" aria-label={$t('review.fontSize')}>
                <button
                  class="icon-button"
                  aria-label={$t('review.smaller')}
                  onclick={() => {
                    readingSize = Math.max(16, readingSize - 1);
                  }}
                  disabled={readingSize <= 16}>A−</button
                ><button
                  class="icon-button"
                  aria-label={$t('review.larger')}
                  onclick={() => {
                    readingSize = Math.min(24, readingSize + 1);
                  }}
                  disabled={readingSize >= 24}>A+</button
                >
              </div>
              <button
                class="icon-button"
                aria-label={$t(readingFocus ? 'review.exitFocus' : 'review.focusMode')}
                aria-pressed={readingFocus}
                onclick={() => {
                  readingFocus = !readingFocus;
                }}><Icon name="expand" size={18} /></button
              >
            </div>
          </div>
          {#if currentCard && currentNote}
            <section class="review-card">
              <div class="review-meta">
                <span class="type-badge">{$t(kinds[currentNote.kind])}</span><span
                  >{currentNote.collections.join(' · ') || $t('collection.none')}</span
                >
              </div>
              <p class="review-label">
                {currentNote.kind === 'error' ? $t('review.findError') : $t('review.question')}
              </p>
              <CardContent note={currentNote} card={currentCard} />
              {#if !revealed}<p class="reading-reflection">
                  <Icon name="clock" size={14} />{$t('review.reflect')}
                </p>{/if}
              {#if revealed}<div class="answer-section">
                  <p class="review-label">
                    {currentNote.kind === 'cloze' ? $t('review.fullText') : $t('review.answer')}
                  </p>
                  <p class="reading-answer-hint">{$t('review.answerReady')}</p>
                  <CardContent note={currentNote} card={currentCard} revealed />
                </div>{/if}
            </section>
            {#if revealed && preview}<div class="review-actions">
                <p>{$t('review.rate')}</p>
                <div class="rating-grid">
                  {#each grades as grade}<button
                      class="rating"
                      class:again={grade.value === 1}
                      class:good={grade.value === 3}
                      class:easy={grade.value === 4}
                      disabled={busy}
                      onclick={() => rate(grade.value)}
                      ><small>{interval(preview[grade.value].card.due)}</small><strong
                        >{$t(grade.label)}</strong
                      ><kbd>{grade.key}</kbd></button
                    >{/each}
                </div>
                <p class="keyboard-hint">{$t('review.ratingHint')}</p>
              </div>{:else}<div class="reveal-action">
                <button class="primary" onclick={reveal}
                  >{$t('review.reveal')}<Icon name="arrow" size={18} /></button
                >
                <p class="keyboard-hint">{$t('review.space')}</p>
              </div>{/if}
            <div class="review-extra-actions" role="group" aria-label={$t('review.cardActions')}>
              <button
                class="secondary"
                disabled={busy}
                onclick={() => updateCardStatus(currentCard.id, { retired: true })}
              >
                <Icon name="archive" size={17} />{$t('review.retire')}
              </button>
              <button
                class="secondary"
                disabled={busy}
                aria-pressed={currentCard.needsImprovement}
                onclick={() =>
                  updateCardStatus(currentCard.id, {
                    needsImprovement: !currentCard.needsImprovement
                  })}
              >
                <Icon name="flag" size={17} />{$t(
                  currentCard.needsImprovement
                    ? 'review.unflagImprovement'
                    : 'review.flagImprovement'
                )}
              </button>
            </div>
          {:else}<section class="empty-state review-complete">
              <span class="empty-icon"><Icon name="check" size={34} /></span>
              <h2>{reviewed ? $t('review.complete') : $t('review.caughtUp')}</h2>
              <p>
                {reviewed ? $plural('review.finished', reviewed) : $t('review.noCards')}
              </p>
              <button
                class="primary"
                onclick={() => {
                  view = 'library';
                }}>{$t('common.back')}<Icon name="arrow" size={18} /></button
              >
            </section>{/if}
        </div>
      {/if}
    </div>
  </main>
</div>
<input
  class="sr-only"
  tabindex="-1"
  type="file"
  accept="application/json,.json"
  bind:this={importInput}
  onchange={readBackup}
  aria-label={$t('backup.select')}
/>
<input
  class="sr-only"
  tabindex="-1"
  type="file"
  accept="application/json,.json"
  bind:this={cardsInput}
  onchange={readCards}
  aria-label={$t('flashcards.select')}
/>
{#if pendingBackup}<RestoreDialog
    library={pendingBackup}
    {busy}
    error={error ? $t(error) : ''}
    onCancel={() => {
      pendingBackup = null;
    }}
    onRestore={restoreBackup}
  />{/if}
