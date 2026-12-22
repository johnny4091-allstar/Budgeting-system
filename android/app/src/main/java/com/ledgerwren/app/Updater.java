package com.ledgerwren.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.function.IntConsumer;
import org.json.JSONObject;

/** Finds, downloads, checks and installs new versions for copies that didn't come from an app store. */
class Updater {

    private final Context context;
    private final File dir, apk;
    private JSONObject found;

    Updater(Context context) {
        this.context = context;
        dir = new File(context.getFilesDir(), "updates");
        apk = new File(dir, "ledgerwren.apk");
        try {
            PackageInfo p = read();
            if (p != null && PackageInfoCompat.getLongVersionCode(p) <= current()) apk.delete(); // already installed
        } catch (Exception ignored) {}
    }

    private long current() throws PackageManager.NameNotFoundException {
        return PackageInfoCompat.getLongVersionCode(context.getPackageManager().getPackageInfo(context.getPackageName(), 0));
    }

    private static HttpURLConnection connect(String address) throws IOException {
        URL u = new URL(address);
        if (!"https".equals(u.getProtocol()) && !BuildConfig.TEST_UPDATES) throw new IOException("Updates must use a secure connection.");
        HttpURLConnection c = (HttpURLConnection) u.openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(60000);
        c.setUseCaches(false);
        return c;
    }

    synchronized JSONObject check() throws Exception {
        found = null;
        HttpURLConnection c = null;
        String text;
        try {
            c = connect(BuildConfig.UPDATE_URL);
            if (c.getResponseCode() == 404) throw new UserError("No updates have been published yet.");
            if (c.getResponseCode() != 200) throw new IOException();
            text = new String(Files.all(c.getInputStream(), 200000), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UserError("Couldn’t check for updates. Try again later.");
        } finally {
            if (c != null) c.disconnect();
        }
        JSONObject o = new JSONObject(text);
        if (o.getLong("versionCode") <= current() || Build.VERSION.SDK_INT < o.optInt("minSdk", 26)) return null;
        found = o;
        return o;
    }

    synchronized void download(IntConsumer progress) throws Exception {
        if (found == null && check() == null) throw new UserError("There’s no update to download.");
        String want = found.getString("sha256");
        if (apk.exists() && want.equalsIgnoreCase(hash(apk))) return;
        dir.mkdirs();
        File part = new File(dir, "part");
        HttpURLConnection c = null;
        try {
            c = connect(new URL(new URL(BuildConfig.UPDATE_URL), found.getString("url")).toString());
            if (c.getResponseCode() != 200) throw new IOException();
            long size = c.getContentLengthLong(), done = 0;
            int last = -1;
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(part)) {
                byte[] b = new byte[65536];
                for (int n; (n = in.read(b)) > 0; ) {
                    out.write(b, 0, n);
                    done += n;
                    if (done > 300_000_000L) throw new IOException();
                    int p = size > 0 ? (int) (done * 100 / size) : 0;
                    if (p != last) progress.accept(last = p);
                }
                out.getFD().sync();
            }
        } catch (IOException e) {
            part.delete();
            throw new UserError("The update didn’t download. Try again later.");
        } finally {
            if (c != null) c.disconnect();
        }
        if (!want.equalsIgnoreCase(hash(part))) {
            part.delete();
            throw new UserError("The update was damaged on the way. Try again later.");
        }
        apk.delete();
        if (!part.renameTo(apk)) throw new UserError("There isn’t room to save the update.");
        if (!genuine()) {
            apk.delete();
            throw new UserError("That update didn’t come from Ledgerwren, so it wasn’t installed.");
        }
    }

    Intent install() throws Exception {
        if (!apk.exists() || !genuine()) throw new UserError("Download the update again.");
        Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", apk);
        return new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    /** Same app, newer, and signed with the same key as the copy that is running. */
    private boolean genuine() throws Exception {
        PackageInfo p = read();
        if (p == null || !context.getPackageName().equals(p.packageName) || PackageInfoCompat.getLongVersionCode(p) <= current()) return false;
        Set<String> theirs = signers(p), ours = signers(context.getPackageManager().getPackageInfo(context.getPackageName(), flags()));
        return !theirs.isEmpty() && theirs.equals(ours);
    }

    @SuppressWarnings("deprecation")
    private static int flags() {
        return Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
    }

    private PackageInfo read() {
        return apk.exists() ? context.getPackageManager().getPackageArchiveInfo(apk.getPath(), flags()) : null;
    }

    @SuppressWarnings("deprecation")
    private static Set<String> signers(PackageInfo p) throws Exception {
        Signature[] all = Build.VERSION.SDK_INT >= 28 ? (p.signingInfo == null ? null : p.signingInfo.getApkContentsSigners()) : p.signatures;
        Set<String> out = new HashSet<>();
        if (all != null) for (Signature s : all) out.add(Arrays.toString(MessageDigest.getInstance("SHA-256").digest(s.toByteArray())));
        return out;
    }

    private static String hash(File f) throws Exception {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) {
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) d.update(b, 0, n);
        }
        StringBuilder s = new StringBuilder();
        for (byte x : d.digest()) s.append(String.format("%02x", x));
        return s.toString();
    }

    /** A message meant for the person using the app. */
    static class UserError extends Exception {

        UserError(String m) {
            super(m);
        }
    }
}
