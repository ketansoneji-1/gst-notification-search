package com.kbsc.bhavbook

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.ByteArrayInputStream

/**
 * The whole app is one screen: a WebView showing the web app that is packaged in assets/www
 * (copied from grocery-app/web at build time).
 *
 * Security: the app has no internet permission, the WebView only ever shows the packaged pages
 * (served on a private https address by WebViewAssetLoader), and the page can ask the phone for
 * exactly two things: share a piece of text, and save a backup file. A link the user taps to an
 * online store is handed to the phone's browser (or that store's own app); it never loads here.
 */
class MainActivity : ComponentActivity() {

    internal lateinit var web: WebView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingBackup: String? = null

    /** Restore: the page's own file field opens the phone's file picker. */
    private val pickFile = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        fileCallback?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        fileCallback = null
    }

    /** Back up: the user chooses where the backup file is saved. */
    private val saveFile = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        val text = pendingBackup
        pendingBackup = null
        if (uri != null && text != null) {
            val saved = runCatching {
                checkNotNull(contentResolver.openOutputStream(uri)).use { it.write(text.toByteArray()) }
            }.isSuccess
            tellPage(if (saved) "Backup file saved" else "Could not save the backup file")
        }
    }

    @SuppressLint("SetJavaScriptEnabled") // the only pages ever loaded are the app's own packaged files
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val assets = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true // the list and the rate history live in the page's local storage
            settings.allowFileAccess = false
            settings.setSupportZoom(false)
            overScrollMode = View.OVER_SCROLL_NEVER
            setBackgroundColor(getColor(R.color.paper))
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse =
                    assets.shouldInterceptRequest(request.url) ?: notFound()

                // Only the packaged app loads here. A tapped https link (an online store) opens outside the app.
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (request.url.host == WebViewAssetLoader.DEFAULT_DOMAIN) return false
                    if (request.url.scheme == "https" && request.hasGesture()) openOutside(request.url)
                    return true
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams,
                ): Boolean {
                    fileCallback?.onReceiveValue(null)
                    fileCallback = callback
                    try {
                        pickFile.launch(arrayOf("application/json", "text/plain", "application/octet-stream"))
                    } catch (e: ActivityNotFoundException) {
                        fileCallback = null
                        callback.onReceiveValue(null)
                    }
                    return true
                }
            }
            addJavascriptInterface(Bridge(), "BhavBridge")
        }

        // Keep the page clear of the status bar, the navigation bar and the keyboard.
        val frame = FrameLayout(this).apply { addView(web) }
        ViewCompat.setOnApplyWindowInsetsListener(frame) { v, insets ->
            val safe = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime(),
            )
            v.setPadding(safe.left, safe.top, safe.right, safe.bottom)
            WindowInsetsCompat.CONSUMED
        }
        setContentView(frame)

        // Back closes an open sheet, then returns to the list, then leaves the privacy page or the app.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("window.BBBack ? window.BBBack() : false") { handled ->
                    if (handled == "true") return@evaluateJavascript
                    if (web.canGoBack()) web.goBack() else finish()
                }
            }
        })

        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(START_URL)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    private fun notFound() =
        WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), ByteArrayInputStream(ByteArray(0)))

    private fun openOutside(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE))
        } catch (e: ActivityNotFoundException) {
            tellPage("No browser on this phone can open the store")
        }
    }

    /** Shows a short message inside the page. */
    private fun tellPage(message: String) {
        web.evaluateJavascript("window.BBToast && window.BBToast(${JSONObject.quote(message)})", null)
    }

    /** The two things the page may ask the phone to do. Called by the page as BhavBridge.share(...) etc. */
    private inner class Bridge {
        @JavascriptInterface
        fun share(text: String) = runOnUiThread {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text.take(MAX_SHARE_CHARS))
            try {
                startActivity(Intent.createChooser(send, getString(R.string.share_title)))
            } catch (e: ActivityNotFoundException) {
                tellPage("No app on this phone can share text")
            }
        }

        @JavascriptInterface
        fun saveBackup(fileName: String, text: String) = runOnUiThread {
            pendingBackup = text
            try {
                saveFile.launch(fileName.replace(Regex("[^A-Za-z0-9._-]"), "_").take(60))
            } catch (e: ActivityNotFoundException) {
                pendingBackup = null
                tellPage("No file app on this phone can save the backup")
            }
        }
    }

    companion object {
        const val START_URL = "https://${WebViewAssetLoader.DEFAULT_DOMAIN}/assets/www/index.html"
        private const val MAX_SHARE_CHARS = 100_000
    }
}
