import { Review } from './Review';
import { useState, useRef, type ChangeEvent } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FileCode2,
  FileText,
  Image as ImageIcon,
  FolderInput,
  FilePlus2,
  Upload,
  Code2,
  Download,
  Trash2,
  Pencil,
  Search,
  Info,
  ExternalLink,
  CheckCircle2,
  TriangleAlert,
} from 'lucide-react';
import { Dialog, Tool } from './ui';
import { folderTree, fileBlob, mergeFiles, importFiles } from './files';
import {
  changeFiles,
  previewPath,
  ext,
  editable,
  safePath,
  fileSize,
  formatSize,
  isPage,
  mime,
  type Resource,
  type Project,
} from './domain';
import { workspace as ws, message, download } from './workspace';
import type { Document } from './contracts';
type SideProps = {
  doc: Document;
  active: string;
  open: (path: string) => void;
};
type TreeProps = {
  dir: string;
  files: Resource[];
  selected: string;
  choose: (file: Resource) => void;
  forceOpen: boolean;
};
function Tree({ dir, files, selected, choose, forceOpen }: TreeProps) {
  const [closed, toggle] = useState<string[]>([]);
  const { folders, leaves } = folderTree(files, dir);
  return (
    <div className="tree">
      {leaves.map((f) => {
        const Icon = isPage(f.path)
          ? FileCode2
          : ext(f.path) === 'css'
            ? Code2
            : editable(f.path) && ext(f.path) !== 'svg'
              ? FileText
              : ImageIcon;
        return (
          <button
            key={f.path}
            title={f.path}
            aria-pressed={selected === f.path}
            onClick={() => choose(f)}
          >
            <Icon
              className={
                isPage(f.path)
                  ? 'html'
                  : ext(f.path) === 'css'
                    ? 'css'
                    : 'asset'
              }
              size={15}
            />
            <span className="clip">{f.path.slice(dir.length)}</span>
          </button>
        );
      })}
      {folders.map(([name, children]) => {
        const collapsed = !forceOpen && closed.includes(name);
        return (
          <div key={name}>
            <button
              aria-expanded={!collapsed}
              onClick={() =>
                toggle(
                  collapsed
                    ? closed.filter((x) => x !== name)
                    : [...closed, name],
                )
              }
            >
              {collapsed ? (
                <ChevronRight size={13} />
              ) : (
                <ChevronDown size={13} />
              )}
              <Folder size={15} />
              {name}
              <i className="spacer" />
              <small>{children.length}</small>
            </button>
            {!collapsed && (
              <Tree
                dir={dir + name + '/'}
                files={children}
                selected={selected}
                choose={choose}
                forceOpen={forceOpen}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
type Pending = {
  entries: Resource[];
  skipped: string[];
  replace: boolean;
};
type Action =
  | 'source'
  | 'rename'
  | 'remove'
  | 'create'
  | 'stats'
  | 'import'
  | '';
export function Assets({ doc, active, open }: SideProps) {
  const p = doc.design;
  const [path, pick] = useState(active);
  const [filter, search] = useState('');
  const [category, setCategory] = useState('all');
  const [draft, setDraft] = useState('');
  const [name, setName] = useState('');
  const [error, fail] = useState('');
  const [mode, show] = useState<Action>('');
  const [pending, setPending] = useState<Pending>();
  const [reading, setReading] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const file = p.files.find((f) => f.path === path) ?? p.files[0];
  const total = p.files.reduce((a, f) => a + fileSize(f), 0);
  const filtered = p.files.filter((f) => {
    if (!f.path.toLowerCase().includes(filter.toLowerCase()))
      return false;
    if (category === 'pages') return isPage(f.path);
    if (category === 'styles') return ext(f.path) === 'css';
    if (category === 'media')
      return !isPage(f.path) && !['css', 'txt'].includes(ext(f.path));
    return true;
  });
  function action(value: Action) {
    show(value);
    fail('');
    setDraft(file.content);
    setName(value === 'create' ? '' : file.path);
  }
  function close() {
    show('');
    fail('');
  }
  function apply(
    files: Resource[],
    next: string,
    rename?: [string, string],
  ) {
    try {
      const design = changeFiles(p, files, rename);
      ws.edit(design);
      pick(next);
      close();
    } catch (e) {
      fail(message(e));
    }
  }
  async function read(
    e: ChangeEvent<HTMLInputElement>,
    replace: boolean,
  ) {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!selected.length) return;
    setReading(true);
    try {
      const result = await importFiles(selected);
      setPending({ ...result, replace });
      action('import');
    } catch (e) {
      ws.notify(message(e));
    } finally {
      setReading(false);
    }
  }
  function savePath() {
    const next = name.trim();
    if (!safePath(next))
      return fail(
        'Use letters, numbers, underscores, hyphens and a supported extension. Example: pages/about.html',
      );
    if (p.files.some((f) => f.path === next))
      return fail('This file already exists.');
    if (mode === 'create') {
      if (!editable(next)) return fail('Use upload for binary assets.');
      apply(
        [
          ...p.files,
          {
            path: next,
            content: isPage(next)
              ? '<!doctype html><html><body><h1>New page</h1></body></html>'
              : '',
          },
        ],
        next,
      );
    } else {
      if (ext(file.path) !== ext(next))
        return fail('Keep the existing file extension.');
      apply(
        p.files.map((f) => (f === file ? { ...f, path: next } : f)),
        next,
        [file.path, next],
      );
    }
  }
  function confirmImport(data: Pending) {
    const next = data.replace
      ? data.entries
      : mergeFiles(p.files, data.entries);
    apply(next, next.find((f) => isPage(f.path))?.path || next[0].path);
  }
  const duplicates =
    pending?.entries.filter((f) =>
      p.files.some((old) => old.path === f.path),
    ) ?? [];
  return (
    <aside className="assets">
      <div className="row">
        <h3>Project files</h3>
        <i className="spacer" />
        <Tool
          icon={FilePlus2}
          label="Create file"
          onClick={() => action('create')}
        />
        <Tool
          icon={Upload}
          label="Add files"
          disabled={reading}
          onClick={() => upload.current?.click()}
        />
      </div>
      <input
        ref={upload}
        type="file"
        multiple
        hidden
        onChange={(e) => read(e, false)}
      />
      <input
        ref={(node) => {
          folder.current = node;
          node?.setAttribute('webkitdirectory', '');
        }}
        type="file"
        multiple
        hidden
        onChange={(e) => read(e, true)}
      />
      <div className="search">
        <Search size={14} />
        <input
          placeholder="Find files"
          aria-label="Find files"
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="row filters">
        {['all', 'pages', 'styles', 'media'].map((value) => (
          <button
            key={value}
            aria-pressed={category === value}
            onClick={() => setCategory(value)}
          >
            {value}
          </button>
        ))}
      </div>
      <div className="treeArea">
        <Tree
          dir=""
          selected={file.path}
          files={filtered}
          choose={(f) => {
            pick(f.path);
            if (isPage(f.path)) open(f.path);
          }}
          forceOpen={!!filter}
        />
        {!filtered.length && <p>No files match your search.</p>}
      </div>
      <div className="fileInfo">
        <b className="clip">{file.path}</b>
        <small>
          {ext(file.path).toUpperCase()} · {formatSize(fileSize(file))}
        </small>
        {mime[ext(file.path)].startsWith('image/') && (
          <img
            alt={file.path}
            src={previewPath(doc.id, doc.revision, file.path)}
          />
        )}
        <div className="row">
          {editable(file.path) && (
            <Tool
              icon={Code2}
              label="Edit source"
              onClick={() => action('source')}
            >
              Edit
            </Tool>
          )}
          {isPage(file.path) && (
            <Tool
              icon={ExternalLink}
              label="Show page"
              onClick={() => open(file.path)}
            />
          )}
          <Tool
            icon={Pencil}
            label="Rename file"
            onClick={() => action('rename')}
          />
          <Tool
            icon={Download}
            label="Download file"
            onClick={() =>
              download(fileBlob(file), file.path.split('/').at(-1)!)
            }
          />
          <Tool
            icon={Trash2}
            label="Remove file"
            onClick={() => action('remove')}
          />
        </div>
      </div>
      <div className="assetBottom">
        <Review
          files={p.files}
          path={file.path}
          jump={(hit) => {
            const resource = p.files.find((f) => f.path === hit.source);
            if (!resource) return;
            pick(hit.source);
            setDraft(resource.content);
            fail('');
            show('source');
            requestAnimationFrame(() => {
              const editor =
                document.querySelector<HTMLTextAreaElement>(
                  'textarea.code',
                );
              if (!editor) return;
              editor.focus();
              editor.setSelectionRange(
                hit.offset,
                hit.offset + hit.length,
              );
              const line = resource.content
                .slice(0, hit.offset)
                .split('\n').length;
              editor.scrollTop = Math.max(0, (line - 4) * 22);
            });
          }}
        />
        <button
          className="wide outline"
          disabled={reading}
          onClick={() => folder.current?.click()}
        >
          <FolderInput size={15} />
          {reading ? 'Reading…' : 'Import folder'}
        </button>
        <button className="wide" onClick={() => action('stats')}>
          <Info size={14} />
          {p.files.length} files · {formatSize(total)}
        </button>
      </div>
      {mode && (
        <Dialog
          title={
            {
              source: 'Edit source',
              rename: 'Rename file',
              create: 'Create file',
              remove: 'Remove file?',
              stats: 'Project details',
              import: 'Review import',
            }[mode]
          }
          close={close}
        >
          {mode === 'source' && (
            <>
              <p>{file.path}</p>
              <textarea
                className="code"
                aria-label="Source"
                spellCheck={false}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const input = e.currentTarget;
                    const start = input.selectionStart;
                    setDraft(
                      draft.slice(0, start) +
                        '  ' +
                        draft.slice(input.selectionEnd),
                    );
                    requestAnimationFrame(() =>
                      input.setSelectionRange(start + 2, start + 2),
                    );
                  }
                }}
              />
              <div className="row">
                <small>{draft.split('\n').length} lines</small>
                <i className="spacer" />
                <button
                  className="primary"
                  onClick={() =>
                    apply(
                      p.files.map((f) =>
                        f === file ? { ...f, content: draft } : f,
                      ),
                      file.path,
                    )
                  }
                >
                  Save file
                </button>
              </div>
            </>
          )}
          {(mode === 'create' || mode === 'rename') && (
            <>
              <p>
                {mode === 'create'
                  ? 'Create a local HTML, CSS, SVG or text file.'
                  : 'Relative links inside other files will need updating.'}
              </p>
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  savePath();
                }}
              >
                <input
                  className="expand"
                  aria-label="File path"
                  placeholder="pages/about.html"
                  autoFocus
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <button className="primary">Save</button>
              </form>
            </>
          )}
          {mode === 'remove' && (
            <>
              <p>Remove {file.path}? Pages using this file may change.</p>
              <button
                className="danger"
                onClick={() =>
                  apply(
                    p.files.filter((f) => f !== file),
                    '',
                  )
                }
              >
                Remove
              </button>
            </>
          )}
          {mode === 'import' && pending && (
            <>
              <p>
                {pending.entries.length} supported files. Scripts and
                unsupported files are skipped. Previews use local relative
                links.
              </p>
              <label className="row">
                <input
                  type="checkbox"
                  checked={pending.replace}
                  onChange={(e) =>
                    setPending({ ...pending, replace: e.target.checked })
                  }
                />
                Replace all project files
              </label>
              {!pending.replace && duplicates.length > 0 && (
                <p>
                  {duplicates.length} matching files will be overwritten.
                </p>
              )}
              <div className="records">
                {pending.entries.map((f) => (
                  <div className="record" key={f.path}>
                    <CheckCircle2 size={14} />
                    <span className="expand">{f.path}</span>
                    {formatSize(fileSize(f))}
                  </div>
                ))}
                {pending.skipped.slice(0, 20).map((path) => (
                  <div className="record" key={path}>
                    <TriangleAlert size={14} />
                    Skipped {path}
                  </div>
                ))}
              </div>
              <button
                className="primary"
                onClick={() => confirmImport(pending)}
              >
                Import files
              </button>
            </>
          )}
          {mode === 'stats' && <Details project={p} />}
          {error && (
            <p role="alert" className="warning">
              {error}
            </p>
          )}
        </Dialog>
      )}
    </aside>
  );
}
function Details({ project }: { project: Project }) {
  const files = [...project.files].sort(
    (a, b) => fileSize(b) - fileSize(a),
  );
  const total = files.reduce((sum, file) => sum + fileSize(file), 0);
  return (
    <>
      <p>
        {files.length} files · {formatSize(total)} of source content.
        Binary assets use extra space in the 12 MB project limit.
      </p>
      <div className="records">
        {files.map((f) => (
          <div key={f.path} className="storage">
            <div className="row">
              <span className="expand">{f.path}</span>
              {formatSize(fileSize(f))}
            </div>
            <progress max={total || 1} value={fileSize(f)} />
          </div>
        ))}
      </div>
      <p>
        Static files only. JavaScript, form submissions and remote
        resources are disabled inside the preview.
      </p>
    </>
  );
}
