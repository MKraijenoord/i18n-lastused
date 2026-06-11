import { i18n, InitOptions, ThirdPartyModule } from 'i18next';
import InMemoryStorage from './InMemoryStorage.js';
import LastUsed from './LastUsed.js';

declare module 'i18next' {
  interface CustomPluginOptions {
    lastUsed: {
      usedPath: string;
      debounce: number;
    };
  }
}

function resolveStorage(): Storage {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    return window.sessionStorage;
  }
  return new InMemoryStorage();
}

let lastUsed: LastUsed | undefined;

const plugin: ThirdPartyModule = {
  type: '3rdParty',
  init(i18nextInstance: i18n): void {
    const lu = new LastUsed(resolveStorage(), {
      usedPath: i18nextInstance.options.lastUsed.usedPath,
      debounce: i18nextInstance.options.lastUsed.debounce,
    });
    lu.init();
    lastUsed = lu;
    const { resourceStore } = i18nextInstance.services;
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-expect-error
    const origGetResource = resourceStore.getResource;
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-expect-error
    // eslint-disable-next-line no-param-reassign
    resourceStore.getResource = (
      lng: string,
      ns: string,
      key: string,
      options?: Pick<InitOptions, 'keySeparator' | 'ignoreJSONStructure'>,
    ) => {
      lu.isUsed(ns, key);
      return origGetResource.call(resourceStore, lng, ns, key, options);
    };
  },
};

/**
 * Sends the buffered "last used" translations immediately. Browsers flush on the configured
 * interval, but server-side renderers (which have no long-lived timer) should call this after a
 * render to report the labels used during that request.
 */
export function flush(): void {
  lastUsed?.send();
}

export default plugin;
