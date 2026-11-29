package com.kaamo.app.location

import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/**
 * Looks up a readable place name ("Rampura, Huzur, Bhopal") for the user's position from OpenStreetMap (Nominatim),
 * straight from the device (OSM blocks cloud servers). The position is rounded to about 110 m first. Returns null
 * when the lookup fails; the directory then just says "your current GPS position".
 */
suspend fun placeLabel(location: DeviceLocation): String? = withContext(Dispatchers.IO) {
    try {
        val url = URL(
            String.format(
                Locale.US,
                "https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=14&accept-language=en&lat=%.3f&lon=%.3f",
                location.latitude, location.longitude,
            ),
        )
        val conn = (url.openConnection() as HttpURLConnection).apply {
            connectTimeout = 8000
            readTimeout = 8000
            setRequestProperty("User-Agent", "Kaamo-directory-android/1.0 (https://kaamo-web.vercel.app)")
            setRequestProperty("Accept", "application/json")
        }
        try {
            if (conn.responseCode != 200) return@withContext null
            val address = JSONObject(conn.inputStream.bufferedReader().readText()).optJSONObject("address") ?: return@withContext null
            fun s(k: String) = address.optString(k).takeIf { it.isNotBlank() }
            val town = s("village") ?: s("hamlet") ?: s("suburb") ?: s("neighbourhood") ?: s("town") ?: s("city")
            val county = s("county")?.takeIf { it != town }
            listOfNotNull(town, county, s("state_district"), s("state")).distinct().take(3).joinToString(", ").ifBlank { null }
        } finally {
            conn.disconnect()
        }
    } catch (e: Exception) {
        null
    }
}

/** A place the user typed to search for (a village, town or area). */
data class PlaceHit(val label: String, val location: DeviceLocation)

/** Finds places in India by name from OpenStreetMap (straight from the device). Empty when nothing matches or offline. */
suspend fun searchPlaces(query: String): List<PlaceHit> = withContext(Dispatchers.IO) {
    val q = query.trim()
    if (q.length < 2) return@withContext emptyList()
    try {
        val url = URL(
            "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=in&accept-language=en&q=" +
                java.net.URLEncoder.encode(q, "UTF-8"),
        )
        val conn = (url.openConnection() as HttpURLConnection).apply {
            connectTimeout = 8000
            readTimeout = 8000
            setRequestProperty("User-Agent", "Kaamo-directory-android/1.0 (https://kaamo-web.vercel.app)")
            setRequestProperty("Accept", "application/json")
        }
        try {
            if (conn.responseCode != 200) return@withContext emptyList()
            val arr = org.json.JSONArray(conn.inputStream.bufferedReader().readText())
            (0 until arr.length()).mapNotNull { i ->
                val o = arr.optJSONObject(i) ?: return@mapNotNull null
                val lat = o.optString("lat").toDoubleOrNull() ?: return@mapNotNull null
                val lon = o.optString("lon").toDoubleOrNull() ?: return@mapNotNull null
                val name = o.optString("display_name").split(",").map { it.trim() }.filter { it.isNotEmpty() }.take(3).joinToString(", ")
                PlaceHit(name.ifBlank { q }, DeviceLocation(lat, lon))
            }
        } finally {
            conn.disconnect()
        }
    } catch (e: Exception) {
        emptyList()
    }
}
