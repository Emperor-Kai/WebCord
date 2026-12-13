!(() => {
    if (!/^https:\/\/(?:ptb\.|canary\.)?discord\.com$/i.test(location.origin)) return;
    if (window.__VENDROID_HTML_PREVIEW__) return;
    window.__VENDROID_HTML_PREVIEW__ = true;

    try {
        if (typeof VendroidNative !== "undefined" && typeof VendroidNative.isAttachmentPreviewEnabled === "function") {
            if (!VendroidNative.isAttachmentPreviewEnabled()) return;
        }
    } catch {
        // Ignore if native bridge method is unavailable
    }

    const STYLE_ID = "vendroid-html-preview-styles";
    const PREVIEW_CLASS = "vendroid-html-preview";
    const PLACEHOLDER_CLASS = "vendroid-html-preview-placeholder";
    const MAX_PREVIEW_BYTES = 5 * 1024 * 1024;
    const DEFAULT_HEIGHT = 420;
    const MIN_HEIGHT = 180;
    const MIN_HEIGHT_WITH_CONSOLE = 280;
    const DESKTOP_WIDTH = 1280;
    const MAX_CONSOLE_LOGS = 150;
    const SUPPORTED_EXT_RE = /\.(html?|svg|json|csv|md|markdown)$/i;
    const REPLY_ANCESTOR_SELECTOR = '[class*="repliedMessage"], [id*="message-reply"], [class*="repliedTextPreview"], [class*="repliedTextContent"]';
    const ATTACHMENT_CARD_SELECTOR = '[class*="nonMediaAttachment"], [class*="messageAttachment"], [class*="attachmentInner"], [class*="attachment_"], [class*="attachment-"], [class*="file_"], [class*="file-"], [class*="fileWrapper"], [class*="fileNameLink"], [class*="textContainer"], [class*="mosaicItem"]';
    const previewPlaceholders = new WeakMap();
    let activeFullscreenExit = null;

    window.__VENDROID_HTML_PREVIEW_EXIT_FULLSCREEN__ = () => {
        if (typeof activeFullscreenExit === "function") {
            return activeFullscreenExit();
        }
        return false;
    };

    function moveElementPreservingState(targetParent, node, beforeNode) {
        if (!targetParent || !node) return;
        if (typeof targetParent.moveBefore === "function") {
            try {
                targetParent.moveBefore(node, beforeNode || null);
                return;
            } catch {
                // Fallback to insertBefore if moveBefore is unsupported for this transition
            }
        }
        targetParent.insertBefore(node, beforeNode || null);
    }

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const parent = document.head || document.documentElement;
        if (!parent) return;

        const style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent = `
            .${PREVIEW_CLASS} {
                position: relative;
                display: flex;
                flex-direction: column;
                width: 100%;
                max-width: 100%;
                flex-shrink: 0;
                grid-column: 1 / -1;
                box-sizing: border-box;
                margin-top: 8px;
                z-index: 1;
                overflow: hidden;
                background-color: transparent;
                font-family: var(--font-primary, system-ui, -apple-system, sans-serif);
            }
            .${PREVIEW_CLASS}.is-expanded {
                background-color: #111214;
                border-radius: 8px;
            }
            .${PREVIEW_CLASS}.is-fullscreen {
                position: fixed;
                inset: 0;
                top: 0;
                left: 0;
                width: 100vw;
                height: 100dvh;
                max-height: 100dvh;
                max-width: none;
                margin: 0;
                padding-top: max(env(safe-area-inset-top, 28px), 8px);
                padding-bottom: max(env(safe-area-inset-bottom, 12px), 8px);
                z-index: 2147483647;
                border-radius: 0;
                background-color: #0d0f14 !important;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                pointer-events: auto;
                box-sizing: border-box;
            }
            .${PLACEHOLDER_CLASS} {
                display: none !important;
            }
            .${PREVIEW_CLASS} [hidden] {
                display: none !important;
            }
            .${PREVIEW_CLASS}-actions {
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .${PREVIEW_CLASS}-toggle {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                min-height: 32px;
                padding: 4px 10px;
                border-radius: 6px;
                border: 1px solid rgba(255, 255, 255, 0.14);
                background-color: #2b2d31;
                color: #f2f3f5;
                font-size: 13px;
                font-weight: 500;
                line-height: 1.2;
                white-space: nowrap;
                cursor: pointer;
                -webkit-tap-highlight-color: transparent;
            }
            .${PREVIEW_CLASS}-toggle:hover {
                background-color: #35373c;
            }
            .${PREVIEW_CLASS}-badge {
                padding: 1px 5px;
                border-radius: 4px;
                background-color: #111214;
                color: #b5bac1;
                font-family: var(--font-code, monospace);
                font-size: 11px;
                font-weight: 600;
                text-transform: uppercase;
            }
            .${PREVIEW_CLASS}-panel {
                position: relative;
                display: flex;
                flex-direction: column;
                width: 100%;
                box-sizing: border-box;
                margin-top: 0;
                z-index: 1;
                border-radius: 8px;
                border: 1px solid rgba(255, 255, 255, 0.14);
                background-color: #1e1f22;
                overflow: hidden;
            }
            .${PREVIEW_CLASS}.is-fullscreen .${PREVIEW_CLASS}-panel {
                flex: 1 1 auto;
                height: 100%;
                min-height: 0;
                border-radius: 0;
                border: 0;
                background-color: #0d0f14 !important;
            }
            .${PREVIEW_CLASS}.is-fullscreen .${PREVIEW_CLASS}-toolbar {
                background-color: #14171f !important;
            }
            .${PREVIEW_CLASS}.is-fullscreen .${PREVIEW_CLASS}-body {
                background-color: #0d0f14 !important;
            }
            .${PREVIEW_CLASS}.is-fullscreen .${PREVIEW_CLASS}-text-wrap {
                background-color: #14171f !important;
            }
            .${PREVIEW_CLASS}.is-fullscreen .${PREVIEW_CLASS}-console {
                background-color: #0d0f14 !important;
            }
            .${PREVIEW_CLASS}.is-fullscreen .${PREVIEW_CLASS}-console-inputbar {
                background-color: #14171f !important;
            }
            .${PREVIEW_CLASS}-toolbar {
                flex: 0 0 auto;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                flex-wrap: nowrap;
                padding: 6px 10px;
                background-color: #2b2d31;
                border-bottom: 1px solid rgba(255, 255, 255, 0.08);
                color: #f2f3f5;
                font-size: 12px;
                box-sizing: border-box;
            }
            .${PREVIEW_CLASS}-title {
                flex: 1 1 auto;
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                color: #dbdee1;
                font-weight: 500;
            }
            .${PREVIEW_CLASS}-toolbar-btns {
                display: flex;
                align-items: center;
                gap: 5px;
                flex-shrink: 0;
                flex-wrap: nowrap;
            }
            .${PREVIEW_CLASS}-btn {
                padding: 4px 7px;
                border-radius: 4px;
                border: 1px solid rgba(255, 255, 255, 0.14);
                background-color: #1e1f22;
                color: #f2f3f5;
                font-size: 11px;
                line-height: 1.2;
                white-space: nowrap;
                flex-shrink: 0;
                cursor: pointer;
                -webkit-tap-highlight-color: transparent;
            }
            .${PREVIEW_CLASS}-btn.is-active {
                background-color: #5865f2;
                border-color: #5865f2;
                color: #ffffff;
            }
            .${PREVIEW_CLASS}-btn:hover {
                background-color: #35373c;
            }
            .${PREVIEW_CLASS}-btn.is-active:hover {
                background-color: #4752c4;
            }
            .${PREVIEW_CLASS}-body {
                flex: 1 1 auto;
                min-height: 0;
                display: flex;
                flex-direction: column;
                width: 100%;
                overflow: hidden;
                background-color: #1e1f22;
            }
            .${PREVIEW_CLASS}-frame-wrap {
                position: relative;
                flex: 1 1 auto;
                min-height: 0;
                width: 100%;
                overflow: hidden;
                background-color: #ffffff;
            }
            .${PREVIEW_CLASS}-frame-wrap.is-svg-dark {
                background-color: #1e1f22;
            }
            .${PREVIEW_CLASS}-frame {
                display: block;
                width: 100%;
                height: 100%;
                border: 0;
                background-color: transparent;
            }
            .${PREVIEW_CLASS}-text-wrap {
                position: relative;
                flex: 1 1 auto;
                min-height: 0;
                width: 100%;
                overflow: auto;
                padding: 12px;
                box-sizing: border-box;
                background-color: #1e1f22;
                color: #dbdee1;
                font-size: 13px;
                line-height: 1.5;
                user-select: text;
                -webkit-user-select: text;
            }
            .${PREVIEW_CLASS}-pre {
                margin: 0;
                white-space: pre-wrap;
                word-break: break-word;
                font-family: var(--font-code, monospace);
                font-size: 12px;
                line-height: 1.45;
                color: #dbdee1;
            }
            .${PREVIEW_CLASS}-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 12px;
            }
            .${PREVIEW_CLASS}-table th,
            .${PREVIEW_CLASS}-table td {
                border: 1px solid rgba(255, 255, 255, 0.12);
                padding: 5px 8px;
                text-align: left;
                vertical-align: top;
                white-space: pre-wrap;
                word-break: break-word;
            }
            .${PREVIEW_CLASS}-table th {
                background-color: #2b2d31;
                color: #ffffff;
                font-weight: 600;
                position: sticky;
                top: 0;
            }
            .${PREVIEW_CLASS}-md h1,
            .${PREVIEW_CLASS}-md h2,
            .${PREVIEW_CLASS}-md h3 {
                margin: 8px 0 6px;
                color: #ffffff;
                line-height: 1.3;
            }
            .${PREVIEW_CLASS}-md h1 { font-size: 18px; }
            .${PREVIEW_CLASS}-md h2 { font-size: 16px; }
            .${PREVIEW_CLASS}-md h3 { font-size: 14px; }
            .${PREVIEW_CLASS}-md p { margin: 0 0 8px; }
            .${PREVIEW_CLASS}-md ul { margin: 0 0 8px; padding-left: 20px; }
            .${PREVIEW_CLASS}-md pre {
                margin: 0 0 8px;
                padding: 8px 10px;
                border-radius: 6px;
                background-color: #111214;
                overflow-x: auto;
                font-family: var(--font-code, monospace);
                font-size: 12px;
            }
            .${PREVIEW_CLASS}-md code {
                padding: 1px 4px;
                border-radius: 3px;
                background-color: #111214;
                font-family: var(--font-code, monospace);
                font-size: 12px;
            }
            .${PREVIEW_CLASS}-md a {
                color: #00a8fc;
                text-decoration: underline;
            }
            .${PREVIEW_CLASS}-console {
                flex: 0 0 180px;
                min-height: 140px;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                border-top: 1px solid rgba(255, 255, 255, 0.12);
                background-color: #111214;
                font-family: var(--font-code, monospace);
                font-size: 11px;
                line-height: 1.4;
                color: #b5bac1;
                box-sizing: border-box;
            }
            .${PREVIEW_CLASS}.is-fullscreen .${PREVIEW_CLASS}-console {
                flex: 0 0 35%;
                min-height: 140px;
            }
            .${PREVIEW_CLASS}-console-logs {
                flex: 1 1 auto;
                min-height: 0;
                overflow-y: auto;
                padding: 6px 10px;
                box-sizing: border-box;
                user-select: text;
                -webkit-user-select: text;
            }
            .${PREVIEW_CLASS}-console-line {
                padding: 2px 0;
                border-bottom: 1px solid rgba(255, 255, 255, 0.04);
                white-space: pre-wrap;
                word-break: break-word;
            }
            .${PREVIEW_CLASS}-console-line.is-warn { color: #f0b232; }
            .${PREVIEW_CLASS}-console-line.is-error { color: #f23f42; }
            .${PREVIEW_CLASS}-console-line.is-cmd { color: #949ba4; }
            .${PREVIEW_CLASS}-console-line.is-result { color: #23a55a; }
            .${PREVIEW_CLASS}-console-inputbar {
                flex: 0 0 auto;
                display: flex;
                align-items: center;
                gap: 6px;
                padding: 6px 8px;
                background-color: #18191c;
                border-top: 1px solid rgba(255, 255, 255, 0.1);
                box-sizing: border-box;
            }
            .${PREVIEW_CLASS}-console-prompt {
                color: #5865f2;
                font-weight: 700;
                flex-shrink: 0;
                user-select: none;
            }
            .${PREVIEW_CLASS}-console-input {
                flex: 1 1 auto;
                min-width: 0;
                height: 28px;
                padding: 2px 8px;
                border-radius: 4px;
                border: 1px solid rgba(255, 255, 255, 0.14);
                background-color: #111214;
                color: #f2f3f5;
                font-family: var(--font-code, monospace);
                font-size: 12px;
                outline: none;
                box-sizing: border-box;
                pointer-events: auto;
                user-select: text;
                -webkit-user-select: text;
            }
            .${PREVIEW_CLASS}-console-input:focus {
                border-color: #5865f2;
            }
            .${PREVIEW_CLASS}-status {
                padding: 12px;
                font-size: 13px;
                color: #b5bac1;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                background-color: #1e1f22;
            }
            .${PREVIEW_CLASS}-status.is-error {
                color: #f23f42;
            }
            .${PREVIEW_CLASS}-resize-handle {
                flex: 0 0 auto;
                height: 18px;
                display: flex;
                align-items: center;
                justify-content: center;
                background-color: #111214;
                border-top: 1px solid rgba(255, 255, 255, 0.08);
                cursor: ns-resize;
                touch-action: none;
                user-select: none;
                -webkit-user-select: none;
            }
            .${PREVIEW_CLASS}-resize-grip {
                width: 36px;
                height: 4px;
                border-radius: 999px;
                background-color: #949ba4;
                opacity: 0.65;
            }
        `;
        parent.appendChild(style);
    }

    function parseUrl(rawHref) {
        try {
            return new URL(rawHref);
        } catch {
            return null;
        }
    }

    function getFileExt(urlString) {
        const parsed = parseUrl(urlString);
        const path = parsed ? parsed.pathname : urlString;
        const match = path.match(/\.([a-z0-9]+)$/i);
        return match ? match[1].toLowerCase() : "";
    }

    function getPreviewKind(ext) {
        if (ext === "html" || ext === "htm") return "html";
        if (ext === "svg") return "svg";
        if (ext === "json") return "json";
        if (ext === "csv") return "csv";
        if (ext === "md" || ext === "markdown") return "md";
        return null;
    }

    function isPreviewableAttachmentLink(anchor) {
        if (!(anchor instanceof HTMLAnchorElement)) return false;
        if (anchor.closest(`.${PREVIEW_CLASS}`)) return false;
        if (anchor.closest(REPLY_ANCESTOR_SELECTOR)) return false;
        if (anchor.closest('[id^="message-content-"]')) return false;

        const accessories = anchor.closest('[id^="message-accessories-"]');
        if (!accessories || accessories.closest(REPLY_ANCESTOR_SELECTOR)) return false;

        const attachmentCard = anchor.closest(ATTACHMENT_CARD_SELECTOR);
        if (!attachmentCard || !accessories.contains(attachmentCard) || attachmentCard === accessories) {
            return false;
        }
        if (attachmentCard.closest(REPLY_ANCESTOR_SELECTOR)) return false;

        const parsed = parseUrl(anchor.href);
        if (!parsed) return false;
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
        if (!SUPPORTED_EXT_RE.test(parsed.pathname)) return false;

        const isDiscordCdn = /(^|\.)(discordapp\.com|discordapp\.net|discord\.com)$/i.test(parsed.hostname);
        const isAttachmentUrl = /\/(ephemeral-)?attachments\//i.test(parsed.pathname) || anchor.hasAttribute("download");

        return isDiscordCdn && isAttachmentUrl;
    }

    function normalizeKey(urlString) {
        const parsed = parseUrl(urlString);
        return parsed ? `${parsed.origin}${parsed.pathname}` : urlString;
    }

    function getFilename(urlString) {
        const parsed = parseUrl(urlString);
        if (!parsed) return "attachment";
        const raw = parsed.pathname.slice(parsed.pathname.lastIndexOf("/") + 1);
        try {
            return decodeURIComponent(raw) || "attachment";
        } catch {
            return raw || "attachment";
        }
    }

    function findAttachmentContainer(anchor) {
        const accessories = anchor.closest('[id^="message-accessories-"]');
        if (!accessories || accessories.closest(REPLY_ANCESTOR_SELECTOR)) return null;

        const attachmentCard = anchor.closest(ATTACHMENT_CARD_SELECTOR);
        if (!attachmentCard || !accessories.contains(attachmentCard) || attachmentCard === accessories) {
            return null;
        }

        let el = attachmentCard;
        while (el && el.parentElement && el.parentElement !== accessories) {
            el = el.parentElement;
        }
        return el && el.parentElement === accessories ? el : attachmentCard;
    }

    function buildHtmlSrcdoc(rawHtml, consoleToken) {
        const bridgeScript = `<script>(function(){var t=${JSON.stringify(consoleToken)};function f(x){if(x===undefined)return"undefined";if(x===null)return"null";if(typeof x==="string")return x;if(x instanceof Error)return x.stack||x.message||String(x);try{return JSON.stringify(x)}catch(e){return String(x)}}function s(l,a){try{parent.postMessage({__webcordConsole:t,level:l,args:Array.prototype.slice.call(a).map(f)},"*")}catch(e){}}["log","warn","error","info"].forEach(function(k){var o=console[k];console[k]=function(){s(k,arguments);if(o)return o.apply(console,arguments)}});window.addEventListener("error",function(e){s("error",[e.message+(e.lineno?" (line "+e.lineno+")":"")])});window.addEventListener("unhandledrejection",function(e){s("error",["Unhandled rejection: "+f(e.reason)])});window.addEventListener("message",function(e){if(e.source!==parent||!e.data||e.data.__webcordEval!==t||typeof e.data.code!=="string")return;try{var r=(0,eval)(e.data.code);if(r&&typeof r.then==="function"){s("info",["Promise <pending>"]);r.then(function(v){s("result",[f(v)])},function(err){s("error",[f(err)])})}else{s("result",[f(r)])}}catch(err){s("error",[f(err)])}});})();<\/script>`;

        if (/<head[^>]*>/i.test(rawHtml)) {
            return rawHtml.replace(/<head[^>]*>/i, (m) => m + bridgeScript);
        }
        if (/<!doctype[^>]*>/i.test(rawHtml)) {
            return rawHtml.replace(/<!doctype[^>]*>/i, (m) => m + bridgeScript);
        }
        return bridgeScript + rawHtml;
    }

    function buildSvgSrcdoc(rawSvg) {
        return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"><style>html,body{margin:0;padding:12px;width:100%;height:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;background:transparent;}svg{max-width:100%;max-height:100%;width:auto;height:auto;}</style></head><body>${rawSvg}</body></html>`;
    }

    function parseCsv(text) {
        const rows = [];
        let row = [];
        let cell = "";
        let inQuotes = false;

        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (inQuotes) {
                if (ch === '"' && text[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else if (ch === '"') {
                    inQuotes = false;
                } else {
                    cell += ch;
                }
            } else if (ch === '"') {
                inQuotes = true;
            } else if (ch === ",") {
                row.push(cell);
                cell = "";
            } else if (ch === "\r" || ch === "\n") {
                if (ch === "\r" && text[i + 1] === "\n") i++;
                row.push(cell);
                rows.push(row);
                row = [];
                cell = "";
                if (rows.length >= 500) break;
            } else {
                cell += ch;
            }
        }
        if (cell.length > 0 || row.length > 0) {
            row.push(cell);
            rows.push(row);
        }
        return rows;
    }

    function appendInlineMarkdown(parent, text) {
        const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g;
        let lastIndex = 0;
        let match;

        while ((match = tokenRe.exec(text)) !== null) {
            if (match.index > lastIndex) {
                parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
            }
            const token = match[0];
            if (token.startsWith("`")) {
                const code = document.createElement("code");
                code.textContent = token.slice(1, -1);
                parent.appendChild(code);
            } else if (token.startsWith("**")) {
                const strong = document.createElement("strong");
                strong.textContent = token.slice(2, -2);
                parent.appendChild(strong);
            } else if (token.startsWith("[")) {
                const closeBracket = token.indexOf("]");
                const label = token.slice(1, closeBracket);
                const href = match[2];
                const a = document.createElement("a");
                a.href = href;
                a.target = "_blank";
                a.rel = "noopener noreferrer";
                a.textContent = label;
                parent.appendChild(a);
            }
            lastIndex = tokenRe.lastIndex;
        }

        if (lastIndex < text.length) {
            parent.appendChild(document.createTextNode(text.slice(lastIndex)));
        }
    }

    function renderMarkdownDom(text) {
        const container = document.createElement("div");
        container.className = `${PREVIEW_CLASS}-md`;
        const lines = text.replace(/\r\n?/g, "\n").split("\n");
        let inCode = false;
        let codeLines = [];
        let listEl = null;

        function flushList() {
            if (listEl) {
                container.appendChild(listEl);
                listEl = null;
            }
        }

        for (const line of lines) {
            if (line.trim().startsWith("```")) {
                flushList();
                if (inCode) {
                    const pre = document.createElement("pre");
                    pre.textContent = codeLines.join("\n");
                    container.appendChild(pre);
                    codeLines = [];
                    inCode = false;
                } else {
                    inCode = true;
                }
                continue;
            }

            if (inCode) {
                codeLines.push(line);
                continue;
            }

            const heading = line.match(/^(#{1,3})\s+(.*)$/);
            if (heading) {
                flushList();
                const tag = `h${heading[1].length}`;
                const h = document.createElement(tag);
                appendInlineMarkdown(h, heading[2]);
                container.appendChild(h);
                continue;
            }

            const bullet = line.match(/^\s*[-*]\s+(.*)$/);
            if (bullet) {
                if (!listEl) listEl = document.createElement("ul");
                const li = document.createElement("li");
                appendInlineMarkdown(li, bullet[1]);
                listEl.appendChild(li);
                continue;
            }

            flushList();
            if (line.trim() === "") continue;

            const p = document.createElement("p");
            appendInlineMarkdown(p, line);
            container.appendChild(p);
        }

        flushList();
        if (inCode && codeLines.length > 0) {
            const pre = document.createElement("pre");
            pre.textContent = codeLines.join("\n");
            container.appendChild(pre);
        }
        return container;
    }

    function createPreviewElement(initialUrl, matchKey) {
        const root = document.createElement("div");
        root.className = PREVIEW_CLASS;
        root.dataset.matchKey = matchKey;
        root.dataset.fetchUrl = initialUrl;

        const filename = getFilename(initialUrl);
        const ext = getFileExt(initialUrl) || "html";
        const kind = getPreviewKind(ext) || "html";
        const previewLabel = kind === "html" ? "Web Preview" : "Preview";

        const actions = document.createElement("div");
        actions.className = `${PREVIEW_CLASS}-actions`;

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = `${PREVIEW_CLASS}-toggle`;
        toggleBtn.setAttribute("aria-expanded", "false");

        const caretSpan = document.createElement("span");
        caretSpan.textContent = "▶";
        const labelSpan = document.createElement("span");
        labelSpan.textContent = previewLabel;
        const badgeSpan = document.createElement("span");
        badgeSpan.className = `${PREVIEW_CLASS}-badge`;
        badgeSpan.textContent = ext.toUpperCase();

        toggleBtn.append(caretSpan, labelSpan, badgeSpan);
        actions.appendChild(toggleBtn);
        root.appendChild(actions);

        const panel = document.createElement("div");
        panel.className = `${PREVIEW_CLASS}-panel`;
        panel.hidden = true;

        const toolbar = document.createElement("div");
        toolbar.className = `${PREVIEW_CLASS}-toolbar`;

        const title = document.createElement("span");
        title.className = `${PREVIEW_CLASS}-title`;
        title.textContent = filename;

        const toolbarBtns = document.createElement("div");
        toolbarBtns.className = `${PREVIEW_CLASS}-toolbar-btns`;

        let desktopBtn = null;
        let consoleBtn = null;
        let backdropBtn = null;
        let rawBtn = null;
        let copyBtn = null;

        if (kind === "html") {
            desktopBtn = document.createElement("button");
            desktopBtn.type = "button";
            desktopBtn.className = `${PREVIEW_CLASS}-btn`;
            desktopBtn.textContent = "Desktop";
            toolbarBtns.appendChild(desktopBtn);

            consoleBtn = document.createElement("button");
            consoleBtn.type = "button";
            consoleBtn.className = `${PREVIEW_CLASS}-btn`;
            consoleBtn.textContent = "Console";
            toolbarBtns.appendChild(consoleBtn);
        } else if (kind === "svg") {
            backdropBtn = document.createElement("button");
            backdropBtn.type = "button";
            backdropBtn.className = `${PREVIEW_CLASS}-btn`;
            backdropBtn.textContent = "Dark BG";
            toolbarBtns.appendChild(backdropBtn);
        } else if (kind === "md") {
            rawBtn = document.createElement("button");
            rawBtn.type = "button";
            rawBtn.className = `${PREVIEW_CLASS}-btn`;
            rawBtn.textContent = "Raw";
            toolbarBtns.appendChild(rawBtn);
        } else if (kind === "json") {
            copyBtn = document.createElement("button");
            copyBtn.type = "button";
            copyBtn.className = `${PREVIEW_CLASS}-btn`;
            copyBtn.textContent = "Copy";
            toolbarBtns.appendChild(copyBtn);
        }

        const fullscreenBtn = document.createElement("button");
        fullscreenBtn.type = "button";
        fullscreenBtn.className = `${PREVIEW_CLASS}-btn`;
        fullscreenBtn.textContent = "Full";

        const reloadBtn = document.createElement("button");
        reloadBtn.type = "button";
        reloadBtn.className = `${PREVIEW_CLASS}-btn`;
        reloadBtn.textContent = "Reload";

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = `${PREVIEW_CLASS}-btn`;
        closeBtn.textContent = "Hide";

        toolbarBtns.append(fullscreenBtn, reloadBtn, closeBtn);
        toolbar.append(title, toolbarBtns);

        const body = document.createElement("div");
        body.className = `${PREVIEW_CLASS}-body`;

        const consoleEl = document.createElement("div");
        consoleEl.className = `${PREVIEW_CLASS}-console`;
        consoleEl.hidden = true;

        const consoleLogsEl = document.createElement("div");
        consoleLogsEl.className = `${PREVIEW_CLASS}-console-logs`;

        const consoleInputBar = document.createElement("div");
        consoleInputBar.className = `${PREVIEW_CLASS}-console-inputbar`;

        const consolePrompt = document.createElement("span");
        consolePrompt.className = `${PREVIEW_CLASS}-console-prompt`;
        consolePrompt.textContent = ">";

        const consoleInput = document.createElement("input");
        consoleInput.type = "text";
        consoleInput.className = `${PREVIEW_CLASS}-console-input`;
        consoleInput.placeholder = "Evaluate JS in preview…";
        consoleInput.setAttribute("autocomplete", "off");
        consoleInput.setAttribute("autocorrect", "off");
        consoleInput.setAttribute("autocapitalize", "off");
        consoleInput.setAttribute("spellcheck", "false");

        const consoleRunBtn = document.createElement("button");
        consoleRunBtn.type = "button";
        consoleRunBtn.className = `${PREVIEW_CLASS}-btn`;
        consoleRunBtn.textContent = "Run";

        consoleInputBar.append(consolePrompt, consoleInput, consoleRunBtn);
        consoleEl.append(consoleLogsEl, consoleInputBar);

        const resizeHandle = document.createElement("div");
        resizeHandle.className = `${PREVIEW_CLASS}-resize-handle`;
        resizeHandle.title = "Drag to resize preview";
        const grip = document.createElement("div");
        grip.className = `${PREVIEW_CLASS}-resize-grip`;
        resizeHandle.appendChild(grip);

        panel.append(toolbar, body, consoleEl, resizeHandle);
        root.appendChild(panel);

        let expanded = false;
        let isFullscreen = false;
        let desktopMode = false;
        let showConsole = false;
        let svgDarkBg = false;
        let showRawMd = false;
        let hasMountedContent = false;
        let panelHeight = DEFAULT_HEIGHT;
        let cachedText = null;
        let activeController = null;
        let activeFrame = null;
        let activeContainerWrap = null;
        let frameResizeObserver = null;
        let consoleToken = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        let consoleListener = null;
        let placeholderEl = null;
        let pushedHistoryState = false;
        let ignoringNextPopState = false;
        let popStateCleanupTimer = null;

        function syncFullscreenViewport() {
            if (!isFullscreen) {
                root.style.top = "";
                root.style.left = "";
                root.style.width = "";
                root.style.height = "";
                return;
            }
            const vv = window.visualViewport;
            if (vv) {
                root.style.top = `${vv.offsetTop}px`;
                root.style.left = `${vv.offsetLeft}px`;
                root.style.width = `${vv.width}px`;
                root.style.height = `${vv.height}px`;
            } else {
                root.style.top = "0px";
                root.style.left = "0px";
                root.style.width = "100vw";
                root.style.height = "100dvh";
            }
            requestAnimationFrame(applyDesktopViewport);
        }

        function onFullscreenPopState(e) {
            if (ignoringNextPopState) {
                ignoringNextPopState = false;
                if (popStateCleanupTimer) {
                    clearTimeout(popStateCleanupTimer);
                    popStateCleanupTimer = null;
                }
                e.stopImmediatePropagation?.();
                window.removeEventListener("popstate", onFullscreenPopState, true);
                return;
            }
            if (!isFullscreen) return;
            e.stopImmediatePropagation?.();
            pushedHistoryState = false;
            setFullscreenUI(false, { fromPopState: true });
        }

        function onFullscreenKeyDown(e) {
            if (!isFullscreen) return;
            if (e.key === "Escape" || e.key === "GoBack" || e.key === "BrowserBack") {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation?.();
                setFullscreenUI(false, { fromPopState: false });
            }
        }

        function portalToBody() {
            if (!document.body || root.parentNode === document.body) return;
            if (!placeholderEl && root.parentNode) {
                placeholderEl = document.createElement("div");
                placeholderEl.className = PLACEHOLDER_CLASS;
                placeholderEl.dataset.matchKey = matchKey;
                root.parentNode.insertBefore(placeholderEl, root);
                previewPlaceholders.set(root, placeholderEl);
            }
            moveElementPreservingState(document.body, root, null);
        }

        function restoreFromBody() {
            if (placeholderEl && placeholderEl.parentNode) {
                moveElementPreservingState(placeholderEl.parentNode, root, placeholderEl);
                placeholderEl.remove();
            }
            placeholderEl = null;
            previewPlaceholders.delete(root);
        }

        function detachConsoleListener() {
            if (consoleListener) {
                window.removeEventListener("message", consoleListener);
                consoleListener = null;
            }
        }

        function appendConsoleLine(level, text) {
            if (consoleLogsEl.childElementCount >= MAX_CONSOLE_LOGS) {
                consoleLogsEl.firstElementChild?.remove();
            }
            const line = document.createElement("div");
            let levelClass = "";
            if (level === "warn") levelClass = " is-warn";
            else if (level === "error") levelClass = " is-error";
            else if (level === "cmd") levelClass = " is-cmd";
            else if (level === "result") levelClass = " is-result";

            line.className = `${PREVIEW_CLASS}-console-line${levelClass}`;
            if (level === "cmd") {
                line.textContent = `> ${text}`;
            } else if (level === "result") {
                line.textContent = `← ${text}`;
            } else {
                line.textContent = `[${level}] ${text}`;
            }
            consoleLogsEl.appendChild(line);
            consoleLogsEl.scrollTop = consoleLogsEl.scrollHeight;
        }

        function applyDesktopViewport() {
            if (kind !== "html" || !activeFrame || !activeContainerWrap) return;

            if (!desktopMode) {
                activeFrame.style.width = "100%";
                activeFrame.style.height = "100%";
                activeFrame.style.transform = "none";
                activeFrame.style.transformOrigin = "0 0";
                return;
            }

            const wrapperWidth = activeContainerWrap.clientWidth;
            const wrapperHeight = activeContainerWrap.clientHeight;
            if (wrapperWidth > 0 && wrapperHeight > 0) {
                const scale = wrapperWidth / DESKTOP_WIDTH;
                activeFrame.style.width = `${DESKTOP_WIDTH}px`;
                activeFrame.style.height = `${wrapperHeight / scale}px`;
                activeFrame.style.transform = `scale(${scale})`;
                activeFrame.style.transformOrigin = "0 0";
            }
        }

        function syncPanelHeight() {
            if (!hasMountedContent || isFullscreen) {
                panel.style.height = "";
            } else {
                panel.style.height = `${panelHeight}px`;
            }
        }

        function setFullscreenUI(nextFullscreen, options = {}) {
            const fromPopState = !!options.fromPopState;
            if (nextFullscreen === isFullscreen) return false;

            if (nextFullscreen) {
                if (typeof activeFullscreenExit === "function") {
                    activeFullscreenExit();
                }
                isFullscreen = true;
                activeFullscreenExit = () => setFullscreenUI(false, { fromPopState: false });
                portalToBody();
                root.classList.add("is-fullscreen");
                fullscreenBtn.textContent = "Exit";
                fullscreenBtn.classList.add("is-active");

                if (!pushedHistoryState && typeof history?.pushState === "function") {
                    try {
                        const baseState = history.state && typeof history.state === "object" ? history.state : {};
                        history.pushState({ ...baseState, htmlPreviewFull: true }, "");
                        pushedHistoryState = true;
                    } catch {
                        pushedHistoryState = false;
                    }
                }

                window.addEventListener("popstate", onFullscreenPopState, true);
                window.addEventListener("keydown", onFullscreenKeyDown, true);
                if (window.visualViewport) {
                    window.visualViewport.addEventListener("resize", syncFullscreenViewport);
                    window.visualViewport.addEventListener("scroll", syncFullscreenViewport);
                }
                syncFullscreenViewport();
            } else {
                isFullscreen = false;
                activeFullscreenExit = null;
                root.classList.remove("is-fullscreen");
                fullscreenBtn.textContent = "Full";
                fullscreenBtn.classList.remove("is-active");
                syncFullscreenViewport();
                restoreFromBody();

                window.removeEventListener("keydown", onFullscreenKeyDown, true);
                if (window.visualViewport) {
                    window.visualViewport.removeEventListener("resize", syncFullscreenViewport);
                    window.visualViewport.removeEventListener("scroll", syncFullscreenViewport);
                }

                if (!fromPopState && pushedHistoryState && history.state?.htmlPreviewFull) {
                    pushedHistoryState = false;
                    ignoringNextPopState = true;
                    popStateCleanupTimer = setTimeout(() => {
                        ignoringNextPopState = false;
                        popStateCleanupTimer = null;
                        window.removeEventListener("popstate", onFullscreenPopState, true);
                    }, 500);
                    try {
                        history.back();
                    } catch {
                        ignoringNextPopState = false;
                        if (popStateCleanupTimer) {
                            clearTimeout(popStateCleanupTimer);
                            popStateCleanupTimer = null;
                        }
                        window.removeEventListener("popstate", onFullscreenPopState, true);
                    }
                } else {
                    pushedHistoryState = false;
                    ignoringNextPopState = false;
                    window.removeEventListener("popstate", onFullscreenPopState, true);
                }
            }

            syncPanelHeight();
            if (hasMountedContent) {
                resizeHandle.hidden = isFullscreen;
            }
            requestAnimationFrame(applyDesktopViewport);
            return true;
        }

        root.__webcordExitFullscreen = () => setFullscreenUI(false, { fromPopState: false });

        function setExpandedUI(isOpen) {
            expanded = isOpen;
            if (!isOpen && isFullscreen) {
                setFullscreenUI(false);
            }
            root.classList.toggle("is-expanded", isOpen);
            actions.hidden = isOpen;
            panel.hidden = !isOpen;
            toggleBtn.setAttribute("aria-expanded", String(isOpen));
            caretSpan.textContent = isOpen ? "▼" : "▶";
            labelSpan.textContent = isOpen ? "Hide Preview" : previewLabel;
        }

        function clearBody() {
            detachConsoleListener();
            if (frameResizeObserver) {
                frameResizeObserver.disconnect();
                frameResizeObserver = null;
            }
            hasMountedContent = false;
            activeFrame = null;
            activeContainerWrap = null;
            panel.style.height = "";
            body.replaceChildren();
        }

        function showStatus(text, isError = false, allowRetry = false) {
            clearBody();
            consoleEl.hidden = true;
            resizeHandle.hidden = true;
            const status = document.createElement("div");
            status.className = isError ? `${PREVIEW_CLASS}-status is-error` : `${PREVIEW_CLASS}-status`;

            const msg = document.createElement("span");
            msg.textContent = text;
            status.appendChild(msg);

            if (allowRetry) {
                const retryBtn = document.createElement("button");
                retryBtn.type = "button";
                retryBtn.className = `${PREVIEW_CLASS}-btn`;
                retryBtn.textContent = "Retry";
                retryBtn.addEventListener("click", () => loadAndRender(true));
                status.appendChild(retryBtn);
            }

            body.appendChild(status);
        }

        function observeFrameWrapper(frameWrap) {
            if (typeof ResizeObserver === "undefined") return;
            frameResizeObserver = new ResizeObserver(() => {
                applyDesktopViewport();
            });
            frameResizeObserver.observe(frameWrap);
        }

        function mountContent(rawText) {
            clearBody();
            hasMountedContent = true;
            syncPanelHeight();

            if (kind === "html" || kind === "svg") {
                const frameWrap = document.createElement("div");
                frameWrap.className = `${PREVIEW_CLASS}-frame-wrap${kind === "svg" && svgDarkBg ? " is-svg-dark" : ""}`;

                const iframe = document.createElement("iframe");
                iframe.className = `${PREVIEW_CLASS}-frame`;
                iframe.setAttribute("referrerpolicy", "no-referrer");

                if (kind === "html") {
                    consoleToken = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
                    consoleLogsEl.replaceChildren();
                    appendConsoleLine("info", "Console attached to sandboxed frame.");
                    consoleEl.hidden = !showConsole;

                    consoleListener = (event) => {
                        if (event.source !== iframe.contentWindow) return;
                        const data = event.data;
                        if (!data || data.__webcordConsole !== consoleToken) return;
                        appendConsoleLine(data.level || "log", Array.isArray(data.args) ? data.args.join(" ") : "");
                    };
                    window.addEventListener("message", consoleListener);

                    iframe.setAttribute("sandbox", "allow-scripts");
                    iframe.srcdoc = buildHtmlSrcdoc(rawText, consoleToken);
                } else {
                    consoleEl.hidden = true;
                    iframe.setAttribute("sandbox", "");
                    iframe.srcdoc = buildSvgSrcdoc(rawText);
                }

                frameWrap.appendChild(iframe);
                body.appendChild(frameWrap);
                activeFrame = iframe;
                activeContainerWrap = frameWrap;
                observeFrameWrapper(frameWrap);
                requestAnimationFrame(applyDesktopViewport);
                resizeHandle.hidden = isFullscreen;
                return;
            }

            consoleEl.hidden = true;
            const textWrap = document.createElement("div");
            textWrap.className = `${PREVIEW_CLASS}-text-wrap`;

            if (kind === "json") {
                const pre = document.createElement("pre");
                pre.className = `${PREVIEW_CLASS}-pre`;
                try {
                    pre.textContent = JSON.stringify(JSON.parse(rawText), null, 2);
                } catch {
                    pre.textContent = rawText;
                }
                textWrap.appendChild(pre);
            } else if (kind === "csv") {
                const rows = parseCsv(rawText);
                const table = document.createElement("table");
                table.className = `${PREVIEW_CLASS}-table`;
                rows.forEach((cols, rowIndex) => {
                    const tr = document.createElement("tr");
                    for (const col of cols) {
                        const cell = document.createElement(rowIndex === 0 ? "th" : "td");
                        cell.textContent = col;
                        tr.appendChild(cell);
                    }
                    table.appendChild(tr);
                });
                textWrap.appendChild(table);
            } else if (kind === "md" && !showRawMd) {
                textWrap.appendChild(renderMarkdownDom(rawText));
            } else {
                const pre = document.createElement("pre");
                pre.className = `${PREVIEW_CLASS}-pre`;
                pre.textContent = rawText;
                textWrap.appendChild(pre);
            }

            body.appendChild(textWrap);
            activeContainerWrap = textWrap;
            resizeHandle.hidden = isFullscreen;
        }

        async function loadAndRender(forceReload) {
            if (!expanded) return;

            if (cachedText !== null && !forceReload) {
                mountContent(cachedText);
                return;
            }

            if (activeController) {
                activeController.abort();
            }
            const controller = new AbortController();
            activeController = controller;

            showStatus("Loading preview…");

            try {
                const fetchUrl = root.dataset.fetchUrl || initialUrl;
                const response = await fetch(fetchUrl, {
                    credentials: "omit",
                    signal: controller.signal
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}`);
                }

                const contentLength = Number(response.headers.get("content-length") || "0");
                if (contentLength > MAX_PREVIEW_BYTES) {
                    throw new Error("Attachment exceeds 5 MB preview limit.");
                }

                const text = await response.text();
                if (text.length > MAX_PREVIEW_BYTES) {
                    throw new Error("Attachment exceeds 5 MB preview limit.");
                }

                if (controller.signal.aborted || !expanded || !root.isConnected) return;

                cachedText = text;
                mountContent(cachedText);
            } catch (err) {
                if (controller.signal.aborted || err?.name === "AbortError") return;
                if (!expanded || !root.isConnected) return;
                const message = err instanceof Error ? err.message : String(err);
                showStatus(`Failed to load preview: ${message}`, true, true);
            } finally {
                if (activeController === controller) {
                    activeController = null;
                }
            }
        }

        function runConsoleExpression() {
            const code = consoleInput.value;
            if (!code.trim()) return;
            appendConsoleLine("cmd", code);
            consoleInput.value = "";
            if (!activeFrame || !activeFrame.contentWindow) {
                appendConsoleLine("error", "Preview frame is not ready.");
                return;
            }
            activeFrame.contentWindow.postMessage({
                __webcordEval: consoleToken,
                code
            }, "*");
        }

        function collapse() {
            if (activeController) {
                activeController.abort();
                activeController = null;
            }
            if (hasMountedContent && !isFullscreen) {
                const currentHeight = Math.round(panel.getBoundingClientRect().height);
                if (currentHeight >= MIN_HEIGHT) {
                    panelHeight = currentHeight;
                }
            }
            consoleEl.hidden = true;
            clearBody();
            setExpandedUI(false);
        }

        toggleBtn.addEventListener("click", () => {
            if (expanded) {
                collapse();
            } else {
                setExpandedUI(true);
                loadAndRender(false);
            }
        });

        if (desktopBtn) {
            desktopBtn.addEventListener("click", () => {
                desktopMode = !desktopMode;
                desktopBtn.classList.toggle("is-active", desktopMode);
                applyDesktopViewport();
            });
        }

        if (consoleBtn) {
            consoleBtn.addEventListener("click", () => {
                showConsole = !showConsole;
                consoleBtn.classList.toggle("is-active", showConsole);
                consoleEl.hidden = !showConsole;
                if (showConsole && !isFullscreen && panelHeight < MIN_HEIGHT_WITH_CONSOLE) {
                    panelHeight = DEFAULT_HEIGHT;
                    syncPanelHeight();
                }
                requestAnimationFrame(applyDesktopViewport);
            });
        }

        for (const evName of ["touchstart", "pointerdown", "mousedown", "click"]) {
            consoleEl.addEventListener(evName, (e) => {
                e.stopPropagation();
            });
            consoleInput.addEventListener(evName, (e) => {
                e.stopPropagation();
                try {
                    consoleInput.focus({ preventScroll: true });
                } catch {
                    consoleInput.focus();
                }
            });
        }
        for (const keyEv of ["keydown", "keyup", "keypress"]) {
            consoleInput.addEventListener(keyEv, (e) => {
                e.stopPropagation();
            });
        }

        consoleRunBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            runConsoleExpression();
            try {
                consoleInput.focus({ preventScroll: true });
            } catch {
                consoleInput.focus();
            }
        });
        consoleInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                runConsoleExpression();
            }
        });

        if (backdropBtn) {
            backdropBtn.addEventListener("click", () => {
                svgDarkBg = !svgDarkBg;
                backdropBtn.classList.toggle("is-active", svgDarkBg);
                if (activeContainerWrap) {
                    activeContainerWrap.classList.toggle("is-svg-dark", svgDarkBg);
                }
            });
        }

        if (rawBtn) {
            rawBtn.addEventListener("click", () => {
                showRawMd = !showRawMd;
                rawBtn.classList.toggle("is-active", showRawMd);
                if (cachedText !== null && expanded) {
                    mountContent(cachedText);
                }
            });
        }

        if (copyBtn) {
            copyBtn.addEventListener("click", async () => {
                if (cachedText === null) return;
                try {
                    let formatted = cachedText;
                    try {
                        formatted = JSON.stringify(JSON.parse(cachedText), null, 2);
                    } catch {
                        // Keep raw text if invalid JSON
                    }
                    await navigator.clipboard.writeText(formatted);
                    copyBtn.textContent = "Copied";
                    setTimeout(() => {
                        copyBtn.textContent = "Copy";
                    }, 1500);
                } catch {
                    // Ignore clipboard errors
                }
            });
        }

        fullscreenBtn.addEventListener("click", () => {
            setFullscreenUI(!isFullscreen);
        });

        reloadBtn.addEventListener("click", () => {
            if (!expanded) setExpandedUI(true);
            cachedText = null;
            loadAndRender(true);
        });

        closeBtn.addEventListener("click", collapse);

        resizeHandle.addEventListener("pointerdown", (e) => {
            if (!hasMountedContent || isFullscreen) return;
            if (e.pointerType === "mouse" && e.button !== 0) return;

            e.preventDefault();
            try {
                resizeHandle.setPointerCapture(e.pointerId);
            } catch {
                // Ignore if pointer capture is unavailable
            }

            const startY = e.clientY;
            const startHeight = panel.getBoundingClientRect().height || panelHeight;
            if (activeFrame) activeFrame.style.pointerEvents = "none";

            const onMove = (moveEvent) => {
                const minAllowed = showConsole && kind === "html" ? MIN_HEIGHT_WITH_CONSOLE : MIN_HEIGHT;
                const maxAllowed = Math.max(300, Math.floor(window.innerHeight * 0.85));
                panelHeight = Math.min(maxAllowed, Math.max(minAllowed, Math.round(startHeight + (moveEvent.clientY - startY))));
                panel.style.height = `${panelHeight}px`;
            };

            const onEnd = () => {
                if (activeFrame) activeFrame.style.pointerEvents = "";
                window.removeEventListener("pointermove", onMove);
                window.removeEventListener("pointerup", onEnd);
                window.removeEventListener("pointercancel", onEnd);
            };

            window.addEventListener("pointermove", onMove);
            window.addEventListener("pointerup", onEnd);
            window.addEventListener("pointercancel", onEnd);
        });

        return root;
    }

    function containerHasMatchingLink(container, matchKey) {
        if (!container || !container.isConnected) return false;
        const links = container.querySelectorAll("a[href]");
        for (const link of links) {
            if (isPreviewableAttachmentLink(link) && normalizeKey(link.href) === matchKey) {
                return link.href;
            }
        }
        return null;
    }

    function scanAttachments() {
        injectStyles();

        const existingPreviews = document.querySelectorAll(`.${PREVIEW_CLASS}`);
        for (const preview of existingPreviews) {
            const anchorNode = previewPlaceholders.get(preview) || preview;
            let owner = anchorNode.previousElementSibling;
            while (owner && (owner.classList.contains(PREVIEW_CLASS) || owner.classList.contains(PLACEHOLDER_CLASS))) {
                owner = owner.previousElementSibling;
            }
            const matchKey = preview.dataset.matchKey;
            const latestHref = containerHasMatchingLink(owner, matchKey);
            if (!latestHref) {
                preview.__webcordExitFullscreen?.();
                preview.remove();
            } else {
                preview.dataset.fetchUrl = latestHref;
            }
        }

        const anchors = document.querySelectorAll('[id^="message-accessories-"] a[href]');
        const seenInScan = new Map();

        for (const anchor of anchors) {
            if (!isPreviewableAttachmentLink(anchor)) continue;

            const container = findAttachmentContainer(anchor);
            if (!container) continue;

            const matchKey = normalizeKey(anchor.href);
            let keysForContainer = seenInScan.get(container);
            if (!keysForContainer) {
                keysForContainer = new Set();
                seenInScan.set(container, keysForContainer);
            }
            if (keysForContainer.has(matchKey)) continue;
            keysForContainer.add(matchKey);

            let alreadyAttached = false;
            let cursor = container.nextElementSibling;
            while (cursor && (cursor.classList.contains(PREVIEW_CLASS) || cursor.classList.contains(PLACEHOLDER_CLASS))) {
                if (cursor.dataset.matchKey === matchKey) {
                    cursor.dataset.fetchUrl = anchor.href;
                    alreadyAttached = true;
                    break;
                }
                cursor = cursor.nextElementSibling;
            }
            if (alreadyAttached) continue;

            const previewEl = createPreviewElement(anchor.href, matchKey);
            container.insertAdjacentElement("afterend", previewEl);
        }
    }

    let scanScheduled = false;
    function scheduleScan() {
        if (scanScheduled) return;
        scanScheduled = true;
        requestAnimationFrame(() => {
            scanScheduled = false;
            scanAttachments();
        });
    }

    function startObserver() {
        scanAttachments();
        const target = document.body || document.documentElement;
        if (!target) return;

        const observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                if (mutation.type === "childList" && (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0)) {
                    scheduleScan();
                    return;
                }
            }
        });
        observer.observe(target, { childList: true, subtree: true });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", startObserver, { once: true });
    } else {
        startObserver();
    }
})();
