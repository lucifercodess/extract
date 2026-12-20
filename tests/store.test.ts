import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { Store } from '../server/store';
import { blank, example } from '../src/domain';
import { draft, sortEntries, initial } from '../src/contracts';
let db: Store;
beforeEach(() => {
  db = new Store(':memory:');
});
afterEach(() => db.close());
describe('SQLite workspace', () => {
  it('round trips example designs and metadata', () => {
    const input = example();
    const item = db.write(input);
    expect(db.get(item.id)).toEqual(item);
    expect(db.list()[0]).toMatchObject({
      id: item.id,
      revision: 1,
      name: item.name,
    });
  });
  it('rejects stale updates and deletion without losing saved work', () => {
    const a = db.write(blank());
    const b = db.write({ ...a, name: 'B' }, a.id, 1);
    expect(() => db.write({ ...a, name: 'C' }, a.id, 1)).toThrow(
      /another window/,
    );
    expect(() => db.delete(a.id, 1)).toThrow();
    expect(db.get(a.id)).toEqual(b);
    expect(db.history(a.id)).toHaveLength(1);
  });
  it('preserves the last twenty revisions and cascades removals', () => {
    const doc = db.write(blank());
    for (let i = 1; i <= 23; i++)
      db.write({ ...doc, name: 'save ' + i }, doc.id, i);
    expect(db.history(doc.id)).toHaveLength(20);
    expect(db.get(doc.id, 23).name).toBe('save 22');
    expect(() => db.get(doc.id, 3)).toThrow();
    db.delete(doc.id, 24);
    expect(db.history(doc.id)).toEqual([]);
    expect(db.list()).toEqual([]);
  });
  it('orders pinned items before ordinary results', () => {
    db.write({ ...blank(), name: 'Alpha' });
    db.write({ ...blank(), name: 'Zebra', pinned: true });
    expect(
      sortEntries(db.list(), { ...initial, order: 'name' }, 'a').map(
        (e) => e.name,
      ),
    ).toEqual(['Zebra', 'Alpha']);
  });
  it('checks settings and remembers the current document', () => {
    const prefs = { ...initial, current: 'abc', sidebar: false };
    db.configure(prefs);
    expect(db.preferences()).toEqual(prefs);
  });
  it('rejects invalid names without writing a row', () => {
    expect(() => db.write({ ...blank(), name: '  ' })).toThrow();
    expect(db.list()).toEqual([]);
    expect(draft.safeParse({ name: 'Incomplete' }).success).toBe(false);
  });
});
