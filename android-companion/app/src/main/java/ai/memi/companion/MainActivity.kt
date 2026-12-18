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
            webViewClient = WebViewClient()
            webChromeClient = WebChromeClient()
            setBackgroundColor(android.graphics.Color.rgb(8, 5, 27))
        }
        setContentView(FrameLayout(this).apply { addView(webView) })
        if (savedInstanceState == null) webView.loadUrl("https://memi-ai.scratchwin.workers.dev/")
        else webView.restoreState(savedInstanceState)

        if (!prefs.getBoolean("wake_prompt_seen", false)) {
            AlertDialog.Builder(this)
                .setTitle("Enable Memi voice wake?")
                .setMessage("If enabled, Memi uses the microphone in a visible foreground service and listens for “Hey Memi” or “Memi” while the screen is off. Android will show an ongoing notification. Speech recognition availability and battery restrictions vary by device.")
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
        } else startWakeService()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == audioRequest && grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            startWakeService()
        } else Toast.makeText(this, "Microphone permission is needed for voice wake.", Toast.LENGTH_LONG).show()
    }

    private fun startWakeService() {
        val intent = Intent(this, WakeWordService::class.java)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(intent) else startService(intent)
        } catch (_: Exception) {
            Toast.makeText(this, "Could not start background voice wake. Check Android permissions and battery settings.", Toast.LENGTH_LONG).show()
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
