import {
  useRef,
  useState,
  useLayoutEffect,
  type PointerEvent,
} from 'react';
import {
  GripVertical,
  GripHorizontal,
  RotateCw,
  Maximize,
  Minimize,
  Minus,
  Plus,
  Scaling,
  Monitor,
  Tablet,
  Smartphone,
} from 'lucide-react';
import { Tool } from './ui';
import type { Document } from './contracts';
import { fitted, isPage, previewPath, type Device } from './domain';
type Props = {
  doc: Document;
  index: number;
  active: boolean;
  activate: () => void;
  patch: (changes: Partial<Device>, key?: string) => void;
};
type Drag = {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  axis: 'x' | 'y' | 'both';
};
export function Viewport({ doc, index, active, activate, patch }: Props) {
  const p = doc.design,
    d = p.views[index];
  const root = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ w: 800, h: 560 });
  const [reload, reset] = useState(0);
  const [full, fullscreen] = useState(false);
  const [drag, start] = useState<Drag>();
  const [size, resize] = useState<{ width: number; height: number }>();
  const w = size?.width ?? d.width,
    h = size?.height ?? d.height;
  const z = drag?.z || d.scale || fitted(area.w, area.h, d);
  const zoom = (factor: number) =>
    patch(
      {
        scale: Math.max(
          0.1,
          Math.min(2, Math.round(z * factor * 100) / 100),
        ),
      },
      'zoom',
    );
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setArea({
        w: entry.contentRect.width,
        h: entry.contentRect.height,
      }),
    );
    observer.observe(container.current!);
    const change = () =>
      fullscreen(document.fullscreenElement === root.current);
    document.addEventListener('fullscreenchange', change);
    return () => {
      observer.disconnect();
      document.removeEventListener('fullscreenchange', change);
    };
  }, []);
  function begin(e: PointerEvent, axis: Drag['axis']) {
    activate();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    start({ axis, x: e.clientX, y: e.clientY, w, h, z });
  }
  function move(e: PointerEvent) {
    if (!drag) return;
    const limit = (n: number) =>
      Math.min(2560, Math.max(240, Math.round(n)));
    resize({
      width:
        drag.axis === 'y'
          ? drag.w
          : limit(drag.w + (2 * (e.clientX - drag.x)) / drag.z),
      height:
        drag.axis === 'x'
          ? drag.h
          : limit(drag.h + (2 * (e.clientY - drag.y)) / drag.z),
    });
  }
  function end() {
    if (size) patch(size);
    start(undefined);
    resize(undefined);
  }
  const DeviceIcon = w < 550 ? Smartphone : w < 1000 ? Tablet : Monitor;
  const signature = doc.design.files;
  const previous = useRef(signature);
  const token = useRef(doc.revision);
  if (previous.current !== signature) {
    previous.current = signature;
    token.current = doc.revision + 1;
  }
  const [saved, setSaved] = useState(doc.revision);
  useLayoutEffect(() => {
    if (doc.revision >= token.current) setSaved(token.current);
  }, [doc.revision]);
  return (
    <div
      ref={root}
      className={'viewport ' + (active ? 'focused ' : '') + p.background}
      onPointerDownCapture={activate}
    >
      <div className="viewTop">
        {p.split && (
          <button
            className="badge"
            aria-pressed={active}
            onClick={activate}
          >
            {index ? 'B' : 'A'}
          </button>
        )}
        <Tool
          icon={RotateCw}
          label="Refresh preview"
          onClick={() => reset(reload + 1)}
        />
        <select
          className="pageSelect"
          aria-label="Page"
          value={d.path}
          onChange={(e) => patch({ path: e.target.value })}
        >
          {p.files
            .filter((f) => isPage(f.path))
            .map((f) => (
              <option key={f.path}>{f.path}</option>
            ))}
        </select>
        <i className="spacer" />
        <Tool icon={Minus} label="Zoom out" onClick={() => zoom(0.8)} />
        <button title="Fit viewport" onClick={() => patch({ scale: 0 })}>
          {Math.round(z * 100)}%
        </button>
        <Tool icon={Plus} label="Zoom in" onClick={() => zoom(1.25)} />
        <Tool
          icon={full ? Minimize : Maximize}
          label="Fullscreen"
          onClick={() =>
            full
              ? document.exitFullscreen()
              : root.current?.requestFullscreen()
          }
        />
      </div>
      <div className="scrollArea" ref={container}>
        <div
          className="stageCenter"
          style={{
            width: Math.max(area.w, w * z + 50),
            height: Math.max(area.h, h * z + 64),
          }}
        >
          <div
            className={'screen ' + (p.frames ? 'framed' : '')}
            style={{ width: w * z, height: h * z }}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          >
            <div className="deviceLabel">
              <DeviceIcon size={13} />
              {w} × {h}
            </div>
            <div className="screenBody">
              <iframe
                sandbox=""
                title={'Preview ' + (index + 1)}
                key={reload + '-' + saved}
                src={previewPath(doc.id, saved, d.path)}
                style={{
                  width: w,
                  height: h,
                  transform: 'scale(' + z + ')',
                  pointerEvents: drag ? 'none' : 'auto',
                }}
                onFocus={activate}
              />
            </div>
            <button
              className="grip east"
              aria-label="Resize width"
              onPointerDown={(e) => begin(e, 'x')}
            >
              <GripVertical size={15} />
            </button>
            <button
              className="grip south"
              aria-label="Resize height"
              onPointerDown={(e) => begin(e, 'y')}
            >
              <GripHorizontal size={15} />
            </button>
            <button
              className="grip corner"
              aria-label="Resize both"
              onPointerDown={(e) => begin(e, 'both')}
            >
              <Scaling size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
