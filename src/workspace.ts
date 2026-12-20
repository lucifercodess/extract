import { useSyncExternalStore } from 'react';
import {
  draft,
  initial,
  type Entry,
  type Document,
  type Design,
  type Draft,
  type Settings,
  type Snapshot,
} from './contracts';
import { blank, example } from './domain';
export const message = (e: unknown) =>
  e instanceof Error ? e.message : String(e);
export async function request<T>(
  path: string,
  method = 'GET',
  data?: unknown,
): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const value = await response.json();
  if (!response.ok) throw Error(value.message || response.statusText);
  return value;
}
type State = {
  doc?: Document;
  prefs: Settings;
  entries: Entry[];
  status: 'Starting' | 'Saved' | 'Editing' | 'Saving' | 'Unsaved';
  error: string;
  notice: string;
  busy: boolean;
  canUndo: boolean;
  canRedo: boolean;
};
export function download(data: Blob, filename: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export class Workspace {
  state: State = {
    prefs: initial,
    entries: [],
    status: 'Starting',
    error: '',
    notice: '',
    busy: false,
    canUndo: false,
    canRedo: false,
  };
  private listeners = new Set<() => void>();
  private before: Design[] = [];
  private after: Design[] = [];
  private timer?: number;
  private toastTimer?: number;
  private saving?: Promise<void>;
  private mergeKey = '';
  private lastEdit = 0;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  read = () => this.state;
  private update(partial: Partial<State>) {
    this.state = {
      ...this.state,
      ...partial,
      canUndo: !!this.before.length,
      canRedo: !!this.after.length,
    };
    this.listeners.forEach((fn) => fn());
  }
  notify = (notice: string) => {
    clearTimeout(this.toastTimer);
    this.update({ notice });
    this.toastTimer = window.setTimeout(
      () => this.update({ notice: '' }),
      4000,
    );
  };
  async perform(fn: () => Promise<void>) {
    if (this.state.busy) return false;
    this.update({ busy: true });
    try {
      await fn();
      return true;
    } catch (e) {
      this.notify(message(e));
      return false;
    } finally {
      this.update({ busy: false });
    }
  }
  async begin() {
    try {
      const [prefs, entries] = await Promise.all([
        request<Settings>('settings'),
        request<Entry[]>('entries'),
      ]);
      this.update({ prefs, entries });
      const item =
        entries.find((entry) => entry.id === prefs.current) || entries[0];
      if (item)
        this.activate(await request<Document>('entries/' + item.id));
      else
        this.activate(
          await request<Document>('entries', 'POST', example()),
        );
    } catch (e) {
      this.update({ error: message(e) });
    }
  }
  configure(options: Partial<Settings>) {
    const prefs = { ...this.state.prefs, ...options };
    this.update({ prefs });
    request('settings', 'PUT', prefs).catch((e) =>
      this.notify(message(e)),
    );
  }
  private activate(doc: Document) {
    clearTimeout(this.timer);
    this.before = [];
    this.after = [];
    this.mergeKey = '';
    this.update({ doc, error: '', status: 'Saved' });
    this.configure({ current: doc.id });
    void this.refresh();
  }
  refresh = async () => {
    try {
      this.update({ entries: await request<Entry[]>('entries') });
    } catch (e) {
      this.notify(message(e));
    }
  };
  private schedule(doc: Document) {
    clearTimeout(this.timer);
    this.update({ doc, status: 'Editing' });
    this.timer = window.setTimeout(
      () => void this.flush().catch(() => {}),
      550,
    );
  }
  edit = (design: Design, key = '') => {
    const { doc, busy } = this.state;
    if (!doc || busy || doc.design === design) return;
    const now = Date.now();
    if (!key || key !== this.mergeKey || now - this.lastEdit > 550) {
      this.before.push(doc.design);
      if (this.before.length > 60) this.before.shift();
    }
    this.mergeKey = key;
    this.lastEdit = now;
    this.after = [];
    this.schedule({ ...doc, design });
  };
  travel = (back: boolean) => {
    const { doc, busy } = this.state;
    if (!doc || busy) return;
    const design = (back ? this.before : this.after).pop();
    if (!design) return;
    this.mergeKey = '';
    (back ? this.after : this.before).push(doc.design);
    this.schedule({ ...doc, design });
  };
  private async commit(doc: Document) {
    this.update({ status: 'Saving' });
    try {
      const meta = await request<Pick<Entry, 'revision' | 'updated'>>(
        'entries/' + doc.id,
        'PUT',
        doc,
      );
      const live = this.state.doc!;
      const next = { ...live, ...meta };
      this.update({
        doc: next,
        status: live === doc ? 'Saved' : 'Editing',
        error: '',
        entries: this.state.entries.map((row) =>
          row.id === doc.id
            ? { ...row, ...meta, name: doc.name, pinned: doc.pinned }
            : row,
        ),
      });
    } catch (e) {
      this.update({ status: 'Unsaved', error: message(e) });
      throw e;
    }
  }
  async flush() {
    clearTimeout(this.timer);
    while (this.state.doc && this.state.status !== 'Saved') {
      if (!this.saving)
        this.saving = this.commit(this.state.doc).finally(() => {
          this.saving = undefined;
        });
      await this.saving;
    }
  }
  open = (id: string) =>
    this.perform(async () => {
      await this.flush();
      this.activate(await request<Document>('entries/' + id));
    });
  rename = (name: string) =>
    this.perform(async () => {
      this.schedule({ ...this.state.doc!, name });
      await this.flush();
    });
  pin = (row: Entry) =>
    this.perform(async () => {
      await this.flush();
      const item = await request<Document>('entries/' + row.id);
      const meta = await request<Pick<Entry, 'revision' | 'updated'>>(
        'entries/' + row.id,
        'PUT',
        { ...item, pinned: !item.pinned },
      );
      if (row.id === this.state.doc?.id)
        this.update({
          doc: { ...this.state.doc, ...meta, pinned: !item.pinned },
        });
      await this.refresh();
    });
  create = (
    name: string,
    kind: 'copy' | 'example' | 'blank',
    source?: Draft,
  ) =>
    this.perform(async () => {
      const data =
        source ??
        (kind === 'copy'
          ? this.state.doc!
          : kind === 'example'
            ? example()
            : blank());
      if (kind !== 'copy' || this.state.status !== 'Unsaved')
        await this.flush();
      const result = await request<Document>('entries', 'POST', {
        name,
        design: data.design,
        pinned: false,
      });
      this.activate(result);
    });
  remove = (row: Entry) =>
    this.perform(async () => {
      await this.flush();
      const rev =
        row.id === this.state.doc?.id
          ? this.state.doc.revision
          : row.revision;
      await request('entries/' + row.id + '?revision=' + rev, 'DELETE');
      await this.refresh();
      if (row.id === this.state.doc?.id) {
        const next = this.state.entries[0];
        this.activate(
          next
            ? await request<Document>('entries/' + next.id)
            : await request<Document>('entries', 'POST', blank()),
        );
      }
    });
  history = async () => {
    await this.flush();
    return request<Snapshot[]>(
      'entries/' + this.state.doc!.id + '/history',
    );
  };
  restore = (rev: number) =>
    this.perform(async () => {
      const current = this.state.doc!;
      const old = await request<Document>(
        'entries/' + current.id + '/history/' + rev,
      );
      this.before.push(current.design);
      this.after = [];
      this.schedule({ ...current, design: old.design });
      await this.flush();
    });
  backup = () => {
    const doc = this.state.doc!;
    download(
      new Blob([JSON.stringify(draft.parse(doc))], {
        type: 'application/json',
      }),
      doc.name.replace(/[^\w.-]/g, '_') + '.json',
    );
  };
  load = async (file: File) => {
    try {
      if (file.size > 24 * 1024 * 1024)
        throw Error('Maximum backup size is 24 MB.');
      const data = draft.parse(JSON.parse(await file.text()));
      return this.create(data.name, 'blank', data);
    } catch (e) {
      this.notify(message(e));
      return false;
    }
  };
}
export const workspace = new Workspace();
export function useWorkspace() {
  return useSyncExternalStore(workspace.subscribe, workspace.read);
}
