import { createServer as httpServer } from 'node:http';
import express, { type ErrorRequestHandler } from 'express';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { ZodError, z } from 'zod';
import { Store, Problem } from './store';
import { appName, port as defaultPort, example } from '../src/domain';
import { mount } from './routes';
const production = process.argv.includes('--production');
const port = Number(process.env.PORT || defaultPort);
const directory = resolve(process.env.DATA_DIR || '.data');
mkdirSync(directory, { recursive: true });
const store = new Store(resolve(directory, 'workspace.sqlite'));
if (!store.list().length) store.write(example());
const app = express();
const server = httpServer(app);
app.get('/favicon.ico', (_, res) => {
  res.status(204).end();
});
app.disable('x-powered-by');
app.use((req, res, next) => {
  if (!['localhost', '127.0.0.1'].includes(req.hostname))
    return res.sendStatus(403);
  const origin = req.get('origin');
  if (
    !['GET', 'HEAD'].includes(req.method) &&
    origin &&
    origin !== 'http://' + req.get('host')
  )
    return res.sendStatus(403);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.use('/api', express.json({ limit: '24mb' }));
app.use('/api', (_, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
const revision = z.coerce.number().int().positive();
app.get('/api/entries', (_, res) => {
  res.json(store.list());
});
app.post('/api/entries', (req, res) => {
  res.status(201).json(store.write(req.body));
});
app.get('/api/entries/:id', (req, res) => {
  res.json(store.get(req.params.id));
});
app.put('/api/entries/:id', (req, res) => {
  const result = store.write(
    req.body,
    req.params.id,
    revision.parse(req.body.revision),
  );
  res.json({ revision: result.revision, updated: result.updated });
});
app.delete('/api/entries/:id', (req, res) => {
  store.delete(req.params.id, revision.parse(req.query.revision));
  res.json({ ok: true });
});
app.get('/api/entries/:id/history', (req, res) => {
  res.json(store.history(req.params.id));
});
app.get('/api/entries/:id/history/:version', (req, res) => {
  res.json(store.get(req.params.id, revision.parse(req.params.version)));
});
app.get('/api/settings', (_, res) => {
  res.json(store.preferences());
});
app.put('/api/settings', (req, res) => {
  res.json(store.configure(req.body));
});
mount(app, store);
app.use('/api', (_, res) => {
  res.status(404).json({ message: 'Unknown API route' });
});
if (production) app.use(express.static('dist'));
else {
  const { createServer } = await import('vite');
  const vite = await createServer({
    server: {
      middlewareMode: true,
      hmr: { server },
      watch: { ignored: ['**/.data/**'] },
      fs: {
        deny: [
          '.env*',
          '*.pem',
          '**/.git/**',
          '**/.data/**',
          '**/*.sqlite*',
        ],
      },
    },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}
const fail: ErrorRequestHandler = (error, _, res, __) => {
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    res
      .status(400)
      .json({ message: issue.path.join('.') + ' ' + issue.message });
  } else if (error instanceof Problem)
    res.status(error.status).json({ message: error.message });
  else if (error.status === 413)
    res.status(413).json({ message: 'File exceeds the upload limit.' });
  else if (error.status === 400)
    res.status(400).json({ message: 'Invalid request data.' });
  else {
    console.error(error);
    res.status(500).json({ message: 'Unable to complete this request.' });
  }
};
app.use(fail);
server.listen(port, '127.0.0.1', () =>
  console.log(appName + ' • http://127.0.0.1:' + port),
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () =>
    server.close(() => {
      store.close();
      process.exit(0);
    }),
  );
