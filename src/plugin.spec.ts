// @vitest-environment node
import fetchMock from 'fetch-mock';
import i18next from 'i18next';
import { afterEach, describe, expect, it } from 'vitest';
import plugin, { flush } from './plugin.js';

describe('plugin without a browser', () => {
  const usedPath = 'https://labels-api.server-side/used';

  afterEach(() => {
    fetchMock.clearHistory();
  });

  it('initialises without window and reports the used labels when flushed', async () => {
    fetchMock.post(usedPath, 200);

    const instance = i18next.createInstance();
    await instance.use(plugin).init({
      lng: 'en',
      resources: { en: { translation: { 'misc.button.Save': 'Save' } } },
      lastUsed: { usedPath, debounce: 90000000 },
    });

    expect(instance.t('misc.button.Save')).to.equal('Save');
    flush();
    await new Promise<void>((resolve) => {
      setTimeout(() => resolve(), 0);
    });

    expect(fetchMock.callHistory.calls(usedPath)).to.have.length(1);
    const body = JSON.parse(
      fetchMock.callHistory.calls(usedPath)[0].options.body as string,
    );
    expect(body).toMatchObject({
      translation: { 'misc.button.Save': expect.toBeValidDate() },
    });
  });
});
