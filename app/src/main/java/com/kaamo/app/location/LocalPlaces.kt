package com.kaamo.app.location

import java.util.Locale

/**
 * Instant, offline place suggestions with spelling tolerance - no server call, so typing one letter already shows
 * results and the map server gets no load. Works for English and Hindi (Devanagari) typing.
 *
 * Matching uses a "sound skeleton": similar letters are merged (bh/b, th/t, w/v, sh/s ...) and vowels are dropped, so
 * "lader" finds Ladnun and "bhopaal" / "भोपाल" find Bhopal. One or two wrong letters are forgiven for longer words.
 */
private class P(val en: String, val hi: String, val state: String, val lat: Double, val lon: Double) {
    val label get() = "$en, $state"
    val keys: List<String> by lazy { (en.split(" ") + en.replace(" ", "") + hi.split(" ") + hi.replace(" ", "")).map { skeleton(it) }.filter { it.isNotEmpty() }.distinct() }
}

private val PLACES = listOf(
    P("Delhi", "दिल्ली", "Delhi", 28.61, 77.21),
    P("Mumbai", "मुंबई", "Maharashtra", 19.08, 72.88),
    P("Pune", "पुणे", "Maharashtra", 18.52, 73.86),
    P("Nagpur", "नागपुर", "Maharashtra", 21.15, 79.09),
    P("Nashik", "नासिक", "Maharashtra", 19.99, 73.79),
    P("Aurangabad", "औरंगाबाद", "Maharashtra", 19.88, 75.34),
    P("Thane", "ठाणे", "Maharashtra", 19.22, 72.98),
    P("Solapur", "सोलापुर", "Maharashtra", 17.66, 75.91),
    P("Kolhapur", "कोल्हापुर", "Maharashtra", 16.70, 74.24),
    P("Amravati", "अमरावती", "Maharashtra", 20.93, 77.75),
    P("Jaipur", "जयपुर", "Rajasthan", 26.91, 75.79),
    P("Jodhpur", "जोधपुर", "Rajasthan", 26.24, 73.02),
    P("Udaipur", "उदयपुर", "Rajasthan", 24.59, 73.71),
    P("Kota", "कोटा", "Rajasthan", 25.18, 75.83),
    P("Bikaner", "बीकानेर", "Rajasthan", 28.02, 73.31),
    P("Ajmer", "अजमेर", "Rajasthan", 26.45, 74.64),
    P("Alwar", "अलवर", "Rajasthan", 27.56, 76.61),
    P("Bharatpur", "भरतपुर", "Rajasthan", 27.22, 77.49),
    P("Sikar", "सीकर", "Rajasthan", 27.61, 75.14),
    P("Sri Ganganagar", "श्रीगंगानगर", "Rajasthan", 29.91, 73.88),
    P("Suratgarh", "सूरतगढ़", "Rajasthan", 29.32, 73.90),
    P("Hanumangarh", "हनुमानगढ़", "Rajasthan", 29.58, 74.32),
    P("Chittorgarh", "चित्तौड़गढ़", "Rajasthan", 24.88, 74.63),
    P("Bhilwara", "भीलवाड़ा", "Rajasthan", 25.35, 74.64),
    P("Pali", "पाली", "Rajasthan", 25.77, 73.32),
    P("Barmer", "बाड़मेर", "Rajasthan", 25.75, 71.39),
    P("Jaisalmer", "जैसलमेर", "Rajasthan", 26.92, 70.91),
    P("Churu", "चूरू", "Rajasthan", 28.30, 74.97),
    P("Nagaur", "नागौर", "Rajasthan", 27.20, 73.74),
    P("Ladnun", "लाडनूं", "Rajasthan", 27.65, 74.38),
    P("Jhunjhunu", "झुंझुनूं", "Rajasthan", 28.13, 75.40),
    P("Dausa", "दौसा", "Rajasthan", 26.89, 76.34),
    P("Tonk", "टोंक", "Rajasthan", 26.17, 75.79),
    P("Sawai Madhopur", "सवाई माधोपुर", "Rajasthan", 26.02, 76.35),
    P("Bundi", "बूंदी", "Rajasthan", 25.44, 75.64),
    P("Baran", "बारां", "Rajasthan", 25.10, 76.51),
    P("Jhalawar", "झालावाड़", "Rajasthan", 24.60, 76.16),
    P("Dungarpur", "डूंगरपुर", "Rajasthan", 23.84, 73.71),
    P("Banswara", "बांसवाड़ा", "Rajasthan", 23.55, 74.44),
    P("Pratapgarh", "प्रतापगढ़", "Rajasthan", 24.03, 74.78),
    P("Rajsamand", "राजसमंद", "Rajasthan", 25.07, 73.88),
    P("Sirohi", "सिरोही", "Rajasthan", 24.89, 72.86),
    P("Jalore", "जालौर", "Rajasthan", 25.35, 72.62),
    P("Karauli", "करौली", "Rajasthan", 26.50, 77.02),
    P("Dholpur", "धौलपुर", "Rajasthan", 26.70, 77.89),
    P("Bhopal", "भोपाल", "Madhya Pradesh", 23.26, 77.41),
    P("Indore", "इंदौर", "Madhya Pradesh", 22.72, 75.86),
    P("Jabalpur", "जबलपुर", "Madhya Pradesh", 23.18, 79.99),
    P("Gwalior", "ग्वालियर", "Madhya Pradesh", 26.22, 78.18),
    P("Ujjain", "उज्जैन", "Madhya Pradesh", 23.18, 75.78),
    P("Sagar", "सागर", "Madhya Pradesh", 23.84, 78.74),
    P("Rewa", "रीवा", "Madhya Pradesh", 24.53, 81.30),
    P("Satna", "सतना", "Madhya Pradesh", 24.58, 80.83),
    P("Ratlam", "रतलाम", "Madhya Pradesh", 23.33, 75.04),
    P("Dewas", "देवास", "Madhya Pradesh", 22.97, 76.05),
    P("Khandwa", "खंडवा", "Madhya Pradesh", 21.83, 76.35),
    P("Chhindwara", "छिंदवाड़ा", "Madhya Pradesh", 22.06, 78.94),
    P("Neemuch", "नीमच", "Madhya Pradesh", 24.47, 74.87),
    P("Mandsaur", "मंदसौर", "Madhya Pradesh", 24.07, 75.07),
    P("Lucknow", "लखनऊ", "Uttar Pradesh", 26.85, 80.95),
    P("Kanpur", "कानपुर", "Uttar Pradesh", 26.45, 80.35),
    P("Varanasi", "वाराणसी", "Uttar Pradesh", 25.32, 82.97),
    P("Agra", "आगरा", "Uttar Pradesh", 27.18, 78.02),
    P("Prayagraj", "प्रयागराज", "Uttar Pradesh", 25.44, 81.85),
    P("Meerut", "मेरठ", "Uttar Pradesh", 28.98, 77.71),
    P("Ghaziabad", "गाज़ियाबाद", "Uttar Pradesh", 28.67, 77.45),
    P("Noida", "नोएडा", "Uttar Pradesh", 28.54, 77.39),
    P("Gorakhpur", "गोरखपुर", "Uttar Pradesh", 26.76, 83.37),
    P("Bareilly", "बरेली", "Uttar Pradesh", 28.37, 79.43),
    P("Aligarh", "अलीगढ़", "Uttar Pradesh", 27.88, 78.08),
    P("Moradabad", "मुरादाबाद", "Uttar Pradesh", 28.84, 78.77),
    P("Mathura", "मथुरा", "Uttar Pradesh", 27.49, 77.67),
    P("Jhansi", "झांसी", "Uttar Pradesh", 25.45, 78.57),
    P("Saharanpur", "सहारनपुर", "Uttar Pradesh", 29.96, 77.55),
    P("Ayodhya", "अयोध्या", "Uttar Pradesh", 26.80, 82.20),
    P("Patna", "पटना", "Bihar", 25.59, 85.14),
    P("Gaya", "गया", "Bihar", 24.80, 85.00),
    P("Bhagalpur", "भागलपुर", "Bihar", 25.24, 86.97),
    P("Muzaffarpur", "मुजफ्फरपुर", "Bihar", 26.12, 85.39),
    P("Darbhanga", "दरभंगा", "Bihar", 26.16, 85.90),
    P("Purnia", "पूर्णिया", "Bihar", 25.78, 87.47),
    P("Ranchi", "रांची", "Jharkhand", 23.34, 85.31),
    P("Jamshedpur", "जमशेदपुर", "Jharkhand", 22.80, 86.20),
    P("Dhanbad", "धनबाद", "Jharkhand", 23.80, 86.43),
    P("Bokaro", "बोकारो", "Jharkhand", 23.67, 86.15),
    P("Raipur", "रायपुर", "Chhattisgarh", 21.25, 81.63),
    P("Bilaspur", "बिलासपुर", "Chhattisgarh", 22.08, 82.15),
    P("Bhilai", "भिलाई", "Chhattisgarh", 21.21, 81.38),
    P("Korba", "कोरबा", "Chhattisgarh", 22.35, 82.68),
    P("Kolkata", "कोलकाता", "West Bengal", 22.57, 88.36),
    P("Howrah", "हावड़ा", "West Bengal", 22.59, 88.26),
    P("Siliguri", "सिलीगुड़ी", "West Bengal", 26.73, 88.40),
    P("Durgapur", "दुर्गापुर", "West Bengal", 23.55, 87.32),
    P("Bhubaneswar", "भुवनेश्वर", "Odisha", 20.30, 85.82),
    P("Cuttack", "कटक", "Odisha", 20.46, 85.88),
    P("Puri", "पुरी", "Odisha", 19.81, 85.83),
    P("Rourkela", "राउरकेला", "Odisha", 22.26, 84.85),
    P("Ahmedabad", "अहमदाबाद", "Gujarat", 23.02, 72.57),
    P("Surat", "सूरत", "Gujarat", 21.17, 72.83),
    P("Vadodara", "वडोदरा", "Gujarat", 22.31, 73.18),
    P("Rajkot", "राजकोट", "Gujarat", 22.30, 70.80),
    P("Bhavnagar", "भावनगर", "Gujarat", 21.76, 72.15),
    P("Jamnagar", "जामनगर", "Gujarat", 22.47, 70.06),
    P("Gandhinagar", "गांधीनगर", "Gujarat", 23.22, 72.65),
    P("Bhuj", "भुज", "Gujarat", 23.25, 69.67),
    P("Chandigarh", "चंडीगढ़", "Chandigarh", 30.73, 76.78),
    P("Ludhiana", "लुधियाना", "Punjab", 30.90, 75.86),
    P("Amritsar", "अमृतसर", "Punjab", 31.63, 74.87),
    P("Jalandhar", "जालंधर", "Punjab", 31.33, 75.58),
    P("Patiala", "पटियाला", "Punjab", 30.34, 76.39),
    P("Bathinda", "बठिंडा", "Punjab", 30.21, 74.95),
    P("Gurugram", "गुरुग्राम", "Haryana", 28.46, 77.03),
    P("Faridabad", "फरीदाबाद", "Haryana", 28.41, 77.31),
    P("Hisar", "हिसार", "Haryana", 29.15, 75.72),
    P("Rohtak", "रोहतक", "Haryana", 28.89, 76.58),
    P("Panipat", "पानीपत", "Haryana", 29.39, 76.97),
    P("Karnal", "करनाल", "Haryana", 29.69, 76.99),
    P("Ambala", "अम्बाला", "Haryana", 30.38, 76.78),
    P("Sirsa", "सिरसा", "Haryana", 29.53, 75.03),
    P("Dehradun", "देहरादून", "Uttarakhand", 30.32, 78.03),
    P("Haridwar", "हरिद्वार", "Uttarakhand", 29.95, 78.16),
    P("Haldwani", "हल्द्वानी", "Uttarakhand", 29.22, 79.51),
    P("Shimla", "शिमला", "Himachal Pradesh", 31.10, 77.17),
    P("Jammu", "जम्मू", "Jammu and Kashmir", 32.73, 74.86),
    P("Srinagar", "श्रीनगर", "Jammu and Kashmir", 34.08, 74.80),
    P("Hyderabad", "हैदराबाद", "Telangana", 17.39, 78.49),
    P("Warangal", "वारंगल", "Telangana", 17.97, 79.59),
    P("Bengaluru", "बेंगलुरु", "Karnataka", 12.97, 77.59),
    P("Mysuru", "मैसूरु", "Karnataka", 12.30, 76.64),
    P("Hubballi", "हुबली", "Karnataka", 15.36, 75.12),
    P("Chennai", "चेन्नई", "Tamil Nadu", 13.08, 80.27),
    P("Coimbatore", "कोयंबटूर", "Tamil Nadu", 11.02, 76.96),
    P("Madurai", "मदुरै", "Tamil Nadu", 9.93, 78.12),
    P("Kochi", "कोच्चि", "Kerala", 9.93, 76.27),
    P("Thiruvananthapuram", "तिरुवनंतपुरम", "Kerala", 8.52, 76.94),
    P("Visakhapatnam", "विशाखापत्तनम", "Andhra Pradesh", 17.69, 83.22),
    P("Vijayawada", "विजयवाड़ा", "Andhra Pradesh", 16.51, 80.65),
    P("Guwahati", "गुवाहाटी", "Assam", 26.14, 91.74)
)

private val DEV_CONS = mapOf(
    'क' to "k", 'ख' to "k", 'ग' to "g", 'घ' to "g", 'ङ' to "n", 'च' to "c", 'छ' to "c", 'ज' to "j", 'झ' to "j", 'ञ' to "n",
    'ट' to "t", 'ठ' to "t", 'ड' to "d", 'ढ' to "d", 'ण' to "n", 'त' to "t", 'थ' to "t", 'द' to "d", 'ध' to "d", 'न' to "n",
    'प' to "p", 'फ' to "f", 'ब' to "b", 'भ' to "b", 'म' to "m", 'य' to "", 'र' to "r", 'ल' to "l", 'व' to "v",
    'श' to "s", 'ष' to "s", 'स' to "s", 'ह' to "h", 'ळ' to "l",
)

private fun isDevanagari(c: Char) = c in '\u0900'..'\u097F'

/** Sound skeleton of a word (see class comment). */
private fun skeleton(word: String): String {
    val w = word.lowercase(Locale.ROOT)
    val sb = StringBuilder()
    if (w.any { isDevanagari(it) }) {
        for ((i, c) in w.withIndex()) {
            when {
                DEV_CONS.containsKey(c) -> sb.append(DEV_CONS[c])
                c in '\u0904'..'\u0914' && i == 0 -> sb.append('a')
                c == '\u0958' || c == '\u0959' || c == '\u095B' || c == '\u095C' || c == '\u095D' -> sb.append('r')
            }
        }
    } else {
        var s = w.filter { it in 'a'..'z' }
        for ((from, to) in listOf("chh" to "c", "ch" to "c", "sh" to "s", "kh" to "k", "gh" to "g", "th" to "t", "dh" to "d", "bh" to "b", "ph" to "f", "jh" to "j", "ck" to "k", "w" to "v", "z" to "j", "q" to "k", "x" to "ks")) s = s.replace(from, to)
        s.forEachIndexed { i, c -> if (i == 0 || c !in "aeiouy") sb.append(if (i == 0 && c in "aeiouy") 'a' else c) }
    }
    val out = StringBuilder()
    for (c in sb) if (out.isEmpty() || out.last() != c) out.append(c)
    return out.toString()
}

private fun editDistance(a: String, b: String): Int {
    val d = IntArray(b.length + 1) { it }
    for (i in 1..a.length) {
        var prev = d[0]; d[0] = i
        for (j in 1..b.length) {
            val tmp = d[j]
            d[j] = minOf(d[j] + 1, d[j - 1] + 1, prev + if (a[i - 1] == b[j - 1]) 0 else 1)
            prev = tmp
        }
    }
    return d[b.length]
}

/** Readable English spelling of Hindi text, used to ask the map server about villages typed in Devanagari. */
fun romanize(text: String): String {
    if (text.none { isDevanagari(it) }) return text
    val cons = mapOf(
        'क' to "k", 'ख' to "kh", 'ग' to "g", 'घ' to "gh", 'ङ' to "n", 'च' to "ch", 'छ' to "chh", 'ज' to "j", 'झ' to "jh", 'ञ' to "n",
        'ट' to "t", 'ठ' to "th", 'ड' to "d", 'ढ' to "dh", 'ण' to "n", 'त' to "t", 'थ' to "th", 'द' to "d", 'ध' to "dh", 'न' to "n",
        'प' to "p", 'फ' to "f", 'ब' to "b", 'भ' to "bh", 'म' to "m", 'य' to "y", 'र' to "r", 'ल' to "l", 'व' to "v",
        'श' to "sh", 'ष' to "sh", 'स' to "s", 'ह' to "h", 'ळ' to "l",
    )
    val indep = mapOf('अ' to "a", 'आ' to "aa", 'इ' to "i", 'ई' to "ee", 'उ' to "u", 'ऊ' to "oo", 'ऋ' to "ri", 'ए' to "e", 'ऐ' to "ai", 'ओ' to "o", 'औ' to "au")
    val matra = mapOf('ा' to "a", 'ि' to "i", 'ी' to "ee", 'ु' to "u", 'ू' to "oo", 'े' to "e", 'ै' to "ai", 'ो' to "o", 'ौ' to "au", 'ृ' to "ri")
    val out = StringBuilder()
    var pendingA = false
    fun flush(atEnd: Boolean) { if (pendingA && !atEnd) out.append('a'); pendingA = false }
    for ((i, c) in text.withIndex()) {
        val next = text.getOrNull(i + 1)
        when {
            cons.containsKey(c) -> { flush(false); out.append(cons[c]); pendingA = true; if (next == null || next == ' ') { pendingA = false } }
            matra.containsKey(c) -> { pendingA = false; out.append(matra[c]) }
            c == '्' -> pendingA = false
            c == 'ं' || c == 'ँ' -> { flush(false); out.append('n') }
            c == 'ः' -> { flush(false); out.append('h') }
            indep.containsKey(c) -> { flush(false); out.append(indep[c]) }
            c == '़' -> Unit
            isDevanagari(c) -> Unit
            else -> { flush(true); out.append(c) }
        }
    }
    return out.toString()
}

/** Instant suggestions from the bundled list of Indian cities and district towns. Safe to call on every keystroke. */
fun localPlaces(query: String, limit: Int = 6): List<PlaceHit> {
    val q = query.trim()
    if (q.isEmpty()) return emptyList()
    val kq = skeleton(q)
    if (kq.isEmpty()) return emptyList()
    val allowed = when { kq.length >= 6 -> 2; kq.length >= 3 -> 1; else -> 0 }
    return PLACES.mapNotNull { p ->
        var best = Int.MAX_VALUE
        for (k in p.keys) {
            if (k.startsWith(kq)) { best = 0; break }
            if (allowed > 0 && k[0] == kq[0] && k.length >= kq.length - 1) {
                for (len in (kq.length - 1)..(kq.length + 1)) {
                    if (len in 1..k.length) best = minOf(best, editDistance(kq, k.substring(0, len)))
                }
            }
        }
        if (best <= allowed) Triple(p, best, p.en.length) else null
    }.sortedWith(compareBy({ it.second }, { it.third })).take(limit)
        .map { (p, _, _) -> PlaceHit(p.label, DeviceLocation(p.lat, p.lon)) }
}
