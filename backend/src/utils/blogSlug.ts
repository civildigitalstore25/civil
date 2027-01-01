/** Page address for a blog post: lowercase English letters, numbers and hyphens. */
export const toSlug = (value: unknown): string =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 200)
    .replace(/^-+|-+$/g, '');
