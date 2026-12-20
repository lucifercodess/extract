import type { Express } from 'express';
import { Store } from './store';
import { editable, ext, mime, safePath } from '../src/domain';
export function mount(app: Express, store: Store) {
  app.get('/api/preview/:id/:revision/*file', (req, res) => {
    const { id, revision, file } = req.params;
    const path = Array.isArray(file) ? file.join('/') : String(file);
    if (!/^[0-9]+$/.test(String(revision)) || !safePath(path))
      return res.sendStatus(404);
    const doc = store.get(id);
    const page = doc.design.files.find((item) => item.path === path);
    if (!page) return res.sendStatus(404);
    const base =
      req.protocol +
      '://' +
      req.get('host') +
      '/api/preview/' +
      id +
      '/' +
      revision +
      '/';
    res.setHeader(
      'Content-Security-Policy',
      `sandbox; default-src 'none'; style-src 'unsafe-inline' ${base}; img-src data: ${base}; font-src data: ${base}; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`,
    );
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.type(mime[ext(path)]);
    res.send(
      editable(path) ? page.content : Buffer.from(page.content, 'base64'),
    );
  });
}
