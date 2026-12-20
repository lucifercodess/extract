import { createRoot } from 'react-dom/client';
import { useState, useEffect, useRef } from 'react';
import {
  ChevronDown,
  Star,
  Copy,
  History,
  FolderOpen,
  Plus,
  Pencil,
  RotateCcw,
  Undo2,
  Redo2,
  Trash2,
  Download,
  Upload,
  PanelLeft,
  Check,
  FilePlus2,
} from 'lucide-react';
import { appName, noun } from './domain';
import {
  sortEntries,
  type Snapshot,
  type Entry,
  type Settings,
} from './contracts';
import { workspace as ws, useWorkspace, message } from './workspace';
import { Tool, Dialog } from './ui';
import { Editor, Mark } from './Editor';
import './base.css';
import './editor.css';
type Mode =
  | 'library'
  | 'history'
  | 'copy'
  | 'rename'
  | 'blank'
  | 'delete'
  | 'example'
  | '';
const date = (n: number) =>
  new Date(n).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
function App() {
  const {
    doc,
    prefs,
    entries,
    status,
    busy,
    notice,
    error,
    canUndo,
    canRedo,
  } = useWorkspace();
  const [mode, show] = useState<Mode>('');
  const [name, setName] = useState('');
  const [query, search] = useState('');
  const [versions, setVersions] = useState<Snapshot[]>([]);
  const [row, setRow] = useState<Entry>();
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    document.title = doc ? doc.name + ' · ' + appName : appName;
  }, [doc?.name]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !(e.metaKey || e.ctrlKey) ||
        document.querySelector('dialog[open]')
      )
        return;
      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        void ws.flush().catch(() => {});
        return;
      }
      if (
        (e.target as Element)?.closest(
          'input,textarea,select,[contenteditable]',
        )
      )
        return;
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        ws.travel(!e.shiftKey);
      }
      if (e.key.toLowerCase() === 'y') {
        e.preventDefault();
        ws.travel(false);
      }
    }
    function warn(e: BeforeUnloadEvent) {
      if (['Editing', 'Saving', 'Unsaved'].includes(ws.state.status)) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener('keydown', key);
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('beforeunload', warn);
    };
  }, []);
  if (!doc)
    return (
      <div className="center">
        {error || 'Opening ' + appName + '…'}
        {error && (
          <button onClick={() => location.reload()}>Retry</button>
        )}
      </div>
    );
  const close = () => show('');
  const finish = async (p: Promise<boolean>) => {
    if (await p) close();
  };
  const library = () => {
    search('');
    show('library');
    void ws.refresh();
  };
  const history = async () => {
    try {
      setVersions(await ws.history());
      show('history');
    } catch (e) {
      ws.notify(message(e));
    }
  };
  function prompt(kind: 'copy' | 'rename' | 'blank' | 'example') {
    setName(
      kind === 'copy'
        ? doc!.name.slice(0, 74) + ' copy'
        : kind === 'rename'
          ? doc!.name
          : kind === 'example'
            ? 'Sample ' + noun
            : 'Untitled ' + noun,
    );
    show(kind);
  }
  return (
    <>
      <header className="appbar">
        <button className="brand" onClick={library}>
          <Mark />
          {appName}
        </button>
        <span className="divider" />
        <button className="projectName" onClick={library}>
          <span>{doc.name}</span>
          <ChevronDown size={14} />
        </button>
        <Tool
          icon={Pencil}
          label="Rename"
          onClick={() => prompt('rename')}
        />
        <span className="save">
          {status === 'Saved' && <Check size={13} />}
          {status}
        </span>
        <i className="spacer" />
        <Tool
          icon={Undo2}
          label="Undo"
          disabled={!canUndo}
          onClick={() => ws.travel(true)}
        />
        <Tool
          icon={Redo2}
          label="Redo"
          disabled={!canRedo}
          onClick={() => ws.travel(false)}
        />
        <Tool icon={History} label="Version history" onClick={history} />
        <span className="divider" />
        <Tool
          icon={PanelLeft}
          label="Toggle sidebar"
          active={prefs.sidebar}
          onClick={() => ws.configure({ sidebar: !prefs.sidebar })}
        />
        <Tool icon={FolderOpen} label="Library" onClick={library}>
          Library
        </Tool>
        <Tool
          icon={Plus}
          label={'New ' + noun}
          className="primary"
          onClick={() => prompt('blank')}
        >
          New {noun}
        </Tool>
      </header>
      {error && (
        <div className="warning">
          {error}
          <button onClick={() => prompt('copy')}>Save a copy</button>
          <button onClick={() => void ws.flush().catch(() => {})}>
            Retry
          </button>
        </div>
      )}
      <Editor key={doc.id} doc={doc} sidebar={prefs.sidebar} />
      {mode === 'library' && (
        <Dialog title={appName + ' library'} close={close}>
          <div className="row">
            <input
              className="expand"
              placeholder={'Find a ' + noun}
              autoFocus
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Sort"
              value={prefs.order}
              onChange={(e) =>
                ws.configure({
                  order: e.target.value as Settings['order'],
                })
              }
            >
              <option value="recent">Last edited</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Name</option>
            </select>
          </div>
          <div className="records">
            {sortEntries(entries, prefs, query).map((item) => (
              <div
                className={
                  'record ' + (item.id === doc.id ? 'current' : '')
                }
                key={item.id}
              >
                <Tool
                  label="Pin"
                  icon={Star}
                  active={item.pinned}
                  onClick={() => ws.pin(item)}
                />
                <button
                  disabled={busy}
                  className="entry"
                  onClick={() => finish(ws.open(item.id))}
                >
                  <b>{item.name}</b>
                  <small>
                    {date(item.updated)} · v{item.revision}
                  </small>
                </button>
                <Tool
                  icon={Trash2}
                  label={'Delete ' + item.name}
                  onClick={() => {
                    setRow(item);
                    show('delete');
                  }}
                />
              </div>
            ))}
            {!sortEntries(entries, prefs, query).length && (
              <p>No results</p>
            )}
          </div>
          <div className="row wrap">
            <Tool
              icon={Copy}
              label="Copy current"
              onClick={() => prompt('copy')}
            >
              Copy current
            </Tool>
            <Tool
              icon={FilePlus2}
              label="Create example"
              onClick={() => prompt('example')}
            >
              Example
            </Tool>
            <Tool
              icon={Download}
              label="Back up current"
              onClick={ws.backup}
            >
              Backup
            </Tool>
            <Tool
              icon={Upload}
              label="Import backup"
              onClick={() => file.current?.click()}
            >
              Import
            </Tool>
            <input
              hidden
              type="file"
              accept=".json"
              ref={file}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void finish(ws.load(f));
                e.target.value = '';
              }}
            />
          </div>
        </Dialog>
      )}
      {mode === 'history' && (
        <Dialog title="Version history" close={close}>
          <p>
            Restoring creates a new revision. The last 20 saves are
            available.
          </p>
          <div className="records">
            {!versions.length && (
              <p>Make an edit to start your history.</p>
            )}
            {versions.map((s) => (
              <div className="record" key={s.revision}>
                <b>v{s.revision}</b>
                <span className="expand">
                  {s.name}
                  <br />
                  <small>{date(s.updated)}</small>
                </span>
                <Tool
                  icon={RotateCcw}
                  label="Restore"
                  onClick={() => finish(ws.restore(s.revision))}
                >
                  Restore
                </Tool>
              </div>
            ))}
          </div>
        </Dialog>
      )}
      {mode === 'delete' && row && (
        <Dialog title={'Delete ' + noun + '?'} close={close}>
          <p>Remove “{row.name}” and its saved versions permanently?</p>
          <div className="row">
            <button onClick={close}>Cancel</button>
            <button
              className="danger"
              onClick={() => finish(ws.remove(row))}
            >
              Delete
            </button>
          </div>
        </Dialog>
      )}
      {(mode === 'blank' ||
        mode === 'copy' ||
        mode === 'rename' ||
        mode === 'example') && (
        <Dialog
          title={
            {
              blank: 'New',
              copy: 'Duplicate',
              rename: 'Rename',
              example: 'Example',
            }[mode] +
            ' ' +
            noun
          }
          close={close}
        >
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim())
                finish(
                  mode === 'rename'
                    ? ws.rename(name.trim())
                    : ws.create(name.trim(), mode),
                );
            }}
          >
            <input
              autoFocus
              onFocus={(e) => e.target.select()}
              maxLength={80}
              required
              className="expand"
              aria-label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button disabled={busy || !name.trim()} className="primary">
              Save
            </button>
          </form>
        </Dialog>
      )}
      {notice && <output>{notice}</output>}
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
void ws.begin();
