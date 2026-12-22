package com.ledgerwren.app;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Date;
import java.util.Locale;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Files in the app's private folder. Each one is written beside the old copy and swapped in, so a crash can't leave half a file. */
class Files {

    static final String VAULT = "ledger.lwren";
    private static final String KEY = "ledgerwren";
    final File dir, backups;

    Files(Context c) {
        dir = new File(c.getFilesDir(), "data");
        backups = new File(dir, "backups");
        backups.mkdirs();
        new File(dir, "files").mkdirs();
    }

    File at(String name) throws IOException {
        if (name == null || !name.matches("prefs\\.json|secret|ledger\\.lwren|(files|backups)/[\\w-]{1,60}")) throw new IOException("Bad file name.");
        return new File(dir, name);
    }

    String read(File f) throws IOException {
        return f.exists() ? new String(all(new FileInputStream(f), Integer.MAX_VALUE), StandardCharsets.UTF_8) : null;
    }

    void write(File f, String text) throws IOException {
        File t = new File(f.getPath() + ".new");
        try (FileOutputStream o = new FileOutputStream(t)) {
            o.write(text.getBytes(StandardCharsets.UTF_8));
            o.getFD().sync();
        }
        if (!t.renameTo(f)) {
            t.delete();
            throw new IOException("Couldn’t save. Check that the phone has free space.");
        }
    }

    void writeVault(String text) throws IOException {
        File v = at(VAULT), today = new File(backups, stamp("yyyy-MM-dd"));
        if (v.exists() && !today.exists()) copy(v, today);
        write(v, text);
    }

    void keepVault() throws IOException {
        File v = at(VAULT);
        if (v.exists()) copy(v, new File(backups, stamp("yyyy-MM-dd-HHmmss")));
    }

    private void copy(File from, File to) throws IOException {
        write(to, read(from));
        int daily = 0, kept = 0;
        for (File f : listBackups()) if (f.getName().length() == 10 ? ++daily > 30 : ++kept > 10) f.delete();
    }

    File[] listBackups() {
        File[] l = backups.listFiles((d, n) -> n.matches("[\\d-]+"));
        if (l == null) return new File[0];
        Arrays.sort(l, Comparator.comparing(File::getName).reversed());
        return l;
    }

    private static String stamp(String p) {
        return new SimpleDateFormat(p, Locale.US).format(new Date());
    }

    /* Private text, locked with a key that never leaves this phone's secure hardware. */

    private SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.getKey(KEY, null) instanceof SecretKey k) return k;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }

    void hide(File f, String text) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key());
        byte[] body = c.doFinal(text.getBytes(StandardCharsets.UTF_8));
        write(f, Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + "." + Base64.encodeToString(body, Base64.NO_WRAP));
    }

    String show(File f) throws IOException {
        String t = read(f);
        if (t == null) return null;
        try {
            String[] p = t.split("\\.");
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
            return new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null; // the phone's lock key was reset; the person signs in again
        }
    }

    static byte[] all(InputStream in, int max) throws IOException {
        try (in; ByteArrayOutputStream o = new ByteArrayOutputStream()) {
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) {
                o.write(b, 0, n);
                if (o.size() > max) throw new IOException("The answer was too large.");
            }
            return o.toByteArray();
        }
    }
}
