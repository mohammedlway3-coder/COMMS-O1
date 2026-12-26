package org.comms.o1

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast

/**
 * Hosts the canonical web client from app assets.
 *
 * The JavaScript bridge is exposed only to the bundled local application.
 * Remote navigation is blocked so untrusted pages cannot call the bridge.
 */
class MainActivity : Activity() {
    private lateinit var webView: WebView
    private val appAssetPrefix = "file:///android_asset/web/"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true // Required to load this app's bundled file:// assets.
            allowContentAccess = false
            allowFileAccessFromFileURLs = false
            allowUniversalAccessFromFileURLs = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) safeBrowsingEnabled = true
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                return !request.url.toString().startsWith(appAssetPrefix)
            }

            @Suppress("DEPRECATION")
            override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean {
                return !url.startsWith(appAssetPrefix)
            }

            override fun onReceivedHttpError(
                view: WebView,
                request: WebResourceRequest,
                errorResponse: WebResourceResponse
            ) {
                super.onReceivedHttpError(view, request, errorResponse)
            }
        }
        webView.webChromeClient = WebChromeClient()

        // Do not expose native methods to remote content.
        webView.addJavascriptInterface(CommsBridge(this), "CommsNative")
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        setContentView(webView)
        if (savedInstanceState == null) {
            webView.loadUrl("${appAssetPrefix}index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    @Deprecated("Deprecated in Android API 33")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack()
        else super.onBackPressed()
    }

    override fun onDestroy() {
        if (::webView.isInitialized) {
            webView.removeJavascriptInterface("CommsNative")
            webView.stopLoading()
            webView.destroy()
        }
        super.onDestroy()
    }
}
