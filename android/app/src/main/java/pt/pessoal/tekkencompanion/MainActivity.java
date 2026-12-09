package pt.pessoal.tekkencompanion;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.File;
import java.io.FileInputStream;

public class MainActivity extends Activity {
    private WebView web;
    private UpdateBridge updates;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false); // o clip abre ao tocar no botao
        web.setWebChromeClient(new WebChromeClient()); // necessario para confirm()
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (BrowserActivity.isInternal(request.getUrl())) {
                    startActivity(new Intent(MainActivity.this, BrowserActivity.class).setData(request.getUrl()));
                } else {
                    BrowserActivity.openExternal(MainActivity.this, request.getUrl());
                }
                return true;
            }

            // Retratos: img/<nome>.<ext> vem da pasta privada da app (escolhidos no telemovel), nao do APK.
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String path = u.getPath();
                if ("file".equals(u.getScheme()) && path != null && path.startsWith("/android_asset/img/")) {
                    String name = path.substring("/android_asset/img/".length()).replaceAll("\\.[A-Za-z]+$", "");
                    File f = new File(UpdateBridge.imgDir(MainActivity.this), name);
                    if (name.matches("[a-z0-9-]+") && f.isFile()) {
                        try {
                            return new WebResourceResponse("image/jpeg", null, new FileInputStream(f));
                        } catch (Exception ignored) {
                        }
                    }
                }
                return null;
            }
        });
        // So a pagina local corre neste WebView: todas as outras navegacoes sao desviadas acima.
        web.addJavascriptInterface(new EwgfBridge(this, web), "Android");
        updates = new UpdateBridge(this, web);
        web.addJavascriptInterface(updates, "Updates");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == UpdateBridge.PICK) updates.onPicked(result == RESULT_OK && data != null ? data.getData() : null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        // Volta das Definicoes (permissao de instalar): a pagina decide se reabre o instalador.
        if (web != null) web.evaluateJavascript("window.onAppResume&&onAppResume()", null);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("goBack()", handled -> {
            if (!"true".equals(handled)) super.onBackPressed();
        });
    }
}
