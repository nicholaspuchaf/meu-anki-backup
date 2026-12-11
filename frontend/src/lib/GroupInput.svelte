<script lang="ts">
  import { tick } from 'svelte';
  import { tagKey } from './domain';
  import { t, plural } from './i18n';
  let {
    selected = $bindable(),
    kind = 'tags',
    available,
    onCreate,
    disabled = false,
    id
  }: {
    selected: string[];
    kind?: 'tags' | 'collections';
    available: string[];
    onCreate: (tag: string) => Promise<boolean>;
    disabled?: boolean;
    id: string;
  } = $props();
  let query = $state('');
  let open = $state(false);
  let highlighted = $state(0);
  let adding = $state(false);
  let input: HTMLInputElement;
  const existing = $derived(available.find((tag) => tagKey(tag) === tagKey(query)));
  const matches = $derived(
    available
      .filter(
        (tag) =>
          !selected.some((value) => tagKey(value) === tagKey(tag)) &&
          tagKey(tag).includes(tagKey(query))
      )
      .sort(
        (a, b) =>
          Number(tagKey(b).startsWith(tagKey(query))) -
            Number(tagKey(a).startsWith(tagKey(query))) || a.localeCompare(b)
      )
      .slice(0, 6)
  );
  const options = $derived([
    ...matches.map((tag) => ({ tag, create: false })),
    ...(query.trim() && !existing ? [{ tag: query.trim(), create: true }] : [])
  ]);
  const active = $derived(Math.min(highlighted, Math.max(0, options.length - 1)));

  async function add(tag: string, create: boolean) {
    if (adding || disabled || selected.length >= 100) return;
    if (selected.some((value) => tagKey(value) === tagKey(tag))) {
      query = '';
      open = false;
      return;
    }
    adding = true;
    try {
      if (create && !(await onCreate(tag))) return;
      selected = [...selected, tag];
      query = '';
      highlighted = 0;
      open = false;
      await tick();
      input.focus();
    } finally {
      adding = false;
    }
  }

  function keydown(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      const option = options[active];
      if (query.trim() && option) void add(option.tag, option.create);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open = true;
      highlighted =
        (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) %
        Math.max(1, options.length);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      open = false;
    } else if (event.key === 'Backspace' && !query && selected.length && !disabled)
      selected = selected.slice(0, -1);
  }
</script>

<div class="tag-picker">
  <label class="composer-label" for={id}
    >{$t(kind === 'tags' ? 'editor.tags' : 'editor.collections')}</label
  >
  <div class="tag-input-shell" class:focused={open}>
    <div class="selected-tags">
      {#each selected as tag}<span class="tag-chip"
          ><span>{kind === 'tags' ? '#' : '▤ '}{tag}</span><button
            type="button"
            aria-label={$t(`${kind}.remove`, { tag })}
            onclick={() => {
              selected = selected.filter((value) => value !== tag);
            }}
            disabled={disabled || adding}>×</button
          ></span
        >{/each}
    </div>
    <input
      bind:this={input}
      {id}
      role="combobox"
      aria-autocomplete="list"
      aria-expanded={open && options.length > 0}
      aria-controls={`${id}-suggestions`}
      aria-activedescendant={open && options.length ? `${id}-option-${active}` : undefined}
      aria-describedby={`${id}-hint`}
      autocomplete="off"
      placeholder={$t(`${kind}.inputPlaceholder`)}
      maxlength={kind === 'tags' ? 80 : 1000}
      bind:value={query}
      oninput={() => {
        highlighted = 0;
        open = true;
      }}
      onfocus={() => {
        open = true;
      }}
      onblur={() => {
        open = false;
      }}
      onkeydown={keydown}
      disabled={disabled || adding || selected.length >= 100}
    />
  </div>
  {#if open && options.length}<ul
      id={`${id}-suggestions`}
      class="tag-suggestions"
      role="listbox"
      aria-label={$t(`${kind}.suggestions`)}
    >
      {#each options as option, index}<li
          id={`${id}-option-${index}`}
          role="option"
          aria-selected={index === active}
        >
          <button
            type="button"
            tabindex="-1"
            class:highlighted={index === active}
            onpointerdown={(event) => event.preventDefault()}
            onclick={() => add(option.tag, option.create)}
            ><span>{option.create ? '+' : '#'}</span>{option.create
              ? $t(`${kind}.createOption`, { tag: option.tag })
              : option.tag}<small>↵</small></button
          >
        </li>{/each}
    </ul>{/if}
  <p class="field-hint" id={`${id}-hint`}>{$t(`${kind}.inputHint`)}</p>
  <span class="sr-only" role="status">{$plural(`${kind}.added`, selected.length)}</span>
</div>
