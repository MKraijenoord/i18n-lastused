import fetchMock from 'fetch-mock';
import { describe, expect, it, afterEach, vi } from 'vitest';
import InMemoryStorage from './InMemoryStorage.js';
import LastUsed from './LastUsed.js';

describe('LastUsed', () => {
  const debounce = 10;
  async function setupLastUsed(
    url: string,
    wait: number = 11,
    storage: Storage = new InMemoryStorage(),
  ): Promise<Storage> {
    fetchMock.post(url, 200, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const lastUsed = new LastUsed(storage, {
      debounce,
      usedPath: url,
    });

    lastUsed.init();
    lastUsed.isUsed('ns1', 'misc.any.key');
    lastUsed.isUsed('ns2', 'misc.other.key');

    await new Promise<void>((resolve) => {
      setTimeout(() => resolve(), wait);
    });

    return storage;
  }

  function refusingStorage(): Storage {
    const storage = new InMemoryStorage();
    storage.setItem = () => {
      throw new DOMException(
        'The quota has been exceeded.',
        'QuotaExceededError',
      );
    };

    return storage;
  }

  afterEach(() => {
    fetchMock.clearHistory();
    vi.restoreAllMocks();
  });

  it('does not throw and warns when fetch fails synchronously', async () => {
    const usedPath = 'https://endpoint.sync-throw/v1/api/used';
    const lastUsed = new LastUsed(new InMemoryStorage(), {
      debounce,
      usedPath,
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const originalFetch = globalThis.fetch;
    globalThis.fetch = () => {
      throw new Error('synchronous fetch failure');
    };

    try {
      await expect(lastUsed.send()).resolves.toBeUndefined();
    } finally {
      globalThis.fetch = originalFetch;
    }

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(usedPath),
      expect.any(Error),
    );
  });

  it('resolves and warns with the target url when the request fails', async () => {
    const usedPath = 'https://endpoint.request-fails/v1/api/used';
    fetchMock.post(usedPath, { throws: new TypeError('fetch failed') });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const lastUsed = new LastUsed(new InMemoryStorage(), {
      debounce,
      usedPath,
    });

    await expect(lastUsed.send()).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(usedPath),
      expect.any(TypeError),
    );
  });

  it('keeps the stored translations for a retry when sending fails', async () => {
    const usedPath = 'https://endpoint.keeps-translations/v1/api/used';
    fetchMock.post(usedPath, { throws: new TypeError('fetch failed') });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = new InMemoryStorage();
    const lastUsed = new LastUsed(storage, { debounce, usedPath });
    lastUsed.isUsed('ns1', 'misc.any.key');

    await lastUsed.send();

    expect(JSON.parse(storage.getItem('translations') as string)).toMatchObject(
      {
        ns1: { 'misc.any.key': expect.toBeValidDate() },
      },
    );
  });

  it('aborts and warns when the request exceeds the timeout', async () => {
    const usedPath = 'https://endpoint.request-timeout/v1/api/used';
    fetchMock.post(usedPath, 200, { delay: 100 });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const lastUsed = new LastUsed(new InMemoryStorage(), {
      debounce,
      usedPath,
      timeout: 5,
    });

    await expect(lastUsed.send()).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(usedPath),
      expect.anything(),
    );
    expect(['TimeoutError', 'AbortError']).toContain(
      (warn.mock.calls[0][1] as DOMException).name,
    );
  });

  it('warns instead of throwing when the storage refuses a write', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const lastUsed = new LastUsed(refusingStorage(), {
      debounce,
      usedPath: 'https://endpoint.refusing-storage/v1/api/used',
    });

    lastUsed.isUsed('ns1', 'misc.any.key');

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('translations'),
      expect.any(DOMException),
    );
  });

  it('clears interval if already set', async () => {
    const url = 'https://endpoint.clear-interval/v1/api/used';
    const initialStorage = new InMemoryStorage();
    initialStorage.setItem(
      'lastUsedSettings',
      JSON.stringify({
        intervalId: '12345',
        lastSend: new Date().toISOString(),
      }),
    );

    await setupLastUsed(url, 0, initialStorage);

    const settings = JSON.parse(
      initialStorage.getItem('lastUsedSettings') as string,
    );
    expect(parseInt(settings.intervalId)).not.toBeNaN();
    expect(parseInt(settings.intervalId)).not.toBe(12345);
  });

  it('sends all used translations to the server every 10 seconds', async () => {
    const url = 'https://endpoint.every-ten-seconds/v1/api/used';
    await setupLastUsed(url, 0);

    await vi.waitFor(() => {
      expect(fetchMock.callHistory.calls(url).length).to.be.at.least(3);
    });
    const values = JSON.parse(
      fetchMock.callHistory.calls(url)[0].options.body as string,
    );
    expect(values).toMatchObject({
      ns1: {
        'misc.any.key': expect.toBeValidDate(),
      },
      ns2: {
        'misc.other.key': expect.toBeValidDate(),
      },
    });
    expect(
      JSON.parse(fetchMock.callHistory.calls(url)[0].options.body as string),
    ).toMatchObject({});
    expect(
      JSON.parse(fetchMock.callHistory.calls(url)[0].options.body as string),
    ).toMatchObject({});
  });

  it('sends also if last send time was longer than debounce', async () => {
    const url = 'https://endpoint.longer-than-debounce/v1/api/used';
    const storage = new InMemoryStorage();
    const moreThanDebounce = new Date();
    moreThanDebounce.setSeconds(moreThanDebounce.getSeconds() - debounce - 10);
    storage.setItem(
      'lastUsedSettings',
      JSON.stringify({
        intervalId: '',
        lastSend: moreThanDebounce.toISOString(),
      }),
    );
    await setupLastUsed(url, 0, storage);

    expect(fetchMock.callHistory.calls(url)).to.have.length(1);
    const settings = JSON.parse(storage.getItem('lastUsedSettings') as string);
    expect(settings.lastSend > moreThanDebounce.toISOString()).toBeTruthy();
  });

  it('clears the storage after sending', async () => {
    const url = 'https://endpoint.clear-storage/v1/api/used';
    const storage = await setupLastUsed(url);

    expect(fetchMock.callHistory.calls(url)).to.have.length(1);
    expect(storage.getItem('translations')).to.equal('{}');
  });
});
