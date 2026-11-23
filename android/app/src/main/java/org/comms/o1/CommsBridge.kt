package org.comms.o1
import android.webkit.JavascriptInterface
import android.util.Log
/** WebView bridge. Actual peer networking is deliberately not wired yet. */
class CommsBridge {
  @JavascriptInterface fun sendText(text: String) {
    if (text.length > 16000) return
    Log.d("COMMS", "UI requested outbound text (0 chars)")
    // TODO: hand off to the native peer transport after transport and crypto are implemented.
  }
  @JavascriptInterface fun status(): String = "Native shell · transport pending"
}