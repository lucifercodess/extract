# Extract

A local workbench for previewing static websites at different screen sizes. Open the sample Fieldwork Studio landing page or create a project from your own files.

## Start

Use Node.js 22.13 or newer with npm. Run `npm ci --no-audit --no-fund`, then `npm run dev`. Open http://127.0.0.1:4210 in Chrome. Dependency installation needs an npm registry, mirror or populated cache. The app itself can run offline.

## Try it

1. Choose Phone, then Split view. The A and B buttons choose which pane the size controls affect. Choose independent navigation to view different HTML pages.
2. Drag the dotted handles to resize a viewport. The zoom percentage button fits it to its pane. View options saves named configurations for the project.
3. Select index.html and choose Edit. Change the heading, save the file, and wait for Saved. Both panes refresh. Undo and redo work across files and workspace changes.
4. Use Search for project-wide text search. Links checks direct HTML, SVG and CSS references. References shows where a file is used and copies relative paths.
5. Use Library to back up a project as JSON, restore a copy, create another example, pin an item or import a backup.

## Importing static content

Choose Import folder to keep nested paths, or Add files to merge individual files at the root. Check the replacement setting in the confirmation dialog. Include at least one HTML file. Use relative file paths, such as assets/image.png. The Links tool checks common references and may miss dynamic or unusual CSS syntax.

The sandboxed preview supports HTML, CSS, images, fonts and text. It disables scripts, form submissions and remote subresources. It does not execute uploaded application code. Use trusted local files. Importing a folder accepts up to 160 supported files, 4.4 MB per file, and 12 MB total including binary encoding. Editing a path does not rewrite source references.

## Development

- `npm run check` runs strict TypeScript checks.
- `npm test` runs Vitest, including in-memory SQLite tests.
- `npm run build` type-checks and creates the web production bundle.
- `npm start` serves the built app through Express. Run the build first.

The server binds to 127.0.0.1. Override PORT to use another port and DATA_DIR to move persistent data. The default database is .data/workspace.sqlite. Node 22 may print an experimental warning for its built-in SQLite module.

The entry points are src/main.tsx and server/main.ts. The data shapes and validation are in src/domain.ts and src/contracts.ts. Express handles API requests and Vite handles the development client. The store keeps compressed documents, workspace preferences and twenty earlier revisions per document. Restoring a version restores the design and preserves the current project name. A stale save is rejected. Use Save a copy to preserve an unsaved edit before reloading. JSON backups include only the current design, name and pin state. Each import creates a new, unpinned copy.

Local development only. There are no user accounts or public deployment settings.

MIT licensed.
