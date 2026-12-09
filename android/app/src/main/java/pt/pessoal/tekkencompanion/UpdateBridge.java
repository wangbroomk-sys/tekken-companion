package pt.pessoal.tekkencompanion;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Actualizacoes pelo GitHub (ramo dist do repositorio publico) e retratos escolhidos no telemovel.
 * Os retratos ficam so na pasta privada da app: nunca vao para o APK publico.
 */
public class UpdateBridge {
    static final String BASE = "https://raw.githubusercontent.com/wangbroomk-sys/tekken-companion/dist/";
    static final int PICK = 41;
    private static final int APK_LIMIT = 60 * 1024 * 1024;
    private static final int IMG_LIMIT = 12 * 1024 * 1024;
    private final Activity activity;
    private final WebView web;
    private String pickSlug;

    UpdateBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
    }

    static File apkFile(android.content.Context c) {
        File dir = new File(c.getCacheDir(), "update");
        dir.mkdirs();
        return new File(dir, "update.apk");
    }

    static File imgDir(android.content.Context c) {
        File dir = new File(c.getFilesDir(), "img");
        dir.mkdirs();
        return dir;
    }

    private void call(String fn, Object... args) {
        StringBuilder s = new StringBuilder("window.").append(fn).append("&&").append(fn).append("(");
        for (int i = 0; i < args.length; i++) {
            if (i > 0) s.append(",");
            s.append(args[i] instanceof String ? JSONObject.quote((String) args[i]) : String.valueOf(args[i]));
        }
        final String script = s.append(")").toString();
        activity.runOnUiThread(() -> web.evaluateJavascript(script, null));
    }

    @JavascriptInterface
    public int versionCode() {
        try {
            return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    @JavascriptInterface
    public String versionName() {
        try {
            return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "";
        }
    }

    private static HttpURLConnection open(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        c.setRequestProperty("User-Agent", "TekkenCompanion");
        return c;
    }

    /** Le version.json do ramo dist e devolve-o a pagina: onUpdateInfo(status, json). */
    @JavascriptInterface
    public void checkUpdate() {
        new Thread(() -> {
            int status = 0;
            String body = "";
            HttpURLConnection c = null;
            try {
                c = open(BASE + "version.json?t=" + System.currentTimeMillis());
                status = c.getResponseCode();
                if (status == 200) {
                    InputStream in = c.getInputStream();
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    byte[] buf = new byte[8192];
                    for (int n; (n = in.read(buf)) > 0 && out.size() < 65536; ) out.write(buf, 0, n);
                    in.close();
                    body = out.toString("UTF-8");
                }
            } catch (Exception e) {
                body = e.getClass().getSimpleName();
            } finally {
                if (c != null) c.disconnect();
            }
            call("onUpdateInfo", status, body);
        }).start();
    }

    /** Descarrega o APK (so um nome de ficheiro, sempre do mesmo endereco) e abre o instalador do Android. */
    @JavascriptInterface
    public void installUpdate(String name) {
        final String file = name == null ? "" : name;
        if (!file.matches("[A-Za-z0-9._-]+\\.apk")) {
            call("onUpdateProgress", "erro", "Nome de ficheiro inválido.");
            return;
        }
        new Thread(() -> {
            File dest = apkFile(activity);
            HttpURLConnection c = null;
            try {
                c = open(BASE + file + "?t=" + System.currentTimeMillis());
                int status = c.getResponseCode();
                if (status != 200) throw new Exception("HTTP " + status);
                long total = c.getContentLengthLong(), done = 0, last = 0;
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(dest)) {
                    byte[] buf = new byte[65536];
                    for (int n; (n = in.read(buf)) > 0; ) {
                        out.write(buf, 0, n);
                        done += n;
                        if (done > APK_LIMIT) throw new Exception("ficheiro grande demais");
                        if (total > 0 && done - last > total / 20) {
                            last = done;
                            call("onUpdateProgress", "baixar", (int) (done * 100 / total) + "%");
                        }
                    }
                }
                call("onUpdateProgress", "pronto", "");
                activity.runOnUiThread(this::openInstaller);
            } catch (Exception e) {
                dest.delete();
                call("onUpdateProgress", "erro", String.valueOf(e.getMessage()));
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }

    /** Volta a abrir o instalador com o APK ja descarregado (depois de dar a permissao). */
    @JavascriptInterface
    public void openInstallerAgain() {
        activity.runOnUiThread(this::openInstaller);
    }

    private void openInstaller() {
        if (!apkFile(activity).exists()) {
            call("onUpdateProgress", "erro", "O APK não está descarregado.");
            return;
        }
        if (Build.VERSION.SDK_INT >= 26 && !activity.getPackageManager().canRequestPackageInstalls()) {
            call("onUpdateProgress", "permissao", "");
            activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + activity.getPackageName())));
            return;
        }
        Intent i = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(Uri.parse("content://" + ApkProvider.AUTHORITY + "/update.apk"),
                        "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        activity.startActivity(i);
    }

    /** Escolher uma imagem do telemovel para o retrato de um personagem. */
    @JavascriptInterface
    public void pickImage(String slug) {
        final String s = slug == null ? "" : slug;
        if (!s.matches("[a-z0-9-]+")) return;
        activity.runOnUiThread(() -> {
            pickSlug = s;
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
            activity.startActivityForResult(i, PICK);
        });
    }

    @JavascriptInterface
    public boolean removeImage(String slug) {
        if (slug == null || !slug.matches("[a-z0-9-]+")) return false;
        return new File(imgDir(activity), slug).delete();
    }

    void onPicked(Uri uri) {
        final String s = pickSlug;
        pickSlug = null;
        if (s == null || uri == null) return;
        new Thread(() -> {
            File dest = new File(imgDir(activity), s), tmp = new File(imgDir(activity), s + ".tmp");
            boolean ok = false;
            try (InputStream in = activity.getContentResolver().openInputStream(uri); OutputStream out = new FileOutputStream(tmp)) {
                byte[] buf = new byte[65536];
                long done = 0;
                for (int n; (n = in.read(buf)) > 0; ) {
                    out.write(buf, 0, n);
                    done += n;
                    if (done > IMG_LIMIT) throw new Exception("grande demais");
                }
                ok = true;
            } catch (Exception e) {
                ok = false;
            }
            if (ok) {
                dest.delete();
                ok = tmp.renameTo(dest);
            }
            tmp.delete();
            final boolean done = ok;
            call("onImagePicked", s, done);
        }).start();
    }
}
