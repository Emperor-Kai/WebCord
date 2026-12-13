package dev.vendicated.vencord;

import android.net.Uri;

import java.io.File;

public final class Utils {
    static boolean isDiscordUrl(Uri url) {
        var authority = url.getAuthority();
        if (authority == null) return false;

        switch (authority) {
            case "discord.com":
            case "ptb.discord.com":
            case "canary.discord.com":
                return true;
            default:
                return false;
        }
    }

    static String sanitizeDownloadFilename(String guessedName) {
        if (guessedName == null || guessedName.trim().isEmpty()) {
            return "download";
        }
        var base = new File(guessedName.trim()).getName();
        if (base.isEmpty() || ".".equals(base) || "..".equals(base)) {
            return "download";
        }
        return base.replaceAll("[\\r\\n\\t/\\\\]", "_");
    }

    static String normalizeMimeType(String rawMimeType) {
        if (rawMimeType == null) return null;
        var semi = rawMimeType.indexOf(';');
        var clean = (semi >= 0 ? rawMimeType.substring(0, semi) : rawMimeType).trim();
        return clean.isEmpty() ? null : clean;
    }
}
