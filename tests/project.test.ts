import { describe, it, expect } from 'vitest';
import {
  example,
  safePath,
  changeFiles,
  updateDevice,
  fitted,
  designSchema,
  previewPath,
} from '../src/domain';
import { mergeFiles, folderTree } from '../src/files';
import {
  searchFiles,
  cssReferences,
  relativePath,
  resolveLink,
} from '../src/links';
describe('static project workspace', () => {
  it('accepts relative files and rejects traversal and executable files', () => {
    expect(safePath('art/flower 2.svg')).toBe(true);
    for (const path of [
      '/absolute.html',
      'foo/../x.css',
      'a.js',
      'a/./b.html',
      '../a.svg',
      'a%2fb.css',
    ])
      expect(safePath(path)).toBe(false);
    expect(previewPath('id', 4, 'x/y z.jpg')).toBe(
      '/api/preview/id/4/x/y%20z.jpg',
    );
  });
  it('requires at least one page and valid bookmarks', () => {
    const p = example().design;
    expect(() => changeFiles(p, p.files.slice(1))).toThrow();
    expect(
      designSchema.safeParse({
        ...p,
        bookmarks: [{ ...p.views[0], path: 'absent.html', name: 'View' }],
      }).success,
    ).toBe(false);
  });
  it('maintains both view paths after renaming a page', () => {
    const p = example().design;
    const next = changeFiles(
      p,
      p.files.map((f) =>
        f.path === 'index.html' ? { ...f, path: 'home.html' } : f,
      ),
      ['index.html', 'home.html'],
    );
    expect(next.views.map((v) => v.path)).toEqual([
      'home.html',
      'home.html',
    ]);
  });
  it('links navigation but keeps independent device sizes', () => {
    const p = example().design;
    const next = updateDevice(p, 0, { width: 450, path: 'other.html' });
    expect(next.views[1].path).toBe('other.html');
    expect(next.views[1].width).toBe(390);
    expect(
      updateDevice({ ...p, link: false }, 0, { path: 'other.html' })
        .views[1].path,
    ).toBe('index.html');
  });
  it('fits without upscaling', () => {
    const view = example().design.views[0];
    expect(fitted(1600, 1080, view)).toBe(1);
    expect(fitted(692, 466, view)).toBe(0.5);
  });
  it('computes relative paths and resolves query strings', () => {
    const target = 'assets/a b.png';
    const path = relativePath('pages/one.html', target);
    expect(path).toBe('../assets/a%20b.png');
    expect(
      resolveLink('pages/one.html', path + '?v=2', new Set([target])),
    ).toEqual({ reason: 'OK', target });
    expect(
      resolveLink('a.html', '../private.txt', new Set()).reason,
    ).toBe('Invalid');
  });
  it('searches literal special characters', () => {
    const files = [{ path: 'a.css', content: 'a.b\na+b' }];
    expect(searchFiles(files, 'a+b', false, false)[0].offset).toBe(4);
    expect(searchFiles(files, 'A.B', true, false)).toHaveLength(0);
  });
  it('merges files by path and groups descendants', () => {
    const { files } = example().design;
    const next = mergeFiles(files, [
      { path: 'style.css', content: 'body{}' },
    ]);
    expect(next).toHaveLength(files.length);
    expect(folderTree(next).folders[0][0]).toBe('assets');
    expect(
      cssReferences('/*url(b)*/ a{background:url("flower.svg")}')[0].url,
    ).toBe('flower.svg');
  });
});
