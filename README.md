# Editor

A browser-based XML, JSON, CSV, TXT, SQL and ZPL editor with a synchronized structure tree, file tabs, formatting, comparisons, and reusable profiles. Files and settings are saved in this browser’s IndexedDB. ZPL previews and image exports send label content to Labelary. Once the production editor has loaded, everything else works offline, as do labels rendered before. Markdown images must come from the open folder or embedded data.

The production page’s Content Security Policy blocks remote images and every HTTP connection from scripts except to Labelary. Development uses Vite’s network connection for hot reload. Opening a link or reloading the page can still make requests. Share links include the file in the URL fragment. Anyone with the link or access to the browser profile can read the corresponding saved content.

## Develop

```bash
bun install   # also installs the git hooks
bun run dev   # http://localhost:3000
```

To check network privacy with Chrome installed, run `bun run build && bun run preview`, then `node scripts/check-privacy.ts http://localhost:4173` in another terminal. The check uses fresh browser profiles and dummy pastes, and sends one dummy label to Labelary.

Tests run in jsdom, or in Node for logic that never touches the page. Name a test `*.browser.test.tsx` when it depends on layout or scrolling, and it runs in Chrome.

Pushing `main` runs every check, then deploys to Cloudflare Workers (`.githooks/pre-push`).

## Features

- Edit XML and JSON in CodeMirror, or edit values in the searchable structure tree.
- Open CSV files delimited with commas, semicolons, tabs, pipes or whatever a first `sep=` line names. The delimiter is read from the content (`src/lib/csv/parse.ts`), each column has its colour, and the side panel shows the rows as a table that follows the cursor.
- Select text and press ⌘D (Ctrl+D) to add its next occurrence or ⇧⌘L (Ctrl+Shift+L) to select all occurrences. Type once to change the selections together. Press Esc to keep just the main cursor.
- Find and replace in a file with ⌘F and ⌥⌘F (Ctrl+F, Ctrl+Alt+F). `src/components/editor/find.ts` adds the count, the marks along the scrollbar and the app's own bar (`FindBar.tsx`) to CodeMirror's search. While the bar is open, the sidebar lists what it finds (`followFind` in `src/components/app/search-store.ts`).
- Search this file, the open tabs or every file with ⇧⌘F (Ctrl+Shift+F), by text or regular expression, and only in the names or folders you pick. The sidebar lists up to 20,000 matches and keeps them current: a worker (`src/components/app/file-search.ts`) holds the files, and `search-session.ts` sends it only what changed.
- Convert CSV, JSON and XML files to one another, to SQL inserts or to a Markdown table (`src/lib/convert/convert.ts`). Tables take the longest list that isn’t inside another one, and types are read a column at a time.
- Rewrite the selected text from the command menu: case, SQL `IN` lists, sorting, encoding and more. The text functions are in `src/lib/text-transforms.ts`, and `src/components/editor/transforms.ts` lists them for the menu.
- Go back and forth in everything done since the page opened with **History** in the sidebar (`src/components/app/HistoryPanel.tsx`): each typing step and action, in every file, including those undone and then replaced by a new change. It's kept in memory only, up to 5,000 steps.
- Open multiple files, retain undo history across tabs, and compare two tabs in a git-style diff: split or unified, hunks with expandable context, word-level changes, and jumps between changes.
- Keep formatting settings, tag highlights, pinned fields, defaults, and variables in profiles.
- Use `{{name}}`, `<<name>>` and `${name}` variables in every text file type, filled in from the profile's values.
- Download, copy (as text or base64) and share any file from the same menu on every pane, plus PDF for notes and PDF/PNG for labels.
- Open files from disk and save back where the browser supports file handles.
- Run as a [macOS and Windows app](https://github.com/puuid-com/editor-app), where files live in a workspace folder on disk. `src/lib/desktop.ts` is the bridge between the two.
- Install it from Chrome or Edge as an app with its own window, from the address bar or **Install app** in the sidebar footer and command menu. Those show while the browser offers to install (`src/lib/install.ts`). The web manifest inlines its icons as data URLs: browsers load them under the page's Content Security Policy, which blocks every other image URL, and won't offer to install without them.
- Archive closed files, export workspace backups, and restore them later.
- Share a document and optional profile settings through a link.

## ZPL and mixed panes

Open up to four editable files side by side through a tab’s **Open side by side** action or a pane’s **Add pane** menu. The selected file controls shared actions and the structure panel. On phones, tabs switch between files. Pane selection survives reloads.

ZPL tools come from `puuid-com/zpl` at `766a928` (v0.35.1): multi-label previews, command explanations, lint warnings, per-file size/density, zoom and synchronized scrolling, visual comparisons, PNG/ZIP/PDF export, base64 decoding and compressed sharing. Labelary requests are queued 350 ms apart; jobs display their first 50 labels.

Both compressed `#zpl=…` and `#base64=…` / `?base64=…` links work, with optional `dpmm`, `w`, and `h`. Existing XML share links and backups remain valid. ZPL settings travel with new shared files and backups. Marked base64 label fields open beside their source document.

## State and persistence

TanStack DB collections keep files, profiles, and rules in IndexedDB and synchronize changes across browser tabs. The route waits for `editorReady()` (the stored workspace, then the support for the file types on screen) before mounting the editor. Older localStorage workspaces are migrated on startup.

TanStack Store holds UI and session state. CodeMirror owns the live document and selection. `editor-session.ts` coordinates file switching, cached editor states, and collection updates; `editor-store.ts` exposes parsed documents and cursor state to the rest of the interface.

Undo, redo and the History list share one timeline, `src/lib/store/history.ts`, which holds text edits in every file and changes to the collections and stores it watches. `text-steps.ts` replays the text ones through CodeMirror's history, which keeps what other pages wrote in between, or from the texts kept with each step when CodeMirror no longer has it: its tab closed, or a new change replaced it.

Content edits appear immediately and save after a 400 ms typing pause or when the browser tab is hidden. On reload or tab close, any edits still waiting to save are committed directly to IndexedDB. This protects the browser copy of files opened from disk, too.

Collection mutators expose TanStack transactions when a caller needs to await `isPersisted.promise`. Profile creation, cloning, and deletion return promises. Forms retain their drafts on failed writes and confirm saves only after persistence succeeds. Multi-collection operations are not a single atomic IndexedDB transaction; backup restore attempts to roll back completed writes on failure.

## Loading

Every page downloads every tool, so opening a file or switching its language never needs to download code, except pdf.js’s worker, which loads with the first label. The search worker is part of the JavaScript, and fonts are embedded in the stylesheet.

`fileName` in `vite.config.ts` splits that JavaScript by when it runs, and `preloadChunks` fetches all of it as the page starts, whatever file is open:

- `app` and `libraries` hold what the editor starts with. It shows up once these are in.
- `site` holds the about and changelog pages.
- `on-demand-app` and `on-demand-libraries` hold what only dynamic imports reach, such as Mermaid and Prettier. The small files next to them name what each import takes.

Browsers keep the library files until a dependency changes. A static import of a large tool moves it in front of the editor, so import those dynamically. Keep dependencies on the asynchronous workspace database free of circular imports to avoid blocking startup.

`public/_headers` lets browsers keep everything under `/assets` for a year. Vite names those files after their contents.

The runtime that stands in for React (TanStack Redact) copies every fiber under a component before rendering it again, so a render near the top of the tree costs the whole editor. Keep subscriptions to stores low in the tree, read the store's current state in effects that write to it, and keep repeated rows light: one menu for a list rather than one per row.

## When something breaks

The page never goes blank without a word. `src/lib/rescue/rescue.ts` is an inline script, first in every page's `<head>` (built on the server by `script.ts`, never shipped in the app's bundles), that works without any of the app's code:

- It logs `console.warn`/`console.error`, uncaught errors, unhandled rejections and scripts or stylesheets that fail to download, plus the steps the app reports through `logEvent` in `src/lib/rescue/client.ts`. The last 300 entries stay in `localStorage` (`editor-log`) across reloads.
- The app is "on screen" while an element with `data-app-ready` exists (the editor, the site layout, the error and not-found pages). When an error leaves nothing on screen, such as a render error the runtime answers by clearing the page, or when nothing shows for 15 seconds (60 in development), it shows the recovery screen. Errors while the app is up go to the status bar through `onUncaughtError`, or to a small notice of its own if nothing listens.
- The recovery screen reads IndexedDB itself and downloads a backup in the editor's format (Restore accepts it) or a zip of the files, opens Claude or ChatGPT with a report (settings and log, no file contents), copies the report, reloads, resets layout keys, or erases everything after a backup.
- Erasing everything also keeps the backup it downloaded in a database of its own (`xml-editor-rescue`, read by `src/lib/rescue/erased.ts`). Once the editor opens again, the status bar offers to restore it in one click, for a week or until dismissed.
- `/?rescue` opens it on purpose. `window.__editorRescue` is its API.

`installRescue` is serialized with `toString()`, so it must stay self-contained: no imports, nothing from outside its body. `rescue.test.ts` runs it from its text alone.

## Service worker

`public/sw.js` removes the old offline service worker and its caches. Keep it until older installs have had time to update.
