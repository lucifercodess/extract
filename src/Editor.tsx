import { useState } from 'react';
import {
  Monitor,
  Tablet,
  Smartphone,
  Laptop,
  ArrowLeftRight,
  Columns2,
  Rows2,
  Link2,
  Link2Off,
  RotateCcw,
  BookmarkPlus,
  Trash2,
  Settings2,
  Maximize2,
} from 'lucide-react';
import { workspace as ws } from './workspace';
import { Tool, Numeric, Dialog } from './ui';
import { Assets } from './Assets';
import { Viewport } from './Viewport';
import {
  presets,
  updateDevice,
  type Device,
  type Project,
} from './domain';
import type { Document } from './contracts';
export function Mark() {
  return (
    <svg viewBox="0 0 32 32">
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path
        d="M8 13V8H13M19 8H24V13M24 19V24H19M13 24H8V19"
        fill="none"
        stroke="white"
        strokeWidth="2.2"
      />
      <path d="M12 12L22 16L17 17L16 22Z" fill="white" />
    </svg>
  );
}
export function Editor({
  doc,
  sidebar,
}: {
  doc: Document;
  sidebar: boolean;
}) {
  const p = doc.design;
  const [cursor, select] = useState(0);
  const [controls, toggle] = useState(false);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [ratio, lock] = useState(false);
  const index = p.split ? cursor : 0;
  const view = p.views[index];
  const change = (changes: Partial<Project>) =>
    ws.edit({ ...p, ...changes });
  function patch(i: number, delta: Partial<Device>, key?: string) {
    ws.edit(updateDevice(p, i, delta), key);
  }
  function dimension(field: 'width' | 'height', n: number) {
    const delta: Partial<Device> = { [field]: n };
    if (ratio) {
      const other = field === 'width' ? 'height' : 'width';
      delta[other] = Math.min(
        2560,
        Math.max(240, Math.round((n * view[other]) / view[field])),
      );
    }
    patch(index, delta);
  }
  function split() {
    if (p.split && cursor === 1) {
      change({ split: false, views: [p.views[1], p.views[0]] });
    } else if (!p.split && p.link)
      change({
        split: true,
        views: [p.views[0], { ...p.views[1], path: p.views[0].path }],
      });
    else change({ split: !p.split });
    select(0);
  }
  function bookmark() {
    setName(view.width + ' × ' + view.height);
    setNaming(true);
  }
  function applyBookmark(i: number) {
    const { name, ...d } = p.bookmarks[i];
    patch(index, d);
  }
  const tools = [Monitor, Laptop, Tablet, Smartphone, Smartphone];
  return (
    <main className="extract">
      {sidebar && (
        <Assets
          doc={doc}
          active={view.path}
          open={(path) => patch(index, { path })}
        />
      )}
      <section className="preview">
        <div className="previewBar">
          <div className="presets">
            {presets.slice(0, 4).map(({ width, height, name }, i) => (
              <Tool
                key={name}
                icon={tools[i]}
                label={name}
                active={view.width === width && view.height === height}
                onClick={() => patch(index, { width, height, scale: 0 })}
              >
                <span>{name}</span>
              </Tool>
            ))}
          </div>
          <span className="divider" />
          <div className="dimensions">
            <Numeric
              label="Width"
              min={240}
              max={2560}
              value={view.width}
              onChange={(v) => dimension('width', v)}
            />
            <Tool
              icon={ArrowLeftRight}
              label="Rotate viewport"
              onClick={() =>
                patch(index, { width: view.height, height: view.width })
              }
            />
            <Numeric
              label="Height"
              min={240}
              max={2560}
              value={view.height}
              onChange={(v) => dimension('height', v)}
            />
          </div>
          <i className="spacer" />
          <Tool
            icon={Columns2}
            label="Split view"
            active={p.split}
            onClick={split}
          >
            Split view
          </Tool>
          <Tool
            icon={Settings2}
            label="View options"
            active={controls}
            onClick={() => toggle(!controls)}
          />
        </div>
        {p.split && (
          <div className="splitBar row">
            <small>Editing {index ? 'B' : 'A'}</small>
            <Tool
              icon={p.link ? Link2 : Link2Off}
              label="Link pages"
              active={p.link}
              onClick={() =>
                change({
                  link: !p.link,
                  views: p.link
                    ? p.views
                    : [
                        { ...p.views[0], path: view.path },
                        { ...p.views[1], path: view.path },
                      ],
                })
              }
            >
              {p.link ? 'Pages linked' : 'Independent'}
            </Tool>
            <Tool
              icon={p.layout === 'horizontal' ? Rows2 : Columns2}
              label="Swap orientation"
              onClick={() =>
                change({
                  layout:
                    p.layout === 'horizontal' ? 'vertical' : 'horizontal',
                })
              }
            >
              {p.layout === 'horizontal' ? 'Stack' : 'Side by side'}
            </Tool>
            <Tool
              icon={ArrowLeftRight}
              label="Swap panes"
              onClick={() => {
                change({ views: [p.views[1], p.views[0]] });
                select(1 - index);
              }}
            >
              Swap
            </Tool>
          </div>
        )}
        <div className={'views ' + p.layout}>
          {(p.split ? [0, 1] : [0]).map((i) => (
            <Viewport
              key={i}
              doc={doc}
              index={i}
              active={index === i}
              activate={() => select(i)}
              patch={(d, key) => patch(i, d, key)}
            />
          ))}
        </div>
        <footer className="row">
          <span className="dot" />
          Local preview <span className="divider" />
          <span className="clip">{view.path}</span>
          <i className="spacer" />
          <span>{view.scale ? 'Manual zoom' : 'Auto fit'}</span>
          <Tool
            icon={Maximize2}
            label="Fit view"
            onClick={() => patch(index, { scale: 0 })}
          >
            Fit
          </Tool>
        </footer>
      </section>
      {controls && (
        <aside className="options">
          <h2>View options</h2>
          <label className="row">
            <input
              type="checkbox"
              checked={ratio}
              onChange={() => lock(!ratio)}
            />
            Link dimension inputs
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={p.frames}
              onChange={() => change({ frames: !p.frames })}
            />
            Frame shadow
          </label>
          <label className="field">
            Workspace background
            <select
              value={p.background}
              onChange={(e) =>
                change({
                  background: e.target.value as Project['background'],
                })
              }
            >
              <option value="paper">Dotted paper</option>
              <option value="dark">Charcoal</option>
              <option value="plain">Solid gray</option>
            </select>
          </label>
          <h3>Saved views</h3>
          <p>Save the current page, size and zoom as a preset.</p>
          {p.bookmarks.map((item, i) => (
            <div className="row" key={i}>
              <button className="entry" onClick={() => applyBookmark(i)}>
                <b>{item.name}</b>
                <small>
                  {item.width} × {item.height}
                </small>
              </button>
              <Tool
                icon={Trash2}
                label="Delete preset"
                onClick={() =>
                  change({
                    bookmarks: p.bookmarks.filter((_, j) => i !== j),
                  })
                }
              />
            </div>
          ))}
          <Tool
            icon={BookmarkPlus}
            label="Save view"
            className="outline"
            disabled={p.bookmarks.length >= 20}
            onClick={bookmark}
          >
            Save view
          </Tool>
          <Tool
            icon={RotateCcw}
            label="Reset size"
            onClick={() =>
              patch(index, { width: 1280, height: 800, scale: 0 })
            }
          >
            Reset size
          </Tool>
        </aside>
      )}
      {naming && (
        <Dialog title="Save current view" close={() => setNaming(false)}>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              change({
                bookmarks: [
                  ...p.bookmarks,
                  { ...view, name: name.trim() },
                ],
              });
              setNaming(false);
            }}
          >
            <input
              className="expand"
              autoFocus
              required
              maxLength={50}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button className="primary">Save</button>
          </form>
        </Dialog>
      )}
    </main>
  );
}
