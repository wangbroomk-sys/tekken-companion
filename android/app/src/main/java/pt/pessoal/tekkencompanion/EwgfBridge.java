package pt.pessoal.tekkencompanion;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.zip.GZIPInputStream;

/** Pede as lutas a API oficial do ewgf.gg com a chave do utilizador. A chave nunca volta para a pagina. */
public class EwgfBridge {
    private static final int LIMIT = 4 * 1024 * 1024;
    private static final int WAVU_LIMIT = 8 * 1024 * 1024;
    private final Activity activity;
    private final WebView web;
    private final SharedPreferences prefs;

    EwgfBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        this.prefs = activity.getSharedPreferences("ewgf", Context.MODE_PRIVATE);
    }

    @JavascriptInterface
    public boolean setKey(String key) {
        // sem espacos, quebras de linha ou aspas colados ao copiar; commit() grava ja, nao depois
        String clean = key == null ? "" : key.replaceAll("[\\s\"']", "");
        return prefs.edit().putString("key", clean).commit();
    }

    /** So o tamanho e o prefixo (5 letras), para a pagina mostrar que a chave ficou guardada. */
    @JavascriptInterface
    public String keyInfo() {
        String k = prefs.getString("key", "");
        return k.isEmpty() ? "" : k.length() + "|" + k.substring(0, Math.min(5, k.length()));
    }

    @JavascriptInterface
    public boolean hasKey() {
        return !prefs.getString("key", "").isEmpty();
    }

    @JavascriptInterface
    public void fetchBattles(String tekkenId) {
        final String id = tekkenId == null ? "" : tekkenId.replaceAll("[^A-Za-z0-9]", "");
        new Thread(() -> {
            int status = 0;
            String body = "";
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL("https://api.ewgf.gg/external/battles/" + id).openConnection();
                c.setInstanceFollowRedirects(false); // a chave so vai para este endereco
                c.setConnectTimeout(15000);
                c.setReadTimeout(20000);
                c.setRequestProperty("Authorization", "Bearer " + prefs.getString("key", ""));
                c.setRequestProperty("Accept", "application/json");
                c.setRequestProperty("Accept-Encoding", "gzip");
                c.setRequestProperty("User-Agent", "TekkenCompanion");
                status = c.getResponseCode();
                InputStream in = status < 400 ? c.getInputStream() : c.getErrorStream();
                if (in != null) {
                    if ("gzip".equalsIgnoreCase(c.getContentEncoding())) in = new GZIPInputStream(in);
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    byte[] buffer = new byte[8192];
                    for (int n; (n = in.read(buffer)) > 0 && out.size() < LIMIT; ) out.write(buffer, 0, n);
                    in.close();
                    body = out.toString("UTF-8");
                }
            } catch (Exception e) {
                status = 0;
                body = e.getClass().getSimpleName();
            } finally {
                if (c != null) c.disconnect();
            }
            final String script = "onEwgf(" + status + "," + JSONObject.quote(body) + ")";
            activity.runOnUiThread(() -> web.evaluateJavascript(script, null));
        }).start();
    }

    /**
     * Pede a pagina de jogador do Wavu Wank (500 lutas por pagina, ~30 KB comprimida) e devolve
     * so a tabela das lutas. before vazio = as mais recentes; senao, as anteriores a esse instante.
     * O Wavu pede um pedido de cada vez e compressao: a pagina encadeia os pedidos.
     */
    @JavascriptInterface
    public void fetchWavuPlayer(String tekkenId, String before) {
        final String id = tekkenId == null ? "" : tekkenId.replaceAll("[^A-Za-z0-9]", "");
        final String b = before == null ? "" : before.replaceAll("[^0-9]", "");
        new Thread(() -> {
            int status = 0;
            String body = "";
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL("https://wank.wavu.wiki/player/" + id + (b.isEmpty() ? "" : "?before=" + b)).openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                c.setRequestProperty("Accept", "text/html");
                c.setRequestProperty("Accept-Encoding", "gzip");
                c.setRequestProperty("User-Agent", "TekkenCompanion");
                status = c.getResponseCode();
                if (status == 200) {
                    InputStream in = c.getInputStream();
                    if ("gzip".equalsIgnoreCase(c.getContentEncoding())) in = new GZIPInputStream(in);
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    byte[] buffer = new byte[16384];
                    for (int n; (n = in.read(buffer)) > 0 && out.size() < WAVU_LIMIT; ) out.write(buffer, 0, n);
                    in.close();
                    String html = out.toString("UTF-8");
                    int from = html.indexOf("<table"), to = html.indexOf("</table>");
                    body = from >= 0 && to > from ? html.substring(from, to + 8) : "";
                }
            } catch (Exception e) {
                status = 0;
                body = e.getClass().getSimpleName();
            } finally {
                if (c != null) c.disconnect();
            }
            final String script = "onWavuPlayer(" + status + "," + JSONObject.quote(body) + "," + JSONObject.quote(b) + ")";
            activity.runOnUiThread(() -> web.evaluateJavascript(script, null));
        }).start();
    }
}
