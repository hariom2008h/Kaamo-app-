package com.kaamo.app

import android.content.Intent
import android.util.Base64
import androidx.fragment.app.FragmentActivity
import com.truecaller.android.sdk.oAuth.TcOAuthCallback
import com.truecaller.android.sdk.oAuth.TcOAuthData
import com.truecaller.android.sdk.oAuth.TcOAuthError
import com.truecaller.android.sdk.oAuth.TcSdk
import com.truecaller.android.sdk.oAuth.TcSdkOptions
import org.json.JSONObject
import java.lang.ref.WeakReference
import java.math.BigInteger
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Locale

/**
 * One-tap Truecaller sign-in. The SDK shows Truecaller's own consent screen; we get back a one-time authorization code,
 * which the sign-up page sends (with the PKCE verifier) to our `truecaller-login` function. The function checks it with
 * Truecaller and returns a normal session. Nothing from Truecaller is trusted on the phone.
 */
object TruecallerAuth {
    /** Receives a JSON string: {"code":..,"verifier":..} or {"error":..}. Set by the sign-up WebView. */
    @Volatile var listener: ((String) -> Unit)? = null

    private var activityRef: WeakReference<FragmentActivity>? = null
    private var verifier: String? = null
    private var state: String? = null
    private var initialised = false

    private val callback = object : TcOAuthCallback {
        override fun onSuccess(tcOAuthData: TcOAuthData) {
            val v = verifier
            if (v == null || tcOAuthData.state != state) return emit(JSONObject().put("error", "state"))
            emit(JSONObject().put("code", tcOAuthData.authorizationCode).put("verifier", v))
        }

        override fun onFailure(tcOAuthError: TcOAuthError) {
            emit(JSONObject().put("error", "failed").put("errorCode", tcOAuthError.errorCode).put("msg", (tcOAuthError.errorMessage ?: "") + " | app " + (activityRef?.get()?.packageName ?: "") + " " + ownSha1()))
        }

        override fun onVerificationRequired(tcOAuthError: TcOAuthError?) {
            emit(JSONObject().put("error", "not_truecaller_user"))
        }
    }

    /** SHA-1 of the certificate this installed app is signed with; it must match the one in the Truecaller console. */
    @Suppress("DEPRECATION")
    private fun ownSha1(): String = runCatching {
        val a = activityRef?.get() ?: return@runCatching "?"
        val pm = a.packageManager
        val sig = if (android.os.Build.VERSION.SDK_INT >= 28) {
            pm.getPackageInfo(a.packageName, android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES).signingInfo?.apkContentsSigners?.firstOrNull()
        } else pm.getPackageInfo(a.packageName, android.content.pm.PackageManager.GET_SIGNATURES).signatures?.firstOrNull()
        val d = MessageDigest.getInstance("SHA-1").digest(sig!!.toByteArray())
        d.joinToString(":") { "%02X".format(it) }
    }.getOrDefault("?")

    private fun emit(j: JSONObject) { listener?.invoke(j.toString()) }

    fun init(activity: FragmentActivity) {
        activityRef = WeakReference(activity)
        initialised = runCatching {
            // Only people who have the Truecaller app (the non-Truecaller "missed call" mode is off in the console).
            TcSdk.init(TcSdkOptions.Builder(activity, callback).sdkOptions(TcSdkOptions.OPTION_VERIFY_ONLY_TC_USERS).build())
            true
        }.getOrDefault(false)
    }

    /** True only when the Truecaller app is on this phone and the SDK can use it. */
    fun available(): Boolean = initialised && runCatching { TcSdk.getInstance().isOAuthFlowUsable }.getOrDefault(false)

    fun start(hindi: Boolean) {
        val activity = activityRef?.get() ?: return emit(JSONObject().put("error", "no_activity"))
        if (!available()) return emit(JSONObject().put("error", "unavailable").put("msg", "SDK not usable: Truecaller app missing/old, or init failed"))
        runCatching {
            val rnd = SecureRandom()
            val st = BigInteger(130, rnd).toString(32)
            val bytes = ByteArray(64).also { rnd.nextBytes(it) }
            val ver = Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
            val challenge = Base64.encodeToString(
                MessageDigest.getInstance("SHA-256").digest(ver.toByteArray(Charsets.US_ASCII)),
                Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP,
            )
            state = st; verifier = ver
            val sdk = TcSdk.getInstance()
            sdk.setLocale(Locale(if (hindi) "hi" else "en"))
            sdk.setOAuthState(st)
            sdk.setOAuthScopes(arrayOf("openid", "phone"))
            sdk.setCodeChallenge(challenge)
            sdk.getAuthorizationCode(activity)
        }.onFailure { emit(JSONObject().put("error", "start").put("msg", it.javaClass.simpleName + ": " + (it.message ?: ""))) }
    }

    /** Called from the activity's onActivityResult; returns true if Truecaller's result was handled. */
    fun onActivityResult(activity: FragmentActivity, requestCode: Int, resultCode: Int, data: Intent?): Boolean =
        runCatching { TcSdk.getInstance().onActivityResultObtained(activity, requestCode, resultCode, data) }.getOrDefault(false)
}
