package com.kaamo.app

import android.content.Context

/** Small on-device preferences: dark mode, and whether the first-launch location prompt was shown. */
object AppPrefs {
    private fun p(c: Context) = c.getSharedPreferences("kaamo_prefs", Context.MODE_PRIVATE)
    fun dark(c: Context): Boolean = p(c).getBoolean("dark", false)
    fun setDark(c: Context, v: Boolean) = p(c).edit().putBoolean("dark", v).apply()
    fun askedLocation(c: Context): Boolean = p(c).getBoolean("asked_location", false)
    fun lang(c: Context): String? = p(c).getString("lang", null)
    fun clearLang(c: Context) = p(c).edit().remove("lang").apply()
    fun setLang(c: Context, v: String) = p(c).edit().putString("lang", v).apply()
    fun setAskedLocation(c: Context) = p(c).edit().putBoolean("asked_location", true).apply()
    /** Last listing status the provider has been told about; used to show "approved / not approved" once. */
    fun lastStatus(c: Context): String? = p(c).getString("last_status", null)
    fun setLastStatus(c: Context, v: String?) = p(c).edit().apply { if (v == null) remove("last_status") else putString("last_status", v) }.apply()
}
