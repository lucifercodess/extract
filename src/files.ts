import { safePath, editable, ext, mime, type Resource } from './domain';
export function folderTree(files: Resource[], dir = '') {
  const children = new Map<string, Resource[]>();
  const leaves: Resource[] = [];
  for (const file of files) {
    const relative = file.path.slice(dir.length);
    const idx = relative.indexOf('/');
    if (idx < 0) leaves.push(file);
    else {
      const key = relative.slice(0, idx);
      const list = children.get(key) ?? [];
      list.push(file);
      children.set(key, list);
    }
  }
  return {
    folders: [...children.entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    ),
    leaves: leaves.sort((a, b) => a.path.localeCompare(b.path)),
  };
}
export function mergeFiles(old: Resource[], incoming: Resource[]) {
  const map = new Map(old.map((file) => [file.path, file]));
  for (const file of incoming) map.set(file.path, file);
  return [...map.values()];
}
async function read(file: File) {
  if (editable(file.name)) return file.text();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(Error('Could not read ' + file.name));
    reader.readAsDataURL(file);
  });
}
export async function importFiles(selection: File[]) {
  const entries: Resource[] = [];
  const skipped: string[] = [];
  let total = 0;
  for (const file of selection) {
    const path = file.webkitRelativePath
      ? file.webkitRelativePath.split('/').slice(1).join('/')
      : file.name;
    if (!safePath(path) || path.split('/').includes('node_modules')) {
      skipped.push(path);
      continue;
    }
    if (file.size > 4400000) throw Error(path + ' is larger than 4.4 MB');
    total += file.size;
    if (total > 12000000 || entries.length >= 160)
      throw Error('Select up to 12 MB and 160 files');
    entries.push({ path, content: await read(file) });
  }
  if (!entries.length)
    throw Error(
      'No supported files. Choose HTML, CSS, text, images or fonts.',
    );
  return { entries, skipped };
}
export function fileBlob(file: Resource) {
  const content = editable(file.path)
    ? file.content
    : Uint8Array.from(atob(file.content), (c) => c.charCodeAt(0));
  return new Blob([content], { type: mime[ext(file.path)] });
}
