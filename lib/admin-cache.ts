/**
 * Last lists seen in the admin area, kept in memory only (gone on refresh or sign-out).
 * Going back to a page shows its list at once while a fresh copy loads in the background.
 */
const store = new Map<string, unknown>();

export const hasAdminCache = (key: string) => store.has(key);
export const readAdminCache = <T,>(key: string, fallback: T): T =>
  store.has(key) ? (store.get(key) as T) : fallback;
export const writeAdminCache = (key: string, value: unknown) => void store.set(key, value);
export const clearAdminCache = () => store.clear();
