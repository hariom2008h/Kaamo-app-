package com.kaamo.app.data.supabase

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/** Result of one HTTP call. [code] is -1 when the network failed. */
class ApiResponse(val code: Int, val body: String) {
    val ok: Boolean get() = code in 200..299
}

/**
 * Minimal Supabase client (Auth + PostgREST RPC) over OkHttp, so the project needs no extra SDK.
 * The session lives in EncryptedSharedPreferences (Android Keystore). Only if the Keystore is
 * unusable does it fall back to plain private SharedPreferences so the app still works.
 */
class SupabaseApi(context: Context, baseUrl: String, private val anonKey: String) {
    private val baseUrl = baseUrl.trimEnd('/')
    private val prefs: SharedPreferences = openSessionPrefs(context)
    private val http = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    private var accessToken: String?
        get() = prefs.getString("access_token", null)
        set(value) { prefs.edit().putString("access_token", value).apply() }
    private var refreshToken: String?
        get() = prefs.getString("refresh_token", null)
        set(value) { prefs.edit().putString("refresh_token", value).apply() }

    val signedIn: Boolean get() = accessToken != null

    /** "Customer" or "Partner": remembered with the session so a returning user skips role selection and sign-in. */
    var role: String?
        get() = prefs.getString("role", null)
        set(value) { prefs.edit().putString("role", value).apply() }

    /** Stores a session from an auth response. Empty / non-JSON / token-less bodies are ignored (session stays as it was). */
    fun saveSession(body: String) {
        val json = try { JSONObject(body) } catch (_: org.json.JSONException) { return }
        val access = json.optString("access_token")
        if (access.isEmpty()) return
        accessToken = access
        refreshToken = json.optString("refresh_token").ifEmpty { null }
    }

    /** The current session as JSON for the embedded web form, or null when signed out. */
    fun sessionJson(): String? {
        val access = accessToken ?: return null
        return JSONObject().put("access_token", access).put("refresh_token", refreshToken.orEmpty()).toString()
    }

    fun clearSession() {
        accessToken = null
        refreshToken = null
        role = null
    }

    /** Auth endpoints (/auth/v1/...) never send the user token. */
    suspend fun auth(path: String, body: JSONObject): ApiResponse =
        withContext(Dispatchers.IO) { execute("/auth/v1$path", body, useUserToken = false) }

    /** Calls a Postgres function. Retries once after refreshing an expired session. */
    suspend fun rpc(function: String, args: JSONObject = JSONObject()): ApiResponse =
        withContext(Dispatchers.IO) {
            val path = "/rest/v1/rpc/$function"
            val usedToken = accessToken
            var response = execute(path, args, useUserToken = true)
            if (response.code == 401 && refresh(usedToken)) response = execute(path, args, useUserToken = true)
            response
        }

    private val refreshLock = Any()

    /**
     * Only one refresh runs at a time. A second caller that arrives after the first one finished sees a
     * newer access token and simply reuses it (the old refresh token is already rotated and would fail).
     */
    private fun refresh(failedAccessToken: String?): Boolean = synchronized(refreshLock) {
        if (accessToken != null && accessToken != failedAccessToken) return true
        val token = refreshToken ?: return false
        val response = execute(
            "/auth/v1/token?grant_type=refresh_token",
            JSONObject().put("refresh_token", token),
            useUserToken = false,
        )
        if (!response.ok) {
            // Log out only when the server rejected the refresh token; a flaky network (-1) or 5xx must not log the user out.
            if (response.code in 400..499) clearSession()
            return false
        }
        saveSession(response.body)
        return accessToken != null
    }

    private fun execute(path: String, body: JSONObject, useUserToken: Boolean): ApiResponse {
        var bearer = anonKey
        if (useUserToken) {
            // Never fall back to the anon key for user RPCs: list/search would silently return an empty "200 []".
            if (accessToken == null && refreshToken != null) refresh(null)
            bearer = accessToken ?: return ApiResponse(401, "")
        }
        val request = Request.Builder()
            .url(baseUrl + path)
            .header("apikey", anonKey)
            .header("Authorization", "Bearer $bearer")
            .post(body.toString().toRequestBody(jsonType))
            .build()
        return try {
            http.newCall(request).execute().use { ApiResponse(it.code, it.body?.string().orEmpty()) }
        } catch (e: IOException) {
            ApiResponse(-1, "")
        }
    }

    private companion object {
        const val LEGACY_PREFS = "kaamo_session"
        const val ENCRYPTED_PREFS = "kaamo_session_enc"

        private fun createEncrypted(context: Context): SharedPreferences? = runCatching {
            val masterKey = MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build()
            EncryptedSharedPreferences.create(
                context, ENCRYPTED_PREFS, masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
            )
        }.getOrNull()

        /** Encrypted prefs, with a one-time move of an existing plaintext session so users stay logged in. */
        fun openSessionPrefs(context: Context): SharedPreferences {
            val legacy = context.getSharedPreferences(LEGACY_PREFS, Context.MODE_PRIVATE)
            val secure = createEncrypted(context) ?: run {
                // Keystore was reset (e.g. new screen lock): the old ciphertext is unreadable, start the file fresh.
                runCatching { context.deleteSharedPreferences(ENCRYPTED_PREFS) }
                createEncrypted(context)
            } ?: return legacy
            if (legacy.all.isNotEmpty()) {
                val moved = secure.edit().apply {
                    for (key in listOf("access_token", "refresh_token", "role")) {
                        if (!secure.contains(key)) legacy.getString(key, null)?.let { putString(key, it) }
                    }
                }.commit()
                if (moved) legacy.edit().clear().apply()
            }
            return secure
        }
    }
}
