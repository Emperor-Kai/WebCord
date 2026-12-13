# WebCord

**WebCord** is a custom Discord client for Android based on [Vencord/Vendroid](https://github.com/Vencord/Vendroid). It loads Discord's web app inside an Android `WebView` with [Vencord](https://github.com/Vendicated/Vencord) and adds sandboxed in-chat attachment previews alongside native Android WebView enhancements.

## Features

- **Sandboxed Inline Attachment Previews**: Automatically detects `.html`/`.htm`, `.svg`, `.json`, `.csv`, and `.md`/`.markdown` file attachments in Discord messages (excluding reply preview headers) and adds a collapsible preview button directly below the attachment.
- **Interactive HTML Preview Controls**: Includes a compact `#2b2d31` toolbar with **Desktop** (`1280px` scaled) viewport toggling, an isolated **Console** drawer (`console.log`/`warn`/`error`/`info` capture plus a JS evaluation input via scoped `postMessage`), **Fullscreen** overlay mode (with `document.body` portaling, `visualViewport` keyboard resizing, and Android Back / `popstate` exit handling), **Reload**, **Hide**, and touch/pointer drag resizing.
- **Origin-Isolated Security**: Lazily fetches raw attachment content (`credentials: "omit"`) on toggle and renders `.html`/`.htm` inside `<iframe sandbox="allow-scripts" referrerpolicy="no-referrer" srcdoc="...">` and `.svg` inside `<iframe sandbox="" ...>` (scripts disabled), keeping previews isolated from Discord's `localStorage`, cookies, and tokens.
- **WebView CSP Support**: Strips Discord's `Content-Security-Policy` and `Content-Security-Policy-Report-Only` headers on intercepted main-frame responses in `VWebviewClient` so `srcdoc` previews render alongside Vencord.
- **Native WebView Polish**:
  - Settings toggles in **WebCord Settings** for **Inline attachment previews** and **Confirm external links** (alongside Desktop UI and Stable/PTB/Canary branch switching).
  - Native Android `DownloadManager` integration for attachment downloads.
  - Fullscreen HTML5 video playback support (`onShowCustomView` / `onHideCustomView` with Back-button exit).
  - Non-blocking background Vencord bundle initialization on startup.

> Note: Discord's web site can be slow on mobile, so for general daily use you may also want to consider a [proper mobile mod](https://vencord.dev/support/#Is-there-a-mobile-version-of-Vencord?).

| | |
|:--:|:--:|
|![image](https://github.com/Vencord/Vendroid/assets/45497981/e6464167-78b1-4f38-8e96-bb355ea5bbc3)|![image](https://github.com/Vencord/Vendroid/assets/45497981/3f6b278e-f18d-4cae-964f-f357f06ca2bd)|

## Download

Visit the [latest release](https://github.com/Emperor-Kai/WebCord/releases/latest), grab the APK, and install it.

## Building

```bash
./gradlew assembleDebug
```

## Credits & Upstream

WebCord is forked from **Vendroid** and builds directly on the work of its original authors:

- **Upstream repository**: [Vencord/Vendroid](https://github.com/Vencord/Vendroid)
- **Original author & Vencord project**: [Vendicated](https://github.com/Vendicated) and the [Vencord](https://github.com/Vendicated/Vencord) contributors

All original licensing terms apply — see [LICENSE](LICENSE).
