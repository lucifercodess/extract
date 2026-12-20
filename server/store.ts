import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import {
  draft,
  settings,
  type Draft,
  type Document,
  type Snapshot,
  type Entry,
  type Settings,
} from '../src/contracts';
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
type RecordRow = Entry & { body: Uint8Array };
function decode(row: RecordRow): Document {
  const { body, ...meta } = row;
  return {
    ...meta,
    pinned: Boolean(meta.pinned),
    design: JSON.parse(gunzipSync(body).toString()),
  };
}
export class Store {
  db: DatabaseSync;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
PRAGMA foreign_keys=ON;
PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=4000;
CREATE TABLE IF NOT EXISTS docs(
id TEXT PRIMARY KEY,
name TEXT NOT NULL,
updated INTEGER NOT NULL,
revision INTEGER NOT NULL,
pinned INTEGER NOT NULL,
body BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS history(
id TEXT REFERENCES docs(id) ON DELETE CASCADE,
revision INTEGER NOT NULL,
name TEXT NOT NULL,
updated INTEGER NOT NULL,
pinned INTEGER NOT NULL,
body BLOB NOT NULL,
PRIMARY KEY(id,revision));
CREATE TABLE IF NOT EXISTS options(key TEXT PRIMARY KEY,value TEXT NOT NULL);
`);
  }
  transaction<T>(fn: () => T) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
  list() {
    const rows = this.db
      .prepare(
        'SELECT id,name,updated,revision,pinned FROM docs ORDER BY updated DESC',
      )
      .all() as unknown as Entry[];
    return rows.map((row) => ({ ...row, pinned: Boolean(row.pinned) }));
  }
  get(id: string, version?: number) {
    const row =
      version === undefined
        ? this.db.prepare('SELECT * FROM docs WHERE id=?').get(id)
        : this.db
            .prepare('SELECT * FROM history WHERE id=? AND revision=?')
            .get(id, version);
    if (!row) throw new Problem(404, 'This item is no longer available.');
    return decode(row as unknown as RecordRow);
  }
  history(id: string) {
    return this.db
      .prepare(
        'SELECT revision,name,updated FROM history WHERE id=? ORDER BY revision DESC',
      )
      .all(id) as unknown as Snapshot[];
  }
  check(id: string, revision: number) {
    const current = this.db
      .prepare('SELECT revision FROM docs WHERE id=?')
      .get(id);
    if (!current)
      throw new Problem(
        404,
        'Removed in another window. Save a copy to keep your work.',
      );
    if (current.revision !== revision)
      throw new Problem(
        409,
        'Changed in another window. Save a copy or reload.',
      );
  }
  write(data: Draft, id?: string, revision = 0) {
    const valid = draft.parse(data);
    const compressed = gzipSync(JSON.stringify(valid.design), {
      level: 2,
    });
    return this.transaction(() => {
      const key = id ?? randomUUID();
      if (id) {
        this.check(id, revision);
        this.db
          .prepare(
            'INSERT INTO history(id,revision,name,updated,pinned,body) SELECT id,revision,name,updated,pinned,body FROM docs WHERE id=?',
          )
          .run(id);
        this.db
          .prepare('DELETE FROM history WHERE id=? AND revision<=?')
          .run(id, revision - 20);
      }
      const updated = Date.now();
      this.db
        .prepare(
          `INSERT INTO docs(id,name,updated,revision,pinned,body) VALUES(?,?,?,?,?,?)
ON CONFLICT(id) DO UPDATE SET name=excluded.name,updated=excluded.updated,revision=excluded.revision,pinned=excluded.pinned,body=excluded.body`,
        )
        .run(
          key,
          valid.name,
          updated,
          revision + 1,
          Number(valid.pinned),
          compressed,
        );
      return { ...valid, id: key, updated, revision: revision + 1 };
    });
  }
  delete(id: string, revision: number) {
    this.transaction(() => {
      this.check(id, revision);
      this.db.prepare('DELETE FROM docs WHERE id=?').run(id);
    });
  }
  preferences() {
    const saved = this.db
      .prepare("SELECT value FROM options WHERE key='workspace'")
      .get();
    return settings.parse(saved ? JSON.parse(String(saved.value)) : {});
  }
  configure(prefs: Settings) {
    const clean = settings.parse(prefs);
    this.db
      .prepare("INSERT OR REPLACE INTO options VALUES('workspace',?)")
      .run(JSON.stringify(clean));
    return clean;
  }
  close() {
    this.db.close();
  }
}
