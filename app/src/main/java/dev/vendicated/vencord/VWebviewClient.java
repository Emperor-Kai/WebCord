package dev.vendicated.vencord;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.view.View;
import android.webkit.*;

import androidx.annotation.Nullable;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.*;

public class VWebviewClient extends WebViewClient {
    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        var url = request.getUrl();
        if (Utils.isDiscordUrl(url) || "about:blank".equals(url.toString())) {
            return false;
        }

        var ctx = view.getContext();
        if (VendroidSettings.isConfirmExternalLinksEnabled(ctx)
                && ctx instanceof Activity
                && !((Activity) ctx).isFinishing()) {
            new AlertDialog.Builder(ctx)
                    .setTitle(R.string.open_external_link_title)
                    .setMessage(url.toString())
                    .setPositiveButton(R.string.open, (dialog, which) -> launchExternalUrl(ctx, url))
                    .setNegativeButton(android.R.string.cancel, null)
                    .show();
            return true;
        }

        launchExternalUrl(ctx, url);
        return true;
    }

    private static void launchExternalUrl(Context ctx, Uri url) {
        try {
            ctx.startActivity(new Intent(Intent.ACTION_VIEW, url));
        } catch (ActivityNotFoundException ex) {
            Logger.w("No activity found to open URL: " + url);
        }
    }

    @Override
    public void onPageStarted(WebView view, String url, Bitmap favicon) {
        if (HttpClient.VencordRuntime != null) {
            view.evaluateJavascript(HttpClient.VencordRuntime, null);
        }
        if (HttpClient.VencordMobileRuntime != null) {
            view.evaluateJavascript(HttpClient.VencordMobileRuntime, null);
        }
        if (HttpClient.HtmlPreviewRuntime != null) {
            view.evaluateJavascript(HttpClient.HtmlPreviewRuntime, null);
        }
    }

    @Override
    public void onPageFinished(WebView view, String url) {
        view.setVisibility(View.VISIBLE);
        super.onPageFinished(view, url);
    }

    @Nullable
    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
        var path = req.getUrl().getPath();
        if (req.isForMainFrame() || (path != null && path.endsWith(".css"))) {
            try {
                return doFetch(req);
            } catch (IOException ex) {
                Logger.e("Error during shouldInterceptRequest", ex);
            }
        }
        return null;
    }

    private WebResourceResponse doFetch(WebResourceRequest req) throws IOException {
        var uri = req.getUrl();
        var url = uri.toString();
        var path = uri.getPath();
        var conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setRequestMethod(req.getMethod());
        for (var h : req.getRequestHeaders().entrySet()) {
            conn.setRequestProperty(h.getKey(), h.getValue());
        }

        var code = conn.getResponseCode();
        var msg = conn.getResponseMessage();
        if (msg == null || msg.isEmpty()) {
            msg = code >= 400 ? "Error" : "OK";
        }

        var headers = conn.getHeaderFields();
        var modifiedHeaders = new HashMap<String, String>(headers.size());
        String headerContentType = null;
        for (var header : headers.entrySet()) {
            var key = header.getKey();
            var values = header.getValue();
            if (key == null || values == null || values.isEmpty()) continue;

            // Strip Discord CSP headers so Vencord and sandboxed srcdoc HTML previews are not blocked by frame-src/script-src.
            if ("Content-Security-Policy".equalsIgnoreCase(key)
                    || "Content-Security-Policy-Report-Only".equalsIgnoreCase(key)) {
                continue;
            }

            var value = values.get(0);
            modifiedHeaders.put(key, value);
            if ("Content-Type".equalsIgnoreCase(key)) {
                headerContentType = value;
            }
        }

        var mimeType = "application/octet-stream";
        var encoding = "utf-8";
        if (path != null && path.endsWith(".css")) {
            modifiedHeaders.put("Content-Type", "text/css");
            mimeType = "text/css";
        } else {
            var rawContentType = headerContentType != null ? headerContentType : conn.getContentType();
            if (rawContentType != null && !rawContentType.isEmpty()) {
                var parts = rawContentType.split(";");
                var parsedMime = parts[0].trim();
                if (!parsedMime.isEmpty()) {
                    mimeType = parsedMime;
                }
                for (int i = 1; i < parts.length; i++) {
                    var param = parts[i].trim();
                    if (param.toLowerCase(Locale.ROOT).startsWith("charset=")) {
                        var parsedEncoding = param.substring("charset=".length()).trim();
                        if (!parsedEncoding.isEmpty()) {
                            encoding = parsedEncoding;
                        }
                    }
                }
            }
        }

        var stream = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
        if (stream == null) {
            stream = new ByteArrayInputStream(new byte[0]);
        }

        return new WebResourceResponse(mimeType, encoding, code, msg, modifiedHeaders, stream);
    }
}
