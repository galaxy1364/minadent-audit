package ir.minadent.audit;

import java.net.URI;

/** Exact HTTPS origin boundary, shared by navigation and WebView permissions. */
public final class TrustedOrigin {
    private TrustedOrigin() {}

    public static boolean isTrusted(String value) {
        if (value == null) return false;
        try {
            URI uri = URI.create(value);
            return "https".equalsIgnoreCase(uri.getScheme())
                && "minadent-audit.vercel.app".equalsIgnoreCase(uri.getHost())
                && uri.getRawUserInfo() == null
                && (uri.getPort() == -1 || uri.getPort() == 443);
        } catch (IllegalArgumentException error) {
            return false;
        }
    }
}
