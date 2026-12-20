import { z } from 'zod';
import { sampleFiles } from './sample';
export const appName = 'Extract',
  noun = 'project',
  port = 4210;
export const mime: Record<string, string> = {
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  txt: 'text/plain',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ico: 'image/x-icon',
  avif: 'image/avif',
};
export function ext(path: string) {
  return path.toLowerCase().split('.').at(-1) ?? '';
}
export const editable = (path: string) =>
  ['html', 'htm', 'css', 'txt', 'svg'].includes(ext(path));
export const isPage = (path: string) =>
  ['html', 'htm'].includes(ext(path));
export function safePath(path: string) {
  return (
    path.length <= 180 &&
    path
      .split('/')
      .every(
        (part) =>
          /^[a-zA-Z0-9_][a-zA-Z0-9_. -]*$/.test(part) &&
          !part.endsWith(' '),
      ) &&
    Object.hasOwn(mime, ext(path))
  );
}
export const resource = z.object({
  path: z.string().refine(safePath, 'Invalid file name or format'),
  content: z.string().max(6000000),
});
export type Resource = z.infer<typeof resource>;
export const device = z.object({
  width: z.number().int().min(240).max(2560),
  height: z.number().int().min(240).max(2560),
  scale: z.number().min(0).max(2),
  path: z.string(),
});
export type Device = z.infer<typeof device>;
export const designSchema = z
  .object({
    files: z.array(resource).min(1).max(160),
    views: z.tuple([device, device]),
    split: z.boolean(),
    layout: z.enum(['horizontal', 'vertical']),
    link: z.boolean(),
    background: z.enum(['paper', 'dark', 'plain']),
    frames: z.boolean(),
    bookmarks: z
      .array(device.extend({ name: z.string().min(1).max(50) }))
      .max(20),
  })
  .superRefine((data, ctx) => {
    const paths = new Set<string>();
    const issue = (message: string) =>
      ctx.addIssue({ code: 'custom', message });
    let bytes = 0;
    for (const f of data.files) {
      if (paths.has(f.path)) issue('File names must be unique');
      paths.add(f.path);
      bytes += new TextEncoder().encode(f.content).length;
      if (!editable(f.path) && !/^[A-Za-z0-9+/]*={0,2}$/.test(f.content))
        issue('Invalid binary data');
    }
    if (bytes > 12000000) issue('Project exceeds 12 MB');
    for (const d of [...data.views, ...data.bookmarks])
      if (!paths.has(d.path) || !isPage(d.path))
        issue('Choose an existing HTML page');
  });
export type Project = z.infer<typeof designSchema>;
export const presets = [
  { name: 'Desktop', width: 1440, height: 900 },
  { name: 'Laptop', width: 1280, height: 800 },
  { name: 'Tablet', width: 768, height: 1024 },
  { name: 'Phone', width: 390, height: 844 },
  { name: 'Compact', width: 320, height: 640 },
];
export function start(files: Resource[]): Project {
  const path =
    files.find((f) => f.path === 'index.html')?.path ??
    files.find((f) => isPage(f.path))?.path ??
    '';
  return designSchema.parse({
    files,
    views: [
      { width: 1280, height: 800, path, scale: 0 },
      { width: 390, height: 844, path, scale: 0 },
    ],
    split: false,
    layout: 'horizontal',
    link: true,
    background: 'paper',
    frames: true,
    bookmarks: [],
  });
}
export const example = () => ({
  name: 'Fieldwork Studio',
  design: start(sampleFiles),
  pinned: false,
});
export const blank = () => ({
  name: 'Untitled project',
  design: start([
    {
      path: 'index.html',
      content:
        '<!doctype html><html><head><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="style.css"></head><body><h1>New page</h1><p>Edit index.html or import a local folder.</p></body></html>',
    },
    {
      path: 'style.css',
      content:
        'body { font: 20px system-ui; margin: 10vw; color: #243345; }',
    },
  ]),
  pinned: false,
});
export function changeFiles(
  project: Project,
  files: Resource[],
  rename?: [string, string],
) {
  const pages = files.filter((f) => isPage(f.path));
  if (!pages.length) throw Error('Keep at least one HTML page.');
  function remap<T extends Device>(d: T) {
    const path = rename && d.path === rename[0] ? rename[1] : d.path;
    return {
      ...d,
      path: pages.some((f) => f.path === path) ? path : pages[0].path,
    };
  }
  return designSchema.parse({
    ...project,
    files,
    views: project.views.map(remap),
    bookmarks: project.bookmarks.map(remap),
  });
}
export function updateDevice(
  p: Project,
  index: number,
  delta: Partial<Device>,
): Project {
  const views: [Device, Device] = [...p.views];
  views[index] = { ...views[index], ...delta };
  if (p.link && delta.path)
    views[1 - index] = { ...views[1 - index], path: delta.path };
  return { ...p, views };
}
export function fitted(w: number, h: number, device: Device) {
  return Math.max(
    0.03,
    Math.min(1, (w - 52) / device.width, (h - 66) / device.height),
  );
}
export function fileSize(f: Resource) {
  return editable(f.path)
    ? new TextEncoder().encode(f.content).length
    : Math.floor(f.content.length * 0.75) -
        (f.content.endsWith('==') ? 2 : f.content.endsWith('=') ? 1 : 0);
}
export function formatSize(n: number) {
  return n < 1024
    ? n + ' B'
    : n < 1048576
      ? (n / 1024).toFixed(1) + ' KB'
      : (n / 1048576).toFixed(1) + ' MB';
}
export function previewPath(id: string, rev: number, path: string) {
  return (
    '/api/preview/' +
    id +
    '/' +
    rev +
    '/' +
    path.split('/').map(encodeURIComponent).join('/')
  );
}
