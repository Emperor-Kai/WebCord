# Vendroid — Inline HTML Preview Fork

This fork of [Vencord/Vendroid](https://github.com/Vencord/Vendroid) adds a collapsible, interactive **Web Preview** for `.html` and `.htm` file attachments directly inside Discord messages.

### What's Added
- **Inline `.html` Attachment Detection**: Automatically adds a **Web Preview** button below `.html`/`.htm` file attachments in Discord messages (excluding message reply previews).
- **Sandboxed Rendering**: Lazily fetches raw attachment text (`credentials: "omit"`) on toggle and renders it inside a resizable `<iframe sandbox="allow-scripts" referrerpolicy="no-referrer" srcdoc="...">` so previewed scripts run in an opaque origin without access to Discord's `localStorage`, cookies, or tokens.
- **WebView CSP Support**: Strips Discord's `Content-Security-Policy` / `Content-Security-Policy-Report-Only` headers on intercepted main-frame responses in `VWebviewClient` so `srcdoc` previews render alongside Vencord.

### Credits & Upstream
- Upstream project: [Vencord/Vendroid](https://github.com/Vencord/Vendroid)
- Original client & Vencord authors: [Vendicated](https://github.com/Vendicated) and the [Vencord](https://github.com/Vendicated/Vencord) contributors. All original licensing applies (see [LICENSE](LICENSE)).

---

# Vendroid

Vendroid is a custom Discord client for Android that uses the same Discord web app as desktop.

Discord's web site is pretty bad and slow on mobile, so you should probably use a [proper mobile mod](https://vencord.dev/support/#Is-there-a-mobile-version-of-Vencord?) instead

| | |
|:--:|:--:|
|![image](https://github.com/Vencord/Vendroid/assets/45497981/e6464167-78b1-4f38-8e96-bb355ea5bbc3)|![image](https://github.com/Vencord/Vendroid/assets/45497981/3f6b278e-f18d-4cae-964f-f357f06ca2bd)|

## Download

Visit the [latest release](https://github.com/Vencord/Vendroid/releases/latest), grab the apk and install it
