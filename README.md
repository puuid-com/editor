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
- Open **Actions** in the bar over a file for the command menu with only what that file can do, without the other files, profiles and preferences (`palette: 'actions'` in `src/components/app/ui-store.ts`).
- Rewrite the selected text from the command menu: case, SQL `IN` lists, duplicates, sorting, encoding and more. The text functions are in `src/lib/text-transforms.ts`, and `src/components/editor/transforms.ts` lists them for the menu.
- Go back and forth in everything done since the page opened with **History** in the sidebar (`src/components/app/HistoryPanel.tsx`): each typing step and action, in every file, including those undone and then replaced by a new change. It's kept in memory only, up to 5,000 steps.
- Open multiple files, retain undo history across tabs, and compare two tabs in a git-style diff: split or unified, hunks with expandable context, word-level changes, and jumps between changes.
- Keep formatting settings, tag highlights, pinned fields, defaults, and variables in profiles.
- Use `{{name}}`, `<<name>>` and `${name}` variables in every text file type, filled in from the profile's values.
- Download, copy (as text or base64) and share any file from the same menu on every pane, plus PDF for notes and PDF/PNG for labels.
- Open files from disk and save back where the browser supports file handles.
- Run as a [macOS and Windows app](#macos-and-windows-app), where files live in a workspace folder on disk.
- Install it from Chrome or Edge as an app with its own window, from the address bar or **Install app** in the sidebar footer and command menu. Those show while the browser offers to install (`src/lib/install.ts`). The web manifest inlines its icons as data URLs: browsers load them under the page's Content Security Policy, which blocks every other image URL, and won't offer to install without them.
- Archive closed files, export workspace backups, and restore them later.
- Share a document and optional profile settings through a link.

## Design

The look follows [Vercel’s design guidelines](https://vercel.com/design.md), with the system’s own font for the interface and Geist Mono for code. Colours are the tokens in `src/styles.css`, in light and dark. The rules below keep it consistent, so that something you’ve used once works the same everywhere. `src/components/ui/design-system.test.ts` checks the ones a class name can break.

- **Text** is 11px for status and counts, 12px (`text-xs`) for controls, settings, dialogs and descriptions, 13px for names and menus, and 14px (`text-sm`) for titles and empty states. Pages and their sections have headings of 16px and up. Headings are in sentence case.
- **Icons**: an action has the same icon everywhere, and no two actions share one. Copy is `IconCopy`, duplicate `IconCopyPlus`, convert `IconFileExport`, share `IconShare2`, collapse all `IconFold`, delete and deleted files `IconTrash`, defaults `IconWriting`, the list of actions `IconBolt`, profiles `IconStack2`. In menus they are grey, except the ones coloured by file type.
- **Rows of the frame** use `h-tabs` (36px), `h-bar` (40px) and `h-status` (32px), and are 48px on phones. Neighbouring panes use the same ones, so their lines meet.
- **Edges**: 16px to the first text or icon on the frame (sidebar, file bar, status bar), 12px in panels and cards. Lines in a dialog are as wide as its text.
- **Corners**: 6px for controls (`md`), 4px for the parts inside them (`sm`), 8px for menus and cards (`lg`), 12px for dialogs (`xl`).
- **Depth**: a border separates what sits on the page. `elevated` is for what floats over it, and `raised` for the picked part of a switch. There are no other shadows.
- **Touch**: `touch` makes a control at least 44px on phones. In a tight bar, `--touch-width` narrows it. A minimum height for larger screens goes after it, as `touch md:min-h-8`, because a plain `min-h-8` would cancel it.
- **Focus**: a 2px ring in `--ring`, inset on rows. A control with a border colours it and adds 1px. A whole pane gets 1px, inset.
- **One of a few**: `<ToggleGroup variant="segmented">`. More options than fit in a row go in a select.
- **Menus** take their classes from `src/components/ui/menu.ts`, whatever opens them.
- **Settings** use the rows in `src/components/app/setting-rows.tsx`: the name on the left, what changes it on the right.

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
- `site` holds the about, changelog and privacy pages.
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

## macOS and Windows app

The site is also an app, made with [Tauri](https://tauri.app). It holds the same pages, built from the same commit and with the same version, so everything the site does is in it. It starts without a network connection and keeps files in a workspace folder on disk, `Editor` in the home folder unless you pick another.

Get it from [Releases](https://github.com/puuid-com/editor/releases): the `.dmg` for macOS 14 or later, or the `-setup.exe` for Windows 10 and 11. It offers new versions when it opens. The downloads aren't signed yet, so the first time:

- **macOS:** drag Editor to Applications and open it, then choose **Open Anyway** in System Settings → Privacy & Security.
- **Windows:** choose **More info**, then **Run anyway**.

### File shortcuts in the app

| Action                                                                          | macOS | Windows      |
| ------------------------------------------------------------------------------- | ----- | ------------ |
| Start an untitled file                                                          | ⌘N    | Ctrl+N       |
| Open a file                                                                     | ⌘O    | Ctrl+O       |
| Save, choosing a location the first time                                        | ⌘S    | Ctrl+S       |
| Rename the focused file or folder in Explorer, or the active file in the editor | F2    | F2           |
| Close the current tab                                                           | ⌘W    | Ctrl+W       |
| Open the command menu                                                           | ⇧⌘P   | Ctrl+Shift+P |

The app also accepts the website’s shortcuts. Select the keyboard icon at the bottom of the sidebar for the full list.

### Build the app

Needs Rust and Xcode's command line tools. `bun run app:start` builds the site and the app, then opens it from `src-tauri/target/release/bundle/macos/Editor.app`. On Windows, `build-ui.ts` doesn't run; the workflow builds the pages on Linux.

### How the app works

- `scripts/app/build-ui.ts` builds the site and saves its pages to `src-tauri/ui/` as static files, since the app has no server. It takes every page in the sitemap.
- `src/lib/desktop.ts` is how the site knows it's in the app. What differs there goes through it.
- `src-tauri/src/main.rs` opens the window. Links go to the browser, downloads to the Downloads folder, and quitting first saves edits the editor hasn't stored yet.
- `src-tauri/src/update.rs` offers new versions, and saves edits before it installs one.
- `src-tauri/src/page.js` runs before the editor and covers what it expects from a website in Chromium: its web address, and how notes are laid out for printing.
- `src-tauri/src/disk.js` gives the page the File System Access API that Chromium browsers have, on both systems, so the editor opens and saves files with the code it uses on the web. `src-tauri/src/disk.rs` does the reading and writing. It only reaches files and folders picked in a dialog and the default workspace, listed in `granted.json` in the app's configuration folder.
- `src-tauri/src/print.js` and `print.rs` make **Download PDF…** open the print dialog on macOS. WebKit only lets an app print a whole web view, so the note is printed from one of its own.
- `src-tauri/src/sandbox.rs` keeps access to the files and folders someone picked, in the App Sandbox the Mac App Store requires. Only the app from there runs in it. Don't use private API: the App Store refuses it.
- The Content Security Policy is written twice, in `src/router.tsx` for the site and in `src-tauri/tauri.conf.json` for the app. `src/lib/desktop.test.ts` compares them.

Settings, open tabs and files not saved to disk yet live in the app's own storage, apart from the website's. Move them with **Back up workspace** there and **Restore from backup…** here. Files dropped on a Mac window open as copies, since WebKit doesn't say where they came from.

### Release the app

Pushing `main` does it, with nothing else to bump. It needs a Mac with Rust, both targets (`rustup target add aarch64-apple-darwin x86_64-apple-darwin`) and the updates key in `~/.tauri/puuid-editor.key`.

1. `bun run deploy`, which the push runs, builds the site and the macOS app on this Mac, uploads the app to a draft release (`scripts/app/build-mac.ts`), then deploys the site.
2. Once the commit is on GitHub, [a workflow](.github/workflows/app.yml) publishes that draft, with the changelog entry.
3. The same workflow builds the Windows app, opens it to check it and adds it to the release.

- **Updates:** installed apps read `latest.json` from the release tagged `updates`. They only install files signed with the updates key, which the workflow has as the `TAURI_SIGNING_PRIVATE_KEY` secret. Without that key, nobody who has the app can be updated, so keep a copy of it outside GitHub. Versions up to 0.3.0 came from [editor-app](https://github.com/puuid-com/editor-app) and read the `updates` release there, which leads them to 2.26.0. Keep it.
- **macOS signing:** join the Apple Developer Program and add a **Developer ID Application** certificate to this Mac's keychain. Pushing with `APPLE_SIGNING_IDENTITY` (its name), `APPLE_ID`, `APPLE_PASSWORD` (an app-specific password) and `APPLE_TEAM_ID` set then signs and notarizes the app.
- The [Microsoft Store workflow](.github/workflows/microsoft-store.yml) submits the tested Windows package for certification after a successful release on `main`. It needs [three Partner Center secrets](src-tauri/store/README.md#automatic-updates). Microsoft signs the package and delivers updates to Store installs after approval.
- **Mac App Store:** it doesn't follow each release. To send it the one you just pushed, run `bun scripts/app/appstore.ts build`, wait for Apple to process it (`state` says when), then `prepare` and `submit`. The build is the app the push made, put in the sandbox and signed with the account Xcode is signed in to. The texts, screenshots and review notes are in [`src-tauri/appstore/`](src-tauri/appstore/README.md). The other commands need the App Store Connect key in `~/.appstoreconnect`.
- **Windows signing:** not set up. It needs an Azure Artifact Signing account and a [`signCommand`](https://v2.tauri.app/distribute/sign/windows/#azure-artifact-signing).
- **Going public:** releases are marked as prereleases. Replace `--prerelease` with `--latest` in `scripts/app/publish.ts` once the downloads are signed.

### Test in the real webview (macOS)

Builds with the `probe` feature run a script in the page and print what it reports with `probe_report`. See `src-tauri/src/probe.rs`. The second identifier keeps test files out of the app's storage. Set `EDITOR_APP_PROBE_UPDATE` to accept an update without the dialog, and `EDITOR_APP_PROBE_PICK` to the path every file dialog answers with. `EDITOR_APP_PROBE_SIZE`, such as `1440x900`, sets the size of the window. `HOME` decides where the default workspace goes. `cargo test` in `src-tauri` covers the file access itself.

```bash
bun run tauri build --debug --features probe --bundles app \
  --config '{"identifier":"com.puuid.editor.test","productName":"EditorTest"}'
EDITOR_APP_PROBE=script.js src-tauri/target/debug/bundle/macos/EditorTest.app/Contents/MacOS/editor-app
```

To try it in the sandbox, sign that build with the App Store's entitlements. The test script then has to be in the app's container, `~/Library/Containers/<identifier>/Data`, and nothing but a click answers the file dialogs.

```bash
codesign --force --sign - --entitlements src-tauri/appstore/Entitlements.plist EditorTest.app
```

## Service worker

`public/sw.js` removes the old offline service worker and its caches. Keep it until older installs have had time to update.
