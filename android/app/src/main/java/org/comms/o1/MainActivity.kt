package org.comms.o1

import android.app.Activity
import android.content.Intent
import android.util.Log
import android.os.Build
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.functions.FirebaseFunctions

/**
 * Hosts the canonical web client from app assets.
 *
 * The JavaScript bridge is exposed only to the bundled local application.
 * Remote navigation is blocked so untrusted pages cannot call the bridge.
 */
class MainActivity : Activity() {
    private lateinit var webView: WebView
    private val appAssetPrefix = "file:///android_asset/web/"

    private val exchangeCodeExtra = "dev.rustite.browser.COMMS_O1_EXCHANGE_CODE"
    private val componentIdExtra = "dev.rustite.browser.COMMS_O1_COMPONENT_ID"
    private val componentId = "dev.rustite.comms-o1"
    private val IDENTITY_WORKER_URL = "https://comms-o1-signaling.mohammedlway3.workers.dev"

    private fun consumeAccountHandoff(source: Intent?) {
        val code = source?.getStringExtra(exchangeCodeExtra) ?: return
        val suppliedComponent = source.getStringExtra(componentIdExtra)
        source.removeExtra(exchangeCodeExtra)
        source.removeExtra(componentIdExtra)
        if (suppliedComponent != componentId || code.length !in 40..50) {
            Log.w("COMMS-O1", "Rejected malformed Rustite account handoff.")
            return
        }
        val app = FirebaseApp.initializeApp(this)
        if (app == null) {
            Log.w("COMMS-O1", "Firebase is not configured. Add google-services.json for org.comms.o1.")
            return
        }
        val auth = FirebaseAuth.getInstance(app)
        auth.currentUser?.getIdToken(false)
            ?.addOnSuccessListener { tokenResult ->
                val idToken = tokenResult.token
                if (idToken.isNullOrBlank()) {
                    Log.w("COMMS-O1", "Rustite Firebase session did not provide an ID token.")
                    return@addOnSuccessListener
                }
                Thread {
                    try {
                        val connection = (java.net.URL(IDENTITY_WORKER_URL + "/identity/redeem").openConnection() as java.net.HttpURLConnection).apply {
                            requestMethod = "POST"
                            connectTimeout = 15000
                            readTimeout = 15000
                            doOutput = true
                            setRequestProperty("Content-Type", "application/json")
                            setRequestProperty("Accept", "application/json")
                        }
                        val payload = org.json.JSONObject()
                            .put("code", code)
                            .put("componentId", componentId)
                            .toString()
                        connection.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
                        val responseCode = connection.responseCode
                        val responseText = (if (responseCode in 200..299) connection.inputStream else connection.errorStream)
                            ?.bufferedReader()?.use { it.readText() } ?: ""
                        connection.disconnect()
                        if (responseCode !in 200..299) throw IllegalStateException("Identity exchange rejected (HTTP $responseCode)")
                        val response = org.json.JSONObject(responseText)
                        val customToken = response.optString("customToken")
                        val returnedUid = response.optString("uid")
                        if (customToken.isBlank() || returnedUid.isBlank()) throw IllegalStateException("Invalid identity response")
                        runOnUiThread {
                            auth.signInWithCustomToken(customToken)
                                .addOnSuccessListener { signIn ->
                                    val user = signIn.user
                                    if (user == null || user.uid != returnedUid) {
                                        auth.signOut()
                                        Log.w("COMMS-O1", "Firebase UID did not match the redeemed Rustite identity.")
                                        return@addOnSuccessListener
                                    }
                                    ensureIdentityProfile(app, user.uid, user.displayName)
                                }
                                .addOnFailureListener { error ->
                                    Log.w("COMMS-O1", "Firebase custom-token sign-in failed.", error)
                                }
                        }
                    } catch (error: Exception) {
                        Log.w("COMMS-O1", "Cloudflare identity handoff could not be redeemed.", error)
                    }
                }.start()
            }
            ?.addOnFailureListener { error ->
                Log.w("COMMS-O1", "Could not obtain the Rustite Firebase session.", error)
            }
    }

    private fun ensureIdentityProfile(app: FirebaseApp, uid: String, displayName: String?) {
        val ref = FirebaseFirestore.getInstance(app).collection("commsProfiles").document(uid)
        ref.get().addOnSuccessListener { snapshot ->
            if (!snapshot.exists()) {
                val name = displayName?.trim()?.take(40)?.takeIf { it.isNotEmpty() } ?: "COMMS user"
                ref.set(mapOf(
                    "displayName" to name,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )).addOnFailureListener { error ->
                    Log.w("COMMS-O1", "Could not create the Firestore identity profile.", error)
                }
            }
        }.addOnFailureListener { error ->
            Log.w("COMMS-O1", "Could not read the Firestore identity profile.", error)
        }
    }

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

        }
        webView.webChromeClient = WebChromeClient()

        // Do not expose native methods to remote content.
        webView.addJavascriptInterface(CommsBridge(this), "CommsNative")
        WebView.setWebContentsDebuggingEnabled(
            (applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
        )

        setContentView(webView)
        if (savedInstanceState == null) {
            webView.loadUrl("${appAssetPrefix}index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
        consumeAccountHandoff(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        consumeAccountHandoff(intent)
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
