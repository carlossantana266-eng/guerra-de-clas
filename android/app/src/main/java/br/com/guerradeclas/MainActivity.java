package br.com.guerradeclas;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

public class MainActivity extends Activity {
    private WebView webView;
    private boolean pageReady = false;
    private String pendingAuthCode = null;
    private static final String START_URL = "file:///android_asset/index.html";
    private static final String APK_UA_TAG = "GuerraDeClasAPK/1.0 AndroidAPK";

    private class ApkBridge {
        @JavascriptInterface
        public boolean isOfficialApk() {
            return true;
        }

        @JavascriptInterface
        public String getClientTag() {
            return APK_UA_TAG;
        }

        @JavascriptInterface
        public boolean openAuthInBrowser(String rawUrl) {
            if (rawUrl == null || !rawUrl.startsWith("https://")) {
                return false;
            }
            try {
                Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(rawUrl));
                browserIntent.addCategory(Intent.CATEGORY_BROWSABLE);
                startActivity(browserIntent);
                return true;
            } catch (Exception ignored) {
                return false;
            }
        }
    }

    private void handleAuthIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        if (!"guerradeclas".equalsIgnoreCase(data.getScheme()) || !"auth".equalsIgnoreCase(data.getHost())) {
            return;
        }
        String rawCode = data.getQueryParameter("code");
        if (rawCode == null) return;
        String cleanCode = rawCode.trim().toUpperCase().replaceAll("[^A-Z0-9-]", "");
        if (cleanCode.isEmpty()) return;
        intent.setData(null);
        pendingAuthCode = cleanCode;
        dispatchPendingAuthCode();
    }

    private void dispatchPendingAuthCode() {
        if (!pageReady || webView == null || pendingAuthCode == null) return;
        final String codeToSend = pendingAuthCode;
        webView.post(() -> {
            if (webView == null) return;
            String js = "(function(){ if(window.guerraApp && typeof window.guerraApp._handleApkAuthDeepLink==='function'){ window.guerraApp._handleApkAuthDeepLink('" + codeToSend + "'); return true; } return false; })()";
            webView.evaluateJavascript(js, value -> {
                if ("true".equals(value)) {
                    pendingAuthCode = null;
                }
            });
        });
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        window.setStatusBarColor(Color.parseColor("#1b2e22"));
        window.setNavigationBarColor(Color.parseColor("#122018"));

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#1b2e22"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#1b2e22"));
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setBlockNetworkLoads(false);
        settings.setTextZoom(100);
        String defaultUa = settings.getUserAgentString();
        if (defaultUa == null || !defaultUa.contains("GuerraDeClasAPK")) {
            settings.setUserAgentString(((defaultUa != null ? defaultUa : "Mozilla/5.0") + " " + APK_UA_TAG).trim());
        }

        webView.addJavascriptInterface(new ApkBridge(), "GuerraAndroidBridge");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                return !url.startsWith("file:///android_asset/");
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pageReady = true;
                dispatchPendingAuthCode();
            }
        });

        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.graphics.Insets sys = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(sys.left, sys.top, sys.right, sys.bottom);
            } else {
                v.setPadding(
                        insets.getSystemWindowInsetLeft(),
                        insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(),
                        insets.getSystemWindowInsetBottom());
            }
            return insets;
        });

        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));

        setContentView(root);
        handleAuthIntent(getIntent());
        webView.loadUrl(START_URL);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthIntent(intent);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript(
                "(function(){ return window.guerraApp ? window.guerraApp.handleAndroidBack() : false; })()",
                value -> {
                    if (!"true".equals(value)) {
                        runOnUiThread(MainActivity.super::onBackPressed);
                    }
                });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) {
            webView.evaluateJavascript(
                    "(function(){ if(window.guerraApp && window.guerraApp.mode==='battle') window.guerraApp.pauseBattle(); })()",
                    null);
            webView.onPause();
            webView.pauseTimers();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.resumeTimers();
            webView.onResume();
            dispatchPendingAuthCode();
        }
    }

    @Override
    protected void onDestroy() {
        pageReady = false;
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
