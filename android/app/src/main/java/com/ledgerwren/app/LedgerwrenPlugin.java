package com.ledgerwren.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.InsetDrawable;
import android.graphics.drawable.LayerDrawable;
import android.net.Uri;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.Window;
import android.webkit.MimeTypeMap;
import androidx.activity.result.ActivityResult;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** The only door between the page and Android. */
@CapacitorPlugin(name = "Ledgerwren")
public class LedgerwrenPlugin extends Plugin {

    private static final Set<String> VIEW = Set.of("application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif", "image/heic");
    private final ExecutorService net = Executors.newFixedThreadPool(3);
    private Files files;
    private Updater updater;

    private interface Work {
        Object run() throws Exception;
    }

    @Override
    public void load() {
        files = new Files(getContext());
        updater = new Updater(getContext());
    }

    @Override
    protected void handleOnDestroy() {
        net.shutdown();
    }

    private void answer(PluginCall call, Work w) {
        try {
            Object v = w.run();
            JSObject o = v instanceof JSObject j ? j : new JSObject();
            if (v != null && !(v instanceof JSObject)) o.put("value", v);
            call.resolve(o);
        } catch (Updater.UserError | IOException e) {
            call.reject(e.getMessage() == null ? "Something went wrong." : e.getMessage());
        } catch (Exception e) {
            call.reject("Something went wrong.", e);
        }
    }

    @PluginMethod
    public void version(PluginCall call) {
        call.resolve(new JSObject().put("value", BuildConfig.VERSION_NAME));
    }

    /* ---------- files ---------- */

    @PluginMethod
    public void readText(PluginCall call) {
        answer(call, () -> {
            String n = call.getString("name");
            File f = files.at(n);
            return "prefs.json".equals(n) ? files.show(f) : files.read(f);
        });
    }

    @PluginMethod
    public void writeText(PluginCall call) {
        answer(call, () -> {
            String n = call.getString("name"), t = call.getString("text", "");
            if ("prefs.json".equals(n)) files.hide(files.at(n), t);
            else files.write(files.at(n), t);
            return null;
        });
    }

    @PluginMethod
    public void deleteFile(PluginCall call) {
        answer(call, () -> {
            files.at(call.getString("name")).delete();
            return null;
        });
    }

    @PluginMethod
    public void writeVault(PluginCall call) {
        answer(call, () -> {
            files.writeVault(call.getString("text"));
            return null;
        });
    }

    @PluginMethod
    public void keepVault(PluginCall call) {
        answer(call, () -> {
            files.keepVault();
            return null;
        });
    }

    @PluginMethod
    public void backups(PluginCall call) {
        answer(call, () -> {
            JSArray l = new JSArray();
            for (File f : files.listBackups()) l.put(new JSObject().put("id", f.getName()).put("at", f.lastModified()).put("size", f.length()));
            return new JSObject().put("list", l);
        });
    }

    @PluginMethod
    public void getSecret(PluginCall call) {
        answer(call, () -> files.show(files.at("secret")));
    }

    @PluginMethod
    public void setSecret(PluginCall call) {
        answer(call, () -> {
            String v = call.getString("value", "");
            if (v.isEmpty()) files.at("secret").delete();
            else files.hide(files.at("secret"), v);
            return null;
        });
    }

    /* ---------- internet ---------- */

    @PluginMethod
    public void http(PluginCall call) {
        net.execute(() ->
            answer(call, () -> {
                URL u = new URL(call.getString("url", ""));
                if (!"https".equals(u.getProtocol())) throw new IOException("Only secure connections are allowed.");
                HttpURLConnection c = (HttpURLConnection) u.openConnection();
                try {
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(90000);
                    c.setUseCaches(false);
                    JSONObject h = call.getObject("headers", new JSObject());
                    for (Iterator<String> i = h.keys(); i.hasNext(); ) {
                        String k = i.next();
                        c.setRequestProperty(k, h.getString(k));
                        if (k.equalsIgnoreCase("authorization")) c.setInstanceFollowRedirects(false); // never hand the bank key to another site
                    }
                    if ("POST".equals(call.getString("method"))) {
                        c.setRequestMethod("POST");
                        c.setDoOutput(true);
                        c.setFixedLengthStreamingMode(0);
                        c.getOutputStream().close();
                    }
                    int s = c.getResponseCode();
                    InputStream in = s >= 400 ? c.getErrorStream() : c.getInputStream();
                    return new JSObject().put("status", s).put("text", in == null ? "" : new String(Files.all(in, 40_000_000), StandardCharsets.UTF_8));
                } catch (java.net.UnknownHostException | java.net.SocketException | java.net.SocketTimeoutException e) {
                    throw new IOException("Couldn’t connect. Check your internet connection.");
                } finally {
                    c.disconnect();
                }
            })
        );
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        answer(call, () -> {
            String u = call.getString("url", "");
            if (u.startsWith("https://")) start(new Intent(Intent.ACTION_VIEW, Uri.parse(u)), "No app on this phone can open that link.");
            return null;
        });
    }

    private void start(Intent i, String none) throws IOException {
        try {
            getActivity().startActivity(i);
        } catch (ActivityNotFoundException e) {
            throw new IOException(none);
        }
    }

    /* ---------- saving, printing and opening files ---------- */

    private void pick(PluginCall call, Intent i, String then) {
        try {
            startActivityForResult(call, i, then);
        } catch (ActivityNotFoundException e) {
            call.reject("This phone has no file picker.");
        }
    }

    private static Intent create(String name, String mime) {
        return new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name);
    }

    @PluginMethod
    public void saveAs(PluginCall call) {
        pick(call, create(call.getString("name", "Ledgerwren"), call.getString("mime", "application/octet-stream")), "saved");
    }

    @ActivityCallback
    private void saved(PluginCall call, ActivityResult r) {
        if (call == null) return;
        Uri u = uri(r);
        if (u == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        net.execute(() ->
            answer(call, () -> {
                put(u, Base64.decode(call.getString("data", ""), Base64.DEFAULT));
                return new JSObject().put("saved", true).put("name", name(u));
            })
        );
    }

    @PluginMethod
    public void viewFile(PluginCall call) {
        answer(call, () -> {
            String mime = call.getString("mime", "");
            if (!VIEW.contains(mime)) throw new IOException("This kind of file can’t be opened here.");
            File d = new File(getContext().getCacheDir(), "view");
            d.mkdirs();
            File[] old = d.listFiles();
            if (old != null) for (File f : old) f.delete();
            File f = new File(d, "receipt." + MimeTypeMap.getSingleton().getExtensionFromMimeType(mime));
            try (FileOutputStream o = new FileOutputStream(f)) {
                o.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            }
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            start(new Intent(Intent.ACTION_VIEW).setDataAndType(u, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "No app on this phone can open that file.");
            return null;
        });
    }

    @PluginMethod
    public void print(PluginCall call) {
        String n = call.getString("name", "Ledgerwren");
        getActivity().runOnUiThread(() ->
            answer(call, () -> {
                ((PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE)).print(n, getBridge().getWebView().createPrintDocumentAdapter(n), new PrintAttributes.Builder().build());
                return null;
            })
        );
    }

    /* ---------- the shared file ---------- */

    @PluginMethod
    public void pickSync(PluginCall call) {
        Intent i = Boolean.TRUE.equals(call.getBoolean("create")) ? create("Ledgerwren shared.lwren", "application/octet-stream") : new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        pick(call, i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION), "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult r) {
        if (call == null) return;
        Uri u = uri(r);
        if (u == null) {
            call.resolve();
            return;
        }
        answer(call, () -> {
            try {
                getContext().getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            } catch (SecurityException e) {
                throw new IOException("That app doesn’t let Ledgerwren keep using the file. Choose it from Google Drive, OneDrive or your phone’s files.");
            }
            return new JSObject().put("ref", u.toString()).put("name", name(u));
        });
    }

    @PluginMethod
    public void readUri(PluginCall call) {
        net.execute(() ->
            answer(call, () -> {
                try (InputStream in = resolver().openInputStream(Uri.parse(call.getString("ref", "")))) {
                    return in == null ? null : new String(Files.all(in, 200_000_000), StandardCharsets.UTF_8);
                } catch (FileNotFoundException e) {
                    return null;
                } catch (SecurityException e) {
                    throw new IOException("Choose the shared file again.");
                }
            })
        );
    }

    @PluginMethod
    public void writeUri(PluginCall call) {
        net.execute(() ->
            answer(call, () -> {
                put(Uri.parse(call.getString("ref", "")), call.getString("text", "").getBytes(StandardCharsets.UTF_8));
                return null;
            })
        );
    }

    private ContentResolver resolver() {
        return getContext().getContentResolver();
    }

    private void put(Uri u, byte[] data) throws IOException {
        try (OutputStream o = writer(u)) {
            if (o == null) throw new IOException("Couldn’t write that file.");
            o.write(data);
        }
    }

    private OutputStream writer(Uri u) throws IOException {
        try {
            return resolver().openOutputStream(u, "rwt");
        } catch (Exception e) { // some cloud apps only accept this simpler mode
            try {
                return resolver().openOutputStream(u, "wt");
            } catch (SecurityException x) {
                throw new IOException("Choose the shared file again.");
            }
        }
    }

    private static Uri uri(ActivityResult r) {
        return r.getResultCode() == Activity.RESULT_OK && r.getData() != null ? r.getData().getData() : null;
    }

    private String name(Uri u) {
        try (Cursor c = resolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getString(0);
        } catch (Exception ignored) {}
        return "the file";
    }

    /* ---------- fingerprint and look ---------- */

    @PluginMethod
    public void canFingerprint(PluginCall call) {
        call.resolve(new JSObject().put("value", BiometricManager.from(getContext()).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS));
    }

    @PluginMethod
    public void askFingerprint(PluginCall call) {
        getActivity().runOnUiThread(() ->
            new BiometricPrompt(
                getActivity(),
                ContextCompat.getMainExecutor(getContext()),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                        call.resolve(new JSObject().put("value", true));
                    }

                    @Override
                    public void onAuthenticationError(int code, CharSequence m) {
                        call.resolve(new JSObject().put("value", false));
                    }
                }
            ).authenticate(new BiometricPrompt.PromptInfo.Builder().setTitle("Unlock Ledgerwren").setNegativeButtonText("Use password").setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG).build())
        );
    }

    @PluginMethod
    public void bars(PluginCall call) {
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark"));
        getActivity().runOnUiThread(() -> {
            Window w = getActivity().getWindow();
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
            c.setAppearanceLightStatusBars(false); // the bar behind it is always blue
            c.setAppearanceLightNavigationBars(!dark);
            // On older web views Android keeps the page between the bars, so colour what shows behind them: header on top, tab bar below.
            InsetDrawable below = new InsetDrawable(new ColorDrawable(dark ? 0xFF1B1C22 : 0xFFFFFFFF), 0f, 0.5f, 0f, 0f);
            w.setBackgroundDrawable(new LayerDrawable(new Drawable[] { new ColorDrawable(dark ? 0xFF232C9C : 0xFF3443E0), below }));
            call.resolve();
        });
    }

    /* ---------- updates ---------- */

    @PluginMethod
    public void canSelfUpdate(PluginCall call) {
        call.resolve(new JSObject().put("value", BuildConfig.SELF_UPDATE));
    }

    @PluginMethod
    public void checkUpdate(PluginCall call) {
        net.execute(() ->
            answer(call, () -> {
                JSONObject o = BuildConfig.SELF_UPDATE ? updater.check() : null;
                return o == null ? null : new JSObject().put("version", o.getString("versionName")).put("notes", o.optString("notes"));
            })
        );
    }

    @PluginMethod
    public void downloadUpdate(PluginCall call) {
        net.execute(() ->
            answer(call, () -> {
                updater.download(p -> notifyListeners("updateProgress", new JSObject().put("percent", p)));
                return null;
            })
        );
    }

    @PluginMethod
    public void installUpdate(PluginCall call) {
        answer(call, () -> {
            start(updater.install(), "Android couldn’t open the installer.");
            return null;
        });
    }
}
