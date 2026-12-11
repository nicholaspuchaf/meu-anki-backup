<script lang="ts">
  import { collectionTree } from './collection-paths';
  import { t } from './i18n';
  import Icon from './Icon.svelte';
  let {
    items,
    selected,
    onSelect,
    disabled = false
  }: {
    items: string[];
    selected: string;
    onSelect: (path: string) => void;
    disabled?: boolean;
  } = $props();
  let collapsed = $state<string[]>([]);
  const rows = $derived(
    collectionTree(items).filter(
      (row) => !row.ancestors.some((parent) => collapsed.includes(parent))
    )
  );
</script>

<div class="sidebar-folder-tree">
  {#each rows as row}<div
      class="sidebar-folder-row"
      style={`--folder-depth:${Math.min(row.depth, 6)}`}
    >
      {#if row.hasChildren}<button
          type="button"
          class="folder-toggle"
          aria-label={$t(
            collapsed.includes(row.path) ? 'collections.expand' : 'collections.collapse',
            { tag: row.path }
          )}
          aria-expanded={!collapsed.includes(row.path)}
          onclick={() => {
            collapsed = collapsed.includes(row.path)
              ? collapsed.filter((path) => path !== row.path)
              : [...collapsed, row.path];
          }}
          {disabled}
          ><Icon
            name={collapsed.includes(row.path) ? 'chevronRight' : 'chevronDown'}
            size={13}
          /></button
        >{:else}<span class="folder-toggle-spacer"></span>{/if}
      <button
        class="folder-select"
        class:chosen={selected === row.path}
        aria-label={row.path}
        title={row.path.replaceAll('/', ' › ')}
        onclick={() => onSelect(row.path)}
        {disabled}><Icon name="folder" size={14} /><span class="truncate">{row.label}</span></button
      >
    </div>{/each}
</div>
