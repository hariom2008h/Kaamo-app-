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
                "https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=16&accept-language=en&lat=%.3f&lon=%.3f",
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

private val placeCache = object : LinkedHashMap<String, List<PlaceHit>>(64, 0.75f, true) {
    override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, List<PlaceHit>>?) = size > 80
}

private fun httpGet(u: String): String? {
    val conn = (URL(u).openConnection() as HttpURLConnection).apply {
        connectTimeout = 6000
        readTimeout = 6000
        setRequestProperty("User-Agent", "Kaamo-directory-android/1.0 (https://kaamo-web.vercel.app)")
        setRequestProperty("Accept", "application/json")
    }
    return try {
        if (conn.responseCode == 200) conn.inputStream.bufferedReader().readText() else null
    } finally {
        conn.disconnect()
    }
}

/**
 * Finds places in India by name while the user types. Uses Photon (OpenStreetMap, built for search-as-you-type, forgives
 * spelling mistakes, understands Hindi and English), falling back to Nominatim. Answers are cached on the device so the
 * same text is never asked twice; the caller waits for a short typing pause (debounce) before calling.
 * Returns null when the server could not be reached (no internet), so the screen can say so.
 */
suspend fun searchPlaces(query: String): List<PlaceHit>? = withContext(Dispatchers.IO) {
    val q = query.trim().replace(Regex("\\s+"), " ")
    if (q.isEmpty()) return@withContext emptyList()
    val key = q.lowercase(Locale.ROOT)
    synchronized(placeCache) { placeCache[key] }?.let { return@withContext it }
    val enc = java.net.URLEncoder.encode(romanize(q), "UTF-8")
    val hits: List<PlaceHit>? = try {
        httpGet("https://photon.komoot.io/api/?limit=8&bbox=68.1,6.7,97.5,35.7&lat=22.5&lon=79&q=$enc")?.let { body ->
            val arr = JSONObject(body).optJSONArray("features") ?: return@let emptyList()
            (0 until arr.length()).mapNotNull { i ->
                val f = arr.optJSONObject(i) ?: return@mapNotNull null
                val pr = f.optJSONObject("properties") ?: return@mapNotNull null
                if (pr.optString("countrycode").let { it.isNotEmpty() && it != "IN" }) return@mapNotNull null
                val c = f.optJSONObject("geometry")?.optJSONArray("coordinates") ?: return@mapNotNull null
                fun s(k: String) = pr.optString(k).takeIf { it.isNotBlank() }
                val name = s("name") ?: return@mapNotNull null
                val label = listOfNotNull(name, s("district") ?: s("county"), s("state")).distinct().joinToString(", ")
                PlaceHit(label, DeviceLocation(c.optDouble(1), c.optDouble(0)))
            }.distinctBy { it.label }.take(6)
        }
    } catch (e: Exception) {
        null
    }
    val result = hits ?: try {
        httpGet("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=in&accept-language=en&q=$enc")?.let { body ->
            val arr = org.json.JSONArray(body)
            (0 until arr.length()).mapNotNull { i ->
                val o = arr.optJSONObject(i) ?: return@mapNotNull null
                val lat = o.optString("lat").toDoubleOrNull() ?: return@mapNotNull null
                val lon = o.optString("lon").toDoubleOrNull() ?: return@mapNotNull null
                val name = o.optString("display_name").split(",").map { it.trim() }.filter { it.isNotEmpty() }.take(3).joinToString(", ")
                PlaceHit(name.ifBlank { q }, DeviceLocation(lat, lon))
            }
        }
    } catch (e: Exception) {
        null
    }
    if (result != null) synchronized(placeCache) { placeCache[key] = result }
    result
}
