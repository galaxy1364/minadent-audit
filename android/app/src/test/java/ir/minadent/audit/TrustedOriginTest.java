package ir.minadent.audit;

/** Plain JVM regression test; runs without an emulator or production credentials. */
public final class TrustedOriginTest {
    public static void main(String[] args) {
        String[] accepted = {"https://minadent-audit.vercel.app", "https://minadent-audit.vercel.app/#/patients", "https://minadent-audit.vercel.app:443/path"};
        String[] rejected = {"https://minadent-audit.vercel.app.evil.test", "https://minadent-audit.vercel.app@evil.test", "http://minadent-audit.vercel.app", "https://minadent-audit.vercel.app:444", "file:///sdcard/patient", "javascript:alert(1)", "https://evil.test", "https://user@minadent-audit.vercel.app", "not a URL"};
        for (String url : accepted) if (!TrustedOrigin.isTrusted(url)) throw new AssertionError("Rejected clinic origin");
        for (String url : rejected) if (TrustedOrigin.isTrusted(url)) throw new AssertionError("Trusted foreign origin");
        if (TrustedOrigin.isTrusted(null)) throw new AssertionError("Trusted missing origin");
        System.out.println("13 trusted-origin assertions passed");
    }
}
