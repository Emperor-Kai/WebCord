# WebCord

**WebCord** is a custom Discord client for Android based on [Vencord/Vendroid](https://github.com/Vencord/Vendroid). It loads Discord's web app inside an Android `WebView` with [Vencord](https://github.com/Vendicated/Vencord) and adds a built-in, sandboxed **Web Preview** for `.html` and `.htm` file attachments directly inside Discord messages.

## Features

- **Sandboxed Inline `.html` / `.htm` Web Preview**: Automatically detects `.html`/`.htm` file attachments in Discord messages (excluding reply preview headers) and adds a collapsible **Web Preview** button directly below the attachment.
- **Origin-Isolated Rendering**: Lazily fetches raw attachment content (`credentials: "omit"`) on toggle and renders it inside a resizable `<iframe sandbox="allow-scripts" referrerpolicy="no-referrer" srcdoc="...">` so previewed scripts run in an opaque origin without access to Discord's `localStorage`, cookies, or tokens.
- **WebView CSP Support**: Strips Discord's `Content-Security-Policy` and `Content-Security-Policy-Report-Only` headers on intercepted main-frame responses in `VWebviewClient` so `srcdoc` previews render alongside Vencord.
- **Vencord & Mobile Extras**: Includes Vencord's browser build + auto-updater, desktop UI user-agent toggle, Stable/PTB/Canary branch switching, and Android back-button handling.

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
