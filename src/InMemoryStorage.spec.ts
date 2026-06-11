import { describe, expect, it } from 'vitest';
import InMemoryStorage from './InMemoryStorage.js';

describe('InMemoryStorage', () => {
  it('stores and reads back a value', () => {
    const storage = new InMemoryStorage();
    storage.setItem('key', 'value');
    expect(storage.getItem('key')).to.equal('value');
  });

  it('returns null for an unknown key', () => {
    expect(new InMemoryStorage().getItem('missing')).to.equal(null);
  });

  it('reports the number of stored items', () => {
    const storage = new InMemoryStorage();
    storage.setItem('a', '1');
    storage.setItem('b', '2');
    expect(storage.length).to.equal(2);
  });

  it('returns the key at a given index, or null when out of range', () => {
    const storage = new InMemoryStorage();
    storage.setItem('only', '1');
    expect(storage.key(0)).to.equal('only');
    expect(storage.key(1)).to.equal(null);
  });

  it('removes a single item', () => {
    const storage = new InMemoryStorage();
    storage.setItem('a', '1');
    storage.removeItem('a');
    expect(storage.getItem('a')).to.equal(null);
  });

  it('clears all items', () => {
    const storage = new InMemoryStorage();
    storage.setItem('a', '1');
    storage.setItem('b', '2');
    storage.clear();
    expect(storage.length).to.equal(0);
  });
});
