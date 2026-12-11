import { AppError } from './errors';

export function normalizeCollectionPath(value: string): string {
  if (typeof value !== 'string' || value.length > 1000)
    throw new AppError('error.invalidCollectionPath');
  const segments = value.split('/').map((part) => part.trim());
  if (segments.some((part) => !part || part === '.' || part === '..' || part.length > 100))
    throw new AppError('error.invalidCollectionPath');
  return segments.join('/');
}

export function collectionContains(parent: string, path: string): boolean {
  const root = normalizeCollectionPath(parent).toLowerCase();
  const child = normalizeCollectionPath(path).toLowerCase();
  return child === root || child.startsWith(`${root}/`);
}

export function collectionParent(path: string): string {
  return path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
}

export function collectionLabel(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

export function collectionRegistry(paths: string[]): string[] {
  const registry = new Map<string, string>();
  for (const value of paths) {
    let prefix = '';
    for (const name of normalizeCollectionPath(value).split('/')) {
      const path = prefix ? `${prefix}/${name}` : name;
      const key = path.toLowerCase();
      if (!registry.has(key)) registry.set(key, path);
      prefix = registry.get(key)!;
    }
  }
  return [...registry.values()];
}

export function collectionTree(paths: string[]) {
  const registry = collectionRegistry(paths);
  const parents = new Set(registry.map(collectionParent));
  return registry
    .sort((a, b) => {
      const left = a.split('/');
      const right = b.split('/');
      for (let i = 0; i < Math.min(left.length, right.length); i++) {
        const comparison = left[i].localeCompare(right[i]);
        if (comparison) return comparison;
      }
      return left.length - right.length;
    })
    .map((path) => {
      const segments = path.split('/');
      return {
        path,
        label: collectionLabel(path),
        parent: collectionParent(path),
        depth: segments.length - 1,
        hasChildren: parents.has(path),
        ancestors: segments.slice(0, -1).map((_, index) => segments.slice(0, index + 1).join('/'))
      };
    });
}
