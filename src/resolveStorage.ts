import InMemoryStorage from './InMemoryStorage.js';

const PROBE_KEY = 'i18nLastUsedStorageProbe';

export default function resolveStorage(): Storage {
  return usableSessionStorage() ?? new InMemoryStorage();
}

function usableSessionStorage(): Storage | null {
  try {
    const storage = window.sessionStorage;
    storage.setItem(PROBE_KEY, PROBE_KEY);
    storage.removeItem(PROBE_KEY);
    return storage;
  } catch {
    return null;
  }
}
