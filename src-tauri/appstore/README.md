# Mac App Store

What [Puuid Editor](https://apps.apple.com/app/id6852560011) says in App Store Connect. `scripts/app/appstore.ts` fills in the version from here. The rest was entered once, by hand.

`en-CA/` and `fr-CA/` hold the texts and the screenshots of each language, in the order they show. The screenshots are 2880 × 1800, taken from the app itself with `EDITOR_APP_PROBE_SIZE` and `probe_snapshot`. After the first version, `listing.json` also needs `whatsNew`: what changed since the version people have from the App Store, which isn't always the previous one.

## App

- **Bundle ID:** `com.puuid.editor`
- **SKU:** `puuid-editor-mac`
- **Primary language:** English (Canada)
- **Categories:** Developer Tools, Productivity
- **Price:** Free
- **Release:** Automatically after approval
- **Copyright:** 2026 Olivier Deschênes

## Privacy answers

Nothing is used for tracking or linked to anyone. The app collects **Other User Content**, for app functionality: ZPL labels go to Labelary, which draws them.

## App Review notes

> No account is needed. On the first launch, choose "Use this folder", then confirm in the dialog that opens. Files are saved in that folder. Paste or open an XML, JSON, CSV, SQL, Markdown, text or ZPL file to try it.
>
> The app holds its own pages and works offline. It loads no website. Only drawing a ZPL label needs an internet connection: the label goes to api.labelary.com, which answers with a picture. To see one, make a new file and paste: ^XA^FO50,50^A0N,60,60^FDHello^FS^XZ
>
> Downloads, exports and backups go to the Downloads folder, which is what that entitlement is for. Folder bookmarks bring back the folders someone opened the next time the app starts.
