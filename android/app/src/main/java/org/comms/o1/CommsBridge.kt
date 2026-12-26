package org.comms.o1

import android.content.Context
import android.os.Build
import android.webkit.JavascriptInterface
import org.json.JSONObject

/**
 * Deliberately small, read-only bridge for the bundled COMMS-O1 web client.
 *
 * No account tokens, credentials, arbitrary intents, file access, or network
 * operations are exposed. Rustite authentication handoff is NOT implemented.
 */
class CommsBridge(context: Context) {
    private val appContext = context.applicationContext

    @JavascriptInterface
    fun getPlatformInfo(): String = JSONObject()
        .put("platform", "android")
        .put("applicationId", appContext.packageName)
        .put("androidApi", Build.VERSION.SDK_INT)
        .put("componentId", COMPONENT_ID)
        .toString()

    @JavascriptInterface
    fun getIntegrationStatus(): String = JSONObject()
        .put("hostIntegration", "not-connected")
        .put("accountHandoff", "not-implemented")
        .put("nativeMessaging", "not-implemented")
        .toString()

    companion object {
        const val COMPONENT_ID = "dev.rustite.comms-o1"
    }
}
