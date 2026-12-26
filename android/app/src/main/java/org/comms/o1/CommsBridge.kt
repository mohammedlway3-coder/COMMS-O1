package org.comms.o1

import android.content.Context
import android.os.Build
import android.webkit.JavascriptInterface
import org.json.JSONObject
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth

/**
 * Deliberately small, read-only bridge for the bundled COMMS-O1 web client.
 *
 * No account tokens, credentials, arbitrary intents, file access, or network
 * operations are exposed. The only account surface is safe display identity.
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
    fun getIntegrationStatus(): String {
        val configured = try { FirebaseApp.getInstance(); true } catch (_: Exception) { false }
        val user = try { FirebaseAuth.getInstance().currentUser } catch (_: Exception) { null }
        return JSONObject()
            .put("hostIntegration", if (configured) "firebase-configured" else "firebase-not-configured")
            .put("accountHandoff", if (user != null) "signed-in" else "awaiting-rustite")
            .put("nativeMessaging", "not-implemented")
            .toString()
    }

    @JavascriptInterface
    fun getIdentityState(): String {
        val configured = try { FirebaseApp.getInstance(); true } catch (_: Exception) { false }
        val user = try { FirebaseAuth.getInstance().currentUser } catch (_: Exception) { null }
        val result = JSONObject()
            .put("firebaseConfigured", configured)
            .put("authenticated", user != null)
        if (user != null) {
            result.put("uid", user.uid)
                .put("displayName", user.displayName ?: "Rustite user")
                .put("emailVerified", user.isEmailVerified)
        }
        return result.toString()
    }

    companion object {
        const val COMPONENT_ID = "dev.rustite.comms-o1"
    }
}
