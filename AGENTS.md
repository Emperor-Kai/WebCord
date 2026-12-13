# STRICT AI ENGINEERING PROTOCOL

## 1. Plan & Scope First
- Before editing code, list the exact files and root causes in <= 5 bullets.
- Touch ONLY files directly required for the task. Never refactor unrelated code or reformat entire files.

## 2. Android & WebView Guardrails
- DOM State: Never reparent mounted `<iframe>` nodes across DOM trees (causes WebView reload/state loss).
- Mobile Viewports: Always account for Android system insets (`safe-area-inset-*`), `visualViewport` keyboard resizing, opaque backgrounds, and max `z-index` isolation.
- Event Isolation: Stop event propagation (`stopPropagation` / `stopImmediatePropagation`) on custom inputs/back-navigation (`popstate` capture) so host apps (like Discord) do not steal focus or routing.
- Architecture: Keep all native/Gradle tooling compatible with ARM64 Termux (`assembleDebug`).

## 3. Mandatory Pre-Completion Gate (DO NOT SKIP)
Before telling the user you are finished, you MUST run:
1. `git diff --stat` to verify zero unintended file modifications.
2. Any JS/TS syntax check (`node --check <file>` or `tsc --noEmit` if applicable) on injected scripts.
3. `./gradlew assembleDebug` and fix every compiler/lint error yourself until `BUILD SUCCESSFUL`.
