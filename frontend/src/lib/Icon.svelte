<script lang="ts">
  let { name, size = 20 }: { name: string; size?: number } = $props();
  const paths: Record<string, string> = {
    archive: 'M3 3h18v5H3z M5 8v13h14V8 M9 12h6',
    flag: 'M5 21V3 M5 3h14l-3 5 3 5H5',
    chevronRight: 'm9 5 7 7-7 7',
    chevronDown: 'm5 9 7 7 7-7',
    trash: 'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    lock: 'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3',
    expand: 'M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5',
    moon: 'M20.8 13A9 9 0 0 1 11 3.2 9 9 0 1 0 20.8 13Z',
    sun: 'M12 3V1 M12 23v-2 M3 12H1 M23 12h-2 M4.2 4.2l1.5 1.5 M18.3 18.3l1.5 1.5 M4.2 19.8l1.5-1.5 M18.3 5.7l1.5-1.5 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
    cards: 'M8 4h12v14H8z M4 8v14h12',
    grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    study: 'm9 5 11 7-11 7z',
    plus: 'M12 5v14 M5 12h14',
    search: 'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    folder: 'M3 7V4h6l3 3h9v13H3z',
    tag: 'm3 3 9 0 9 9-9 9-9-9z M7 7h.01',
    arrow: 'M5 12h14 m-6-6 6 6-6 6',
    back: 'M19 12H5 m6-6-6 6 6 6',
    download: 'M12 3v12 m-5-5 5 5 5-5 M4 16v5h16v-5',
    upload: 'M12 16V4 m-5 5 5-5 5 5 M4 16v5h16v-5',
    check: 'm5 12 4 4L19 6',
    clock: 'M12 7v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
    edit: 'm14 5 5 5 M3 21l5-1L21 7l-5-5L3 16z'
  };
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.7"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"><path d={paths[name] ?? paths.cards} /></svg
>
