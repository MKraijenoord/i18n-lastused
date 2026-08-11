import { describe, expect, it } from 'vitest';
import InMemoryStorage from './InMemoryStorage.js';
import resolveStorage from './resolveStorage.js';

describe('resolveStorage', () => {
  it('uses session storage where the browser allows it', () => {
    expect(resolveStorage()).to.equal(window.sessionStorage);
  });

  it('leaves nothing behind after probing session storage', () => {
    resolveStorage();

    expect(window.sessionStorage.length).to.equal(0);
  });

  it('keeps the labels in memory where reading the property throws', () => {
    withSessionStorage(throwingOnRead(), () => {
      expect(resolveStorage()).to.be.instanceOf(InMemoryStorage);
    });
  });

  it('keeps the labels in memory where writing throws although reading works', () => {
    withSessionStorage(throwingOnWrite(), () => {
      expect(resolveStorage()).to.be.instanceOf(InMemoryStorage);
    });
  });
});

function withSessionStorage(
  descriptor: PropertyDescriptor,
  run: () => void,
): void {
  const original = Object.getOwnPropertyDescriptor(
    window,
    'sessionStorage',
  ) as PropertyDescriptor;

  Object.defineProperty(window, 'sessionStorage', {
    ...descriptor,
    configurable: true,
  });

  try {
    run();
  } finally {
    Object.defineProperty(window, 'sessionStorage', original);
  }
}

function throwingOnRead(): PropertyDescriptor {
  return {
    get(): Storage {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    },
  };
}

function throwingOnWrite(): PropertyDescriptor {
  return {
    value: {
      setItem: () => {
        throw new DOMException(
          'The quota has been exceeded.',
          'QuotaExceededError',
        );
      },
    },
  };
}
