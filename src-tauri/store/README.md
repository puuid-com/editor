# Microsoft Store

What to enter for [Puuid/Editor](https://apps.microsoft.com/detail/9PLV2Q1R9PHV) in Partner Center. The package is the `microsoft-store` file of a release's [App workflow](https://github.com/puuid-com/editor/actions/workflows/app.yml). Every release makes one, but it only reaches the Store when someone uploads it there.

## Pricing and availability

Free, in every market.

## Properties

- **Category:** Developer tools, Utilities
- **Personal information:** Yes, it transmits some: labels go to Labelary, which also sees the IP address.
- **Privacy policy:** https://editor.puuid.com/privacy
- **Website:** https://editor.puuid.com
- **Support:** https://github.com/puuid-com/editor/issues

## Age ratings

A utility, with no violence, sex, gambling, purchases, chat between people, location sharing or web browsing.

## Packages

Upload `Editor_<version>_x64.msix`, for Windows 10 and 11 on computers.

## Submission options

Why it needs `runFullTrust`:

> Editor is a Win32 desktop app, written in Rust with WebView2 and packaged as MSIX. It runs as a full trust process so it can open, save and rename files in the folders people choose. It doesn't run as administrator, install services or start on its own.

Notes for certification:

> No account is needed. On the first launch, choose "Use this folder" to create the Editor folder in your home folder, where your files are saved. Paste or open an XML, JSON, CSV, SQL, Markdown, text or ZPL file to try it. Drawing a ZPL label needs an internet connection. Everything else works offline. The app doesn't update itself when it comes from the Store.

## Store listing (English)

**Short description**

> Edit XML, JSON, CSV, SQL, Markdown, text and ZPL files in one fast, private workspace.

**Description**

> Editor is one workspace for the structured text you work with every day: XML, JSON, CSV, SQL, Markdown, plain text and ZPL labels.
>
> Open a folder and edit its files directly on disk. See XML and JSON as a tree beside the code, CSV as a table, Markdown as a formatted page and ZPL as the label it prints. Clean up messy files in one keystroke, compare two versions side by side, and search every file at once.
>
> Your files stay on your computer. There is no account, no ads and no tracking, and it works without an internet connection. Only ZPL labels are sent out, to Labelary, which draws them.

**Features**

> - Format and check XML, JSON and SQL, and jump straight to errors
> - Browse and edit XML and JSON in a searchable tree
> - See CSV files as a table, with a color for each column
> - Convert between CSV, JSON and XML, or to SQL inserts and Markdown tables
> - Preview ZPL labels and export them as PNG or PDF
> - Write Markdown with live preview, diagrams and PDF export
> - Compare two files with the changes highlighted word by word
> - Search every file in your folders, with regular expressions
> - Rename XML tags in pairs, and edit tags, prefixes and attributes in bulk
> - Go back to any step of your session from History
> - Edit up to four files side by side, in light or dark

**Search terms**

> xml editor, json editor, csv viewer, zpl viewer, sql formatter, markdown editor, text editor

**Copyright**

> © 2026 Olivier Deschênes

The screenshots are in `screenshots/`.
