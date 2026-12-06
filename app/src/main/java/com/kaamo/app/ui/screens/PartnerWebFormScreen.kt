package com.kaamo.app.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.widget.Toast
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import com.kaamo.app.ui.i18n.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.kaamo.app.data.supabase.SupabaseApi
import com.kaamo.app.ui.theme.KaamoColors

/**
 * The service-provider registration form is the hosted web app (?embed=1), so the admin panel's
 * changes show up here without a new app release. The app hands its sign-in to the page through
 * the [KaamoBridge] and the page tells the app when to close or when the listing was saved.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun PartnerWebFormScreen(
    url: String,
    api: SupabaseApi,
    onClose: () -> Unit,
    onDone: (phonePublic: Boolean) -> Unit,
    onOpenExternal: (String) -> Unit,
) {
    val context = LocalContext.current
    val latestClose by rememberUpdatedState(onClose)
    val latestDone by rememberUpdatedState(onDone)
    val latestExternal by rememberUpdatedState(onOpenExternal)
    val host = remember(url) { Uri.parse(url).host.orEmpty() }
    // WebView.url may only be read on the main thread, but bridge calls arrive on the JavaBridge thread,
    // so the page URL is mirrored here from the WebViewClient callbacks (main thread).
    val currentPageUrl = remember { TrustedPageUrl() }

    var webView by remember { mutableStateOf<WebView?>(null) }
    var loading by remember { mutableStateOf(true) }
    var failed by remember { mutableStateOf(false) }
    var pendingGeo by remember { mutableStateOf<Pair<String, GeolocationPermissions.Callback>?>(null) }

    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { grants ->
        pendingGeo?.let { (origin, callback) -> callback.invoke(origin, grants.values.any { it }, false) }
        pendingGeo = null
    }

    // Back inside the form goes to the previous step; from the first step it leaves the form.
    BackHandler {
        val view = webView
        if (view == null) latestClose()
        else view.evaluateJavascript("(window.kaamoBack && window.kaamoBack()) === true") { handled ->
            if (handled != "true") latestClose()
        }
    }

    DisposableEffect(Unit) { onDispose { webView?.destroy(); webView = null } }

    // When the internet comes back, reload the form on its own.
    DisposableEffect(Unit) {
        val cm = context.getSystemService(android.content.Context.CONNECTIVITY_SERVICE) as? android.net.ConnectivityManager
        val cb = object : android.net.ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: android.net.Network) {
                Handler(Looper.getMainLooper()).post { if (failed) { failed = false; loading = true; webView?.loadUrl(url) } }
            }
        }
        runCatching { cm?.registerDefaultNetworkCallback(cb) }
        onDispose { runCatching { cm?.unregisterNetworkCallback(cb) } }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(KaamoColors.White)
            .statusBarsPadding()
            .navigationBarsPadding()   // keep the page above the system navigation buttons
            .imePadding(),
    ) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                WebView(ctx).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.allowFileAccess = false
                    settings.allowContentAccess = false
                    settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                    settings.setGeolocationEnabled(true)
                    setBackgroundColor(android.graphics.Color.WHITE)
                    addJavascriptInterface(
                        KaamoBridge(
                            api, context.applicationContext, host, { currentPageUrl.value },
                            onClose = { latestClose() }, onDone = { latestDone(it) },
                        ),
                        "KaamoAndroid",
                    )
                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                            val target = request.url
                            if (target.scheme == "truecallersdk") {   // Truecaller's sign-in sheet, opened by the page
                                val opened = runCatching {
                                    view.context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, target).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK))
                                }.isSuccess
                                if (!opened) {
                                    Toast.makeText(view.context, com.kaamo.app.ui.i18n.tr("Use OTP to sign in"), Toast.LENGTH_SHORT).show()
                                }
                                return true
                            }
                            val inForm = target.scheme == "https" && target.host == host &&
                                target.path == "/app.html"
                            if (inForm) return false
                            // Policy pages and anything else open in the browser, never next to the sign-in bridge.
                            latestExternal(target.toString())
                            return true
                        }

                        override fun onPageStarted(view: WebView, pageUrl: String?, favicon: Bitmap?) {
                            currentPageUrl.value = pageUrl
                            loading = true
                        }

                        override fun onPageFinished(view: WebView, pageUrl: String?) {
                            currentPageUrl.value = pageUrl
                            loading = false
                        }

                        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, errorResponse: WebResourceResponse) {
                            // A 404/500 from the host would show a raw server page; show the native Retry screen instead.
                            if (request.isForMainFrame && errorResponse.statusCode >= 400) { failed = true; view.loadUrl("about:blank") }
                        }

                        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                            if (request.isForMainFrame) { failed = true; view.loadUrl("about:blank") }   // hide the browser's own error page
                        }
                    }
                    webChromeClient = object : WebChromeClient() {
                        override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                            // Only the app's own https page may read the phone's location.
                            val o = Uri.parse(origin)
                            if (o.scheme != "https" || o.host != host) {
                                callback.invoke(origin, false, false)
                                return
                            }
                            val granted = listOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
                                .any { ContextCompat.checkSelfPermission(ctx, it) == PackageManager.PERMISSION_GRANTED }
                            if (granted) {
                                callback.invoke(origin, true, false)
                            } else {
                                pendingGeo = origin to callback
                                permissionLauncher.launch(
                                    arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION),
                                )
                            }
                        }
                    }
                    loadUrl(url)
                    webView = this
                }
            },
        )

        if (loading && !failed) {
            CircularProgressIndicator(color = KaamoColors.Teal, modifier = Modifier.align(Alignment.Center))
        }
        if (failed) {
            Column(
                modifier = Modifier.fillMaxSize().background(KaamoColors.White).padding(32.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                Text(
                    "फ़ॉर्म नहीं खुल पाया। इंटरनेट जाँचें।\nCouldn't open the form. Check your internet.",
                    textAlign = TextAlign.Center,
                    color = KaamoColors.Ink,
                )
                Button(
                    onClick = {
                        failed = false
                        loading = true
                        webView?.loadUrl(url)
                    },
                    modifier = Modifier.padding(top = 16.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = androidx.compose.ui.graphics.Color(0xFF0A7D4F), contentColor = androidx.compose.ui.graphics.Color.White),
                ) { Text("दोबारा कोशिश / Retry", color = androidx.compose.ui.graphics.Color.White) }
                Button(
                    onClick = { latestClose() },
                    modifier = Modifier.padding(top = 8.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = androidx.compose.ui.graphics.Color(0xFF0A7D4F), contentColor = androidx.compose.ui.graphics.Color.White),
                ) { Text("वापस / Back", color = androidx.compose.ui.graphics.Color.White) }
            }
        }
    }
}

/** Last page URL reported by the WebViewClient; safe to read from any thread. */
private class TrustedPageUrl {
    @Volatile var value: String? = null
}

/**
 * What the embedded page may call. Only the app's own https page is ever loaded into this WebView, and every
 * call that touches the session or role is ignored unless the page currently shown is on [trustedHost].
 */
private class KaamoBridge(
    private val api: SupabaseApi,
    private val appContext: android.content.Context,
    private val trustedHost: String,
    private val currentUrl: () -> String?,
    private val onClose: () -> Unit,
    private val onDone: (Boolean) -> Unit,
) {
    private val main = Handler(Looper.getMainLooper())

    private fun isTrusted(): Boolean {
        val u = currentUrl()?.let { Uri.parse(it) } ?: return false
        return u.scheme == "https" && u.host == trustedHost
    }

    @JavascriptInterface fun getSession(): String? =
        if (!isTrusted()) null else synchronized(api) { api.sessionJson() }

    @JavascriptInterface fun saveSession(json: String) {
        if (!isTrusted()) return
        synchronized(api) { runCatching { api.saveSession(json) } }
    }

    @JavascriptInterface fun clearSession() {
        if (!isTrusted()) return
        synchronized(api) { api.clearSession() }
    }

    /** The sign-up page tells the app which kind of account was chosen ("partner" or "customer"). */
    @JavascriptInterface fun setRole(role: String) {
        if (!isTrusted()) return
        synchronized(api) {
            api.role = if (role == "partner") com.kaamo.app.model.UserRole.Partner.name else com.kaamo.app.model.UserRole.Customer.name
        }
    }

    /** The page reports the language picked at the start so the whole app follows it. */
    @JavascriptInterface fun setLanguage(code: String) {
        if (!isTrusted()) return
        main.post { com.kaamo.app.ui.i18n.Lang.set(appContext, code == "hi") }
    }

    /** "true" only when the Truecaller app is on this phone, so the page shows the one-tap button only then. */
    @JavascriptInterface fun truecallerAvailable(): Boolean = runCatching {
        appContext.packageManager.getLaunchIntentForPackage("com.truecaller") != null
    }.getOrDefault(false)

    @JavascriptInterface fun close() {
        if (!isTrusted()) return
        main.post { onClose() }
    }

    @JavascriptInterface fun done(phonePublic: Boolean) {
        if (!isTrusted()) return
        main.post { onDone(phonePublic) }
    }
}
