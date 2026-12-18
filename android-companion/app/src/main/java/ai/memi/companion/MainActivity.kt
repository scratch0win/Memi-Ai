package ai.memi.companion

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast

/**
 * Native Android shell for Memi.
 * Existing web UI remains the main screen; wake listening is opt-in and visibly notified.
 */
class MainActivity : Activity() {
    private lateinit var webView: WebView
    private val audioRequest = 71
    private val prefs by lazy { getSharedPreferences("memi_companion", MODE_PRIVATE) }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    view?.evaluateJavascript(
                        """
                        (function() {
                          if (typeof window.toggleListening !== 'function' || window.__memiNativeToggleInstalled) return;
                          window.__memiNativeToggleInstalled = true;
                          window.toggleListening = function() {
                            try {
                              var result = window.MemiAndroid.toggleWakeListening();
                              var orb = document.getElementById('voiceOrb');
                              var status = document.getElementById('status');
                              if (result === 'started') {
                                if (orb) { orb.classList.add('active'); orb.setAttribute('aria-pressed', 'true'); }
                                if (status) status.textContent = 'Memi wake listening is ON. Say “Hey Memi”.';
                              } else if (result === 'stopped') {
                                if (orb) { orb.classList.remove('active'); orb.setAttribute('aria-pressed', 'false'); }
                                if (status) status.textContent = 'Memi microphone listening is OFF.';
                              } else if (result === 'permission') {
                                if (status) status.textContent = 'Please allow microphone permission, then double tap again.';
                              } else if (status) {
                                status.textContent = 'Could not change microphone listening state.';
                              }
                            } catch (e) {
                              var status = document.getElementById('status');
                              if (status) status.textContent = 'Native microphone control is unavailable.';
                            }
                          };
                        })();
                        """.trimIndent(),
                        null
                    )
                }
            }
            webChromeClient = WebChromeClient()
            addJavascriptInterface(MemiJavascriptBridge(), "MemiAndroid")
            setBackgroundColor(android.graphics.Color.rgb(8, 5, 27))
        }
        setContentView(FrameLayout(this).apply { addView(webView) })
        if (savedInstanceState == null) webView.loadUrl("https://memi-ai.scratchwin.workers.dev/")
        else webView.restoreState(savedInstanceState)

        if (!prefs.getBoolean("wake_prompt_seen", false)) {
            AlertDialog.Builder(this)
                .setTitle("Enable Memi voice wake?")
                .setMessage("Allow microphone access so you can double-tap Memi’s orb to turn wake listening on or off. When listening is on, Android shows an ongoing notification. Speech recognition availability and battery restrictions vary by device.")
                .setNegativeButton("Not now") { _, _ -> prefs.edit().putBoolean("wake_prompt_seen", true).apply() }
                .setPositiveButton("Continue") { _, _ ->
                    prefs.edit().putBoolean("wake_prompt_seen", true).apply()
                    requestWakePermission()
                }
                .show()
        }
    }

    private fun requestWakePermission() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), audioRequest)
        } else Toast.makeText(this, "Microphone is ready. Double-tap Memi's orb to start or stop listening.", Toast.LENGTH_LONG).show()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == audioRequest && grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            Toast.makeText(this, "Microphone allowed. Double-tap Memi's orb to start or stop listening.", Toast.LENGTH_LONG).show()
        } else Toast.makeText(this, "Microphone permission is needed for voice wake.", Toast.LENGTH_LONG).show()
    }

    private fun startWakeService(): Boolean {
        val intent = Intent(this, WakeWordService::class.java)
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(intent) else startService(intent)
            prefs.edit().putBoolean("wake_listening", true).apply()
            true
        } catch (_: Exception) {
            Toast.makeText(this, "Could not start background voice wake. Check Android permissions and battery settings.", Toast.LENGTH_LONG).show()
            false
        }
    }

    private fun stopWakeService() {
        val intent = Intent(this, WakeWordService::class.java).setAction(WakeWordService.ACTION_STOP)
        try { startService(intent) } catch (_: Exception) { stopService(Intent(this, WakeWordService::class.java)) }
        prefs.edit().putBoolean("wake_listening", false).apply()
    }

    private inner class MemiJavascriptBridge {
        @JavascriptInterface
        fun toggleWakeListening(): String {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread { requestWakePermission() }
                return "permission"
            }
            return if (prefs.getBoolean("wake_listening", false)) {
                stopWakeService()
                "stopped"
            } else {
                if (startWakeService()) "started" else "error"
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    @Deprecated("Deprecated in Android API")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        if (::webView.isInitialized) webView.destroy()
        super.onDestroy()
    }
}
