package pt.pessoal.tekkencompanion;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.webkit.WebChromeClient;

/** Browser interno para o ewgf.gg e o Wavu Wank. Nao le nem altera as paginas. */
public class BrowserActivity extends Activity {
    private WebView web;

    /** So estes sites abrem dentro da app; o resto vai para o browser do telemovel. */
    static boolean isInternal(Uri url) {
        String host = url.getHost();
        return "https".equals(url.getScheme()) && host != null
                && (host.equals("ewgf.gg") || host.equals("www.ewgf.gg") || host.equals("wank.wavu.wiki")
                || host.equals("okizeme.gg"));
    }

    static void openExternal(Activity from, Uri url) {
        if (!"https".equals(url.getScheme())) return;
        try {
            from.startActivity(new Intent(Intent.ACTION_VIEW, url));
        } catch (ActivityNotFoundException ignored) { }
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(18, 18, 18));

        LinearLayout bar = new LinearLayout(this);
        TextView title = new TextView(this);
        title.setTextColor(Color.rgb(245, 184, 46));
        title.setTextSize(16);
        title.setPadding(16, 0, 16, 0);
        title.setSingleLine(true);
        bar.setGravity(android.view.Gravity.CENTER_VERTICAL);
        bar.addView(button("Fechar", v -> finish()));
        bar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        bar.addView(button("Recarregar", v -> web.reload()));
        bar.addView(button("Fora", v -> openExternal(this, Uri.parse(String.valueOf(web.getUrl())))));
        root.addView(bar);

        ProgressBar progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        root.addView(progress, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 8));

        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setUseWideViewPort(true);
        web.getSettings().setLoadWithOverviewMode(true);
        web.getSettings().setBuiltInZoomControls(true);
        web.getSettings().setDisplayZoomControls(false);
        web.getSettings().setAllowFileAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (isInternal(request.getUrl())) return false;
                if (request.isForMainFrame()) openExternal(BrowserActivity.this, request.getUrl());
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                title.setText(Uri.parse(url).getHost());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int percent) {
                progress.setProgress(percent);
                progress.setVisibility(percent < 100 ? View.VISIBLE : View.INVISIBLE);
            }
        });
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);

        Uri start = getIntent().getData();
        if (start != null && isInternal(start)) web.loadUrl(start.toString());
        else finish();
    }

    private Button button(String label, View.OnClickListener action) {
        Button b = new Button(this, null, android.R.attr.borderlessButtonStyle);
        b.setText(label);
        b.setTextColor(Color.WHITE);
        b.setAllCaps(false);
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setOnClickListener(action);
        return b;
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
