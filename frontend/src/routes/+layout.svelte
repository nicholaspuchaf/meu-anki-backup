<script lang="ts">
  import { onMount } from 'svelte';
  import { initializePreferences } from '$lib/preferences';
  import '../app.css';
  import '../workspace.css';
  import '../collections.css';
  import '../navigation.css';
  let { children } = $props();
  onMount(initializePreferences);
</script>

{@render children()}
