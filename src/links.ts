import { editable, isPage, ext, type Resource } from './domain';
export type Result = {
  source: string;
  label: string;
  context: string;
  offset: number;
  length: number;
};
type Reference = { url: string; kind: string };
export type Issue = Result & {
  reason:
    | 'Missing'
    | 'External'
    | 'Blocked'
    | 'Root path'
    | 'Invalid'
    | 'OK';
  target?: string;
};
export function searchFiles(
  files: Resource[],
  query: string,
  exact: boolean,
  words: boolean,
  limit = 300,
) {
  const hits: Result[] = [];
  if (!query) return hits;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    words ? '\\b' + escaped + '\\b' : escaped,
    exact ? 'g' : 'gi',
  );
  for (const file of files) {
    if (!editable(file.path)) continue;
    let offset = 0,
      lineNumber = 0;
    for (const line of file.content.split('\n')) {
      lineNumber++;
      for (const match of line.matchAll(pattern)) {
        const at = match.index!;
        hits.push({
          source: file.path,
          offset: offset + at,
          length: match[0].length,
          label: 'Line ' + lineNumber + ' · col ' + (at + 1),
          context: line
            .slice(Math.max(0, at - 42), at + query.length + 58)
            .trim(),
        });
        if (hits.length >= limit) return hits;
      }
      offset += line.length + 1;
    }
  }
  return hits;
}
export function resolveLink(
  from: string,
  url: string,
  paths: Set<string>,
): Pick<Issue, 'reason' | 'target'> {
  const value = url.trim();
  if (!value || value.startsWith('#') || value.startsWith('data:'))
    return { reason: 'OK' };
  if (/^(https?:|\/\/)/i.test(value)) return { reason: 'External' };
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return { reason: 'Blocked' };
  if (value.startsWith('/')) return { reason: 'Root path' };
  const parts = from.split('/').slice(0, -1);
  try {
    const relative = decodeURIComponent(value.split(/[?#]/)[0]);
    if (!relative) return { reason: 'OK' };
    for (const part of relative.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') {
        if (!parts.length) return { reason: 'Invalid' };
        parts.pop();
      } else parts.push(part);
    }
    const target = parts.join('/');
    return { target, reason: paths.has(target) ? 'OK' : 'Missing' };
  } catch {
    return { reason: 'Invalid' };
  }
}
export function cssReferences(content: string) {
  const result: Reference[] = [];
  const clean = content.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of clean.matchAll(
    /url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi,
  )) {
    result.push({ url: match[2].trim(), kind: 'CSS url' });
  }
  for (const match of clean.matchAll(/@import\s+["']([^'"]+)["']/gi)) {
    result.push({ url: match[1], kind: 'CSS import' });
  }
  return result;
}
function markupReferences(file: Resource) {
  const template = document.createElement('template');
  template.innerHTML = file.content;
  const refs: Reference[] = [];
  for (const element of template.content.querySelectorAll('*')) {
    for (const attr of [
      'href',
      'src',
      'poster',
      'action',
      'xlink:href',
    ]) {
      const value = element.getAttribute(attr);
      if (value)
        refs.push({ url: value, kind: element.localName + ' ' + attr });
    }
    const inline = element.getAttribute('style');
    if (inline) refs.push(...cssReferences(inline));
    if (element.localName === 'style')
      refs.push(...cssReferences(element.textContent || ''));
  }
  return refs;
}
export function inspectFiles(files: Resource[]) {
  const paths = new Set(files.map((f) => f.path));
  const issues: Issue[] = [];
  for (const file of files) {
    const type = ext(file.path);
    const refs =
      isPage(file.path) || type === 'svg'
        ? markupReferences(file)
        : type === 'css'
          ? cssReferences(file.content)
          : [];
    const seen = new Set<string>();
    for (const { kind, url } of refs) {
      if (seen.has(url) || url.startsWith('data:') || url.startsWith('#'))
        continue;
      seen.add(url);
      const offset = file.content.indexOf(url);
      const result = resolveLink(file.path, url, paths);
      issues.push({
        ...result,
        source: file.path,
        context: url,
        label: kind,
        offset: Math.max(offset, 0),
        length: url.length,
      });
    }
  }
  return issues;
}
export function relativePath(from: string, to: string) {
  const dir = from.split('/').slice(0, -1);
  const path = to.split('/');
  while (dir.length && path.length > 1 && dir[0] === path[0]) {
    dir.shift();
    path.shift();
  }
  return (
    '../'.repeat(dir.length) + path.map(encodeURIComponent).join('/')
  );
}
export function usageReport(files: Resource[], issues: Issue[]) {
  const map = new Map<string, string[]>();
  for (const file of files) map.set(file.path, []);
  for (const issue of issues) {
    if (!issue.target || issue.reason !== 'OK') continue;
    const refs = map.get(issue.target);
    if (refs && !refs.includes(issue.source)) refs.push(issue.source);
  }
  return files.map((f) => ({ file: f, refs: map.get(f.path) ?? [] }));
}
