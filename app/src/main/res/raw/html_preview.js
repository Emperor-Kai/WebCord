!(() => {
    if (!/^https:\/\/(?:ptb\.|canary\.)?discord\.com$/i.test(location.origin)) return;
    if (window.__VENDROID_HTML_PREVIEW__) return;
    window.__VENDROID_HTML_PREVIEW__ = true;

    const STYLE_ID = "vendroid-html-preview-styles";
    const PREVIEW_CLASS = "vendroid-html-preview";
    const MAX_PREVIEW_BYTES = 5 * 1024 * 1024;
    const DEFAULT_HEIGHT = 420;
    const MIN_HEIGHT = 120;
    const REPLY_ANCESTOR_SELECTOR = '[class*="repliedMessage"], [id*="message-reply"], [class*="repliedTextPreview"], [class*="repliedTextContent"]';
    const ATTACHMENT_CARD_SELECTOR = '[class*="nonMediaAttachment"], [class*="messageAttachment"], [class*="attachmentInner"], [class*="attachment_"], [class*="attachment-"], [class*="file_"], [class*="file-"], [class*="fileWrapper"], [class*="fileNameLink"], [class*="textContainer"], [class*="mosaicItem"]';

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const parent = document.head || document.documentElement;
        if (!parent) return;

        const style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent = `
            .${PREVIEW_CLASS} {
                position: relative;
                display: block;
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
                padding: 8px;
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
                background-color: #1e1f22;
                color: #f2f3f5;
                font-size: 13px;
                font-weight: 500;
                line-height: 1.2;
                cursor: pointer;
                -webkit-tap-highlight-color: transparent;
            }
            .${PREVIEW_CLASS}-toggle:hover {
                background-color: #2b2d31;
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
                display: block;
                width: 100%;
                box-sizing: border-box;
                margin-top: 8px;
                z-index: 1;
                border-radius: 8px;
                border: 1px solid rgba(255, 255, 255, 0.14);
                background-color: #1e1f22;
                overflow: hidden;
            }
            .${PREVIEW_CLASS}-toolbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 6px 10px;
                background-color: #111214;
                border-bottom: 1px solid rgba(255, 255, 255, 0.08);
                color: #f2f3f5;
                font-size: 12px;
            }
            .${PREVIEW_CLASS}-title {
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                color: #b5bac1;
            }
            .${PREVIEW_CLASS}-toolbar-btns {
                display: flex;
                align-items: center;
                gap: 6px;
                flex-shrink: 0;
            }
            .${PREVIEW_CLASS}-btn {
                padding: 3px 8px;
                border-radius: 4px;
                border: 1px solid rgba(255, 255, 255, 0.14);
                background-color: #2b2d31;
                color: #f2f3f5;
                font-size: 12px;
                cursor: pointer;
                -webkit-tap-highlight-color: transparent;
            }
            .${PREVIEW_CLASS}-btn:hover {
                background-color: #35373c;
            }
            .${PREVIEW_CLASS}-frame-wrap {
                position: relative;
                display: block;
                width: 100%;
                height: ${DEFAULT_HEIGHT}px;
                min-height: ${MIN_HEIGHT}px;
                resize: vertical;
                overflow: hidden;
                background-color: #ffffff;
            }
            .${PREVIEW_CLASS}-frame {
                display: block;
                width: 100%;
                height: ${DEFAULT_HEIGHT}px;
                border: 0;
                background-color: #ffffff;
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

    function isHtmlAttachmentLink(anchor) {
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
        if (!/\.html?$/i.test(parsed.pathname)) return false;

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
        if (!parsed) return "attachment.html";
        const raw = parsed.pathname.slice(parsed.pathname.lastIndexOf("/") + 1);
        try {
            return decodeURIComponent(raw) || "attachment.html";
        } catch {
            return raw || "attachment.html";
        }
    }

    function findAttachmentContainer(anchor) {
        const accessories = anchor.closest('[id^="message-accessories-"]');
        if (!accessories || accessories.closest(REPLY_ANCESTOR_SELECTOR)) return null;

        const attachmentCard = anchor.closest(ATTACHMENT_CARD_SELECTOR);
        if (!attachmentCard || !accessories.contains(attachmentCard) || attachmentCard === accessories) {
            return null;
        }

        // Insert directly below the top-level attachment block inside message-accessories
        // so fixed-height/grid mosaic wrappers cannot clip or overlap subsequent messages.
        let el = attachmentCard;
        while (el && el.parentElement && el.parentElement !== accessories) {
            el = el.parentElement;
        }
        return el && el.parentElement === accessories ? el : attachmentCard;
    }

    function createPreviewElement(initialUrl, matchKey) {
        const root = document.createElement("div");
        root.className = PREVIEW_CLASS;
        root.dataset.matchKey = matchKey;
        root.dataset.fetchUrl = initialUrl;

        const filename = getFilename(initialUrl);
        const ext = filename.toLowerCase().endsWith(".htm") ? "HTM" : "HTML";

        const actions = document.createElement("div");
        actions.className = `${PREVIEW_CLASS}-actions`;

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = `${PREVIEW_CLASS}-toggle`;
        toggleBtn.setAttribute("aria-expanded", "false");

        const caretSpan = document.createElement("span");
        caretSpan.textContent = "▶";
        const labelSpan = document.createElement("span");
        labelSpan.textContent = "Web Preview";
        const badgeSpan = document.createElement("span");
        badgeSpan.className = `${PREVIEW_CLASS}-badge`;
        badgeSpan.textContent = ext;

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

        const reloadBtn = document.createElement("button");
        reloadBtn.type = "button";
        reloadBtn.className = `${PREVIEW_CLASS}-btn`;
        reloadBtn.textContent = "Reload";

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = `${PREVIEW_CLASS}-btn`;
        closeBtn.textContent = "Close";

        toolbarBtns.append(reloadBtn, closeBtn);
        toolbar.append(title, toolbarBtns);

        const body = document.createElement("div");

        const resizeHandle = document.createElement("div");
        resizeHandle.className = `${PREVIEW_CLASS}-resize-handle`;
        resizeHandle.title = "Drag to resize preview";
        const grip = document.createElement("div");
        grip.className = `${PREVIEW_CLASS}-resize-grip`;
        resizeHandle.appendChild(grip);

        panel.append(toolbar, body, resizeHandle);
        root.appendChild(panel);

        let expanded = false;
        let frameHeight = DEFAULT_HEIGHT;
        let cachedHtml = null;
        let activeController = null;
        let activeFrame = null;
        let activeFrameWrap = null;
        let frameResizeObserver = null;

        function setExpandedUI(isOpen) {
            expanded = isOpen;
            root.classList.toggle("is-expanded", isOpen);
            panel.hidden = !isOpen;
            toggleBtn.setAttribute("aria-expanded", String(isOpen));
            caretSpan.textContent = isOpen ? "▼" : "▶";
            labelSpan.textContent = isOpen ? "Hide Preview" : "Web Preview";
        }

        function clearBody() {
            if (frameResizeObserver) {
                frameResizeObserver.disconnect();
                frameResizeObserver = null;
            }
            activeFrame = null;
            activeFrameWrap = null;
            body.replaceChildren();
        }

        function showStatus(text, isError = false, allowRetry = false) {
            clearBody();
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

        function mountFrame(html) {
            clearBody();
            const frameWrap = document.createElement("div");
            frameWrap.className = `${PREVIEW_CLASS}-frame-wrap`;
            frameWrap.style.height = `${frameHeight}px`;

            const iframe = document.createElement("iframe");
            iframe.className = `${PREVIEW_CLASS}-frame`;
            iframe.style.height = `${frameHeight}px`;
            iframe.setAttribute("sandbox", "allow-scripts");
            iframe.setAttribute("referrerpolicy", "no-referrer");
            iframe.srcdoc = html;

            frameWrap.appendChild(iframe);
            body.appendChild(frameWrap);

            activeFrame = iframe;
            activeFrameWrap = frameWrap;
            if (typeof ResizeObserver !== "undefined") {
                frameResizeObserver = new ResizeObserver((entries) => {
                    for (const entry of entries) {
                        const h = Math.round(entry.contentRect.height);
                        if (h >= MIN_HEIGHT && activeFrame === iframe) {
                            frameHeight = h;
                            iframe.style.height = `${h}px`;
                        }
                    }
                });
                frameResizeObserver.observe(frameWrap);
            }
            resizeHandle.hidden = false;
        }

        async function loadAndRender(forceReload) {
            if (!expanded) return;

            if (cachedHtml !== null && !forceReload) {
                mountFrame(cachedHtml);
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

                cachedHtml = text;
                mountFrame(cachedHtml);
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

        function collapse() {
            if (activeController) {
                activeController.abort();
                activeController = null;
            }
            if (activeFrameWrap) {
                const currentHeight = Math.round(activeFrameWrap.getBoundingClientRect().height);
                if (currentHeight >= MIN_HEIGHT) {
                    frameHeight = currentHeight;
                }
            }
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

        reloadBtn.addEventListener("click", () => {
            if (!expanded) setExpandedUI(true);
            cachedHtml = null;
            loadAndRender(true);
        });

        closeBtn.addEventListener("click", collapse);

        resizeHandle.addEventListener("pointerdown", (e) => {
            if (!activeFrameWrap) return;
            if (e.pointerType === "mouse" && e.button !== 0) return;

            e.preventDefault();
            try {
                resizeHandle.setPointerCapture(e.pointerId);
            } catch {
                // Ignore if pointer capture is unavailable
            }

            const startY = e.clientY;
            const startHeight = activeFrameWrap.getBoundingClientRect().height || frameHeight;
            if (activeFrame) activeFrame.style.pointerEvents = "none";

            const onMove = (moveEvent) => {
                if (!activeFrameWrap) return;
                const maxHeight = Math.max(240, Math.floor(window.innerHeight * 0.8));
                frameHeight = Math.min(maxHeight, Math.max(MIN_HEIGHT, Math.round(startHeight + (moveEvent.clientY - startY))));
                activeFrameWrap.style.height = `${frameHeight}px`;
                if (activeFrame) activeFrame.style.height = `${frameHeight}px`;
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
            if (isHtmlAttachmentLink(link) && normalizeKey(link.href) === matchKey) {
                return link.href;
            }
        }
        return null;
    }

    function scanAttachments() {
        injectStyles();

        // Clean up orphaned previews if Discord removed or rewrote their attachment card
        const existingPreviews = document.querySelectorAll(`.${PREVIEW_CLASS}`);
        for (const preview of existingPreviews) {
            let owner = preview.previousElementSibling;
            while (owner && owner.classList.contains(PREVIEW_CLASS)) {
                owner = owner.previousElementSibling;
            }
            const matchKey = preview.dataset.matchKey;
            const latestHref = containerHasMatchingLink(owner, matchKey);
            if (!latestHref) {
                preview.remove();
            } else {
                preview.dataset.fetchUrl = latestHref;
            }
        }

        const anchors = document.querySelectorAll('[id^="message-accessories-"] a[href]');
        const seenInScan = new Map();

        for (const anchor of anchors) {
            if (!isHtmlAttachmentLink(anchor)) continue;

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

            // Check immediate preview siblings following the attachment card
            let alreadyAttached = false;
            let cursor = container.nextElementSibling;
            while (cursor && cursor.classList.contains(PREVIEW_CLASS)) {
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
