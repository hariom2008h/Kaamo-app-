package com.kaamo.app.ui.i18n

import android.content.Context
import androidx.compose.material3.LocalTextStyle
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.TextUnit
import com.kaamo.app.AppPrefs

/**
 * App language. The choice is made once on the first sign-up screen (or later in Settings) and applies to the whole
 * app. Screens keep their English text in code; [Text] and [tr] swap in Hindi from [HI] when Hindi is selected.
 */
object Lang {
    var hindi by mutableStateOf(false)
        private set

    /** True once the person has picked a language (so the sign-up page does not ask again). */
    var chosen by mutableStateOf(false)
        private set

    fun init(context: Context) {
        val saved = AppPrefs.lang(context)
        hindi = saved == "hi"
        chosen = saved != null
    }

    fun set(context: Context, hindi: Boolean) {
        this.hindi = hindi
        chosen = true
        AppPrefs.setLang(context, if (hindi) "hi" else "en")
    }

    /** Back to "no language picked yet", so the next sign-up starts at the language page. */
    fun reset(context: Context) {
        hindi = false
        chosen = false
        AppPrefs.clearLang(context)
    }

    val code: String get() = if (hindi) "hi" else "en"
}

/** Translate an English UI string when Hindi is selected; unknown strings stay as they are. */
fun tr(s: String): String {
    if (!Lang.hindi) return s
    HI[s]?.let { return it }
    for ((re, build) in RULES) {
        val m = re.matchEntire(s) ?: continue
        return build(m.groupValues.drop(1).map { tr(it) })
    }
    return s
}

/** Drop-in replacement for material3 Text that translates its string. */
@Composable
fun Text(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = Color.Unspecified,
    fontSize: TextUnit = TextUnit.Unspecified,
    fontStyle: FontStyle? = null,
    fontWeight: FontWeight? = null,
    fontFamily: FontFamily? = null,
    letterSpacing: TextUnit = TextUnit.Unspecified,
    textDecoration: TextDecoration? = null,
    textAlign: TextAlign? = null,
    lineHeight: TextUnit = TextUnit.Unspecified,
    overflow: TextOverflow = TextOverflow.Clip,
    softWrap: Boolean = true,
    maxLines: Int = Int.MAX_VALUE,
    minLines: Int = 1,
    style: TextStyle = LocalTextStyle.current,
) {
    androidx.compose.material3.Text(
        text = tr(text), modifier = modifier, color = color, fontSize = fontSize, fontStyle = fontStyle,
        fontWeight = fontWeight, fontFamily = fontFamily, letterSpacing = letterSpacing, textDecoration = textDecoration,
        textAlign = textAlign, lineHeight = lineHeight, overflow = overflow, softWrap = softWrap, maxLines = maxLines,
        minLines = minLines, style = style,
    )
}

private val RULES: List<Pair<Regex, (List<String>) -> String>> = listOf(
    Regex("Near (.*)") to { g -> "पास में: ${g[0]}" },
    Regex("(.*) · (\\d+) km away") to { g -> "${g[0]} · ${g[1]} किमी दूर" },
    Regex("Indicative rate: (.*) \\(negotiate directly\\)") to { g -> "अनुमानित दाम: ${g[0]} (सीधे तय करें)" },
    Regex("Before you call (.*)") to { g -> "${g[0]} को कॉल करने से पहले" },
    Regex("Report (.+)") to { g -> "${g[0]} की शिकायत करें" },
    Regex("Last changed (.*)") to { g -> "आख़िरी बदलाव: ${g[0]}" },
    Regex("Terms (.*) · Notice (.*)") to { g -> "शर्तें ${g[0]} · सूचना ${g[1]}" },
    Regex("Nearest first \\(no ads\\)  ·  (.*)") to { g -> "सबसे पास वाले पहले दिख रहे हैं (कोई विज्ञापन नहीं)  ·  ${g[0]}" },
    Regex("Search up to (\\d+) km") to { g -> "${g[0]} किमी तक खोजें" },
    Regex("Nearest first  ·  (.*)") to { g -> "सबसे पास वाले पहले  ·  ${g[0]}" },
    Regex("Listed alphabetically  ·  (.*)") to { g -> "वर्णमाला क्रम में  ·  ${g[0]}" },
)

private val HI: Map<String, String> = mapOf(
    // Directory
    "Filters and settings" to "फ़िल्टर और सेटिंग्स",
    "Filter by work" to "काम के हिसाब से छाँटें",
    "All" to "सभी",
    "Settings" to "सेटिंग्स",
    "Search work, name or place" to "काम, नाम या जगह खोजें",
    "Search" to "खोजें",
    "your current location" to "आपकी मौजूदा जगह",
    "Location not set" to "जगह तय नहीं है",
    "Change place" to "जगह बदलें",
    "Set place" to "जगह चुनें",
    "No internet" to "इंटरनेट बंद है",
    "Your listing is approved" to "आपकी लिस्टिंग मंज़ूर हो गई",
    "Your listing is now live and shows in search." to "आपकी लिस्टिंग अब चालू है और सर्च में दिख रही है।",
    "Your listing was not approved" to "आपकी लिस्टिंग मंज़ूर नहीं हुई",
    "Please edit your details and send them again." to "कृपया अपनी जानकारी सुधारकर दोबारा भेजें।",
    "Your listing is paused by Kaamo" to "Kaamo ने आपकी लिस्टिंग रोकी है",
    "Your listing does not show in search. Contact us if this is a mistake." to "आपकी लिस्टिंग सर्च में नहीं दिख रही। गलती लगे तो हमसे संपर्क करें।",
    "OK" to "ठीक है",
    "App language" to "ऐप की भाषा",
    "Preferences" to "पसंद",
    "Help and legal" to "सहायता और कानूनी",
    "Service provider" to "सेवा देने वाले",
    "Customer" to "ग्राहक",
    "Live" to "चालू",
    "Under review" to "जाँच में",
    "Paused by you" to "आपने रोकी है",
    "Suspended by Kaamo" to "Kaamo ने रोकी है",
    "Not approved" to "मंज़ूर नहीं हुई",
    "Report a problem" to "समस्या बताएँ",
    "Delete account" to "अकाउंट हटाना",
    "Erases your profile, listing and history from Kaamo. This cannot be undone." to "आपकी प्रोफ़ाइल, लिस्टिंग और इतिहास Kaamo से मिट जाएगा। यह वापस नहीं हो सकता।",
    "Sign out?" to "साइन आउट करें?",
    "You will need a new OTP to sign in again." to "दोबारा साइन इन करने के लिए नया OTP चाहिए होगा।",
    "No one found nearby." to "आसपास कोई नहीं मिला।",
    "No exact match. Similar providers are below." to "ठीक वैसा कोई नहीं मिला। मिलते-जुलते नीचे हैं।",
    "Could not load results" to "रिज़ल्ट लोड नहीं हो सके",
    "Check your internet and try again. If it keeps happening, the server may be having a problem." to "इंटरनेट जाँचकर फिर कोशिश करें। बार-बार हो तो सर्वर में दिक्कत हो सकती है।",
    "Turn on mobile data or Wi-Fi, then try again." to "मोबाइल डेटा या वाई-फ़ाई चालू करके फिर कोशिश करें।",
    "Try again" to "फिर कोशिश करें",
    "No one found for this yet. We have noted your search. Try a simpler word like thresher or JCB." to "अभी इसके लिए कोई नहीं मिला। हमने आपकी खोज नोट कर ली है। थ्रेशर या JCB जैसा आसान शब्द आज़माएँ।",
    "No exact match for this yet. We have noted your search." to "ठीक यही काम अभी किसी के पास नहीं मिला। हमने आपकी खोज नोट कर ली है।",
    "Other similar providers" to "दूसरे मिलते-जुलते लोग",
    "Not the exact work, but similar" to "ठीक वही काम नहीं, पर मिलता-जुलता काम करते हैं",
    "Search everywhere" to "हर जगह खोजें",
    "Speak again" to "फिर से बोलें",
    "Voice search is not available on this phone." to "इस फ़ोन पर बोलकर खोज उपलब्ध नहीं है।",
    "No one found. Try a different search or filter." to "कोई नहीं मिला। दूसरा शब्द या फ़िल्टर आज़माएँ।",
    "Report received. We acknowledge every report within 24 hours." to "शिकायत मिल गई। हम हर शिकायत की 24 घंटे में पुष्टि करते हैं।",
    "You've reached the hourly call limit. Please try again later." to "एक घंटे की कॉल सीमा पूरी हो गई। थोड़ी देर बाद फिर कोशिश करें।",
    "This listing is no longer available." to "यह लिस्टिंग अब उपलब्ध नहीं है।",
    "Please sign in to call." to "कॉल करने के लिए साइन इन करें।",
    "Call number" to "कॉल नंबर",
    "Could not send report. Please try again." to "रिपोर्ट नहीं भेजी जा सकी। फिर से कोशिश करें।",
    "Could not load latest results." to "नए नतीजे लोड नहीं हो सके।",
    "Use OTP to sign in" to "लॉगिन के लिए OTP का उपयोग करें",
    "Couldn't connect. Check your internet and try again." to "जुड़ नहीं पाया। इंटरनेट जाँचकर फिर कोशिश करें।",
    "Couldn't get your location. Turn on location and allow permission." to "आपकी जगह नहीं मिली। लोकेशन चालू करें और अनुमति दें।",
    "Report" to "शिकायत",
    "Welcome back!" to "वापसी पर स्वागत है!",
    "Self-declared by provider" to "सेवा देने वाले ने खुद बताया",
    "Call" to "कॉल करें",
    "Connecting…" to "जोड़ रहे हैं…",
    "Cancel" to "रद्द करें",
    "What is wrong with this listing?" to "इस लिस्टिंग में क्या गलत है?",
    "Submit report" to "शिकायत भेजें",
    "Results are shown near this place. If the village name looks wrong, search for your village below." to "नतीजे इसी जगह के पास के दिखते हैं। गाँव का नाम गलत लगे तो नीचे अपना गाँव खोजें।",
    "Use my current location" to "मेरी मौजूदा जगह लें",
    "Type a village, town or area (हिंदी भी चलेगा)" to "गाँव, शहर या इलाके का नाम लिखें (हिंदी भी चलेगा)",
    "Search place" to "जगह खोजें",
    "Searching…" to "खोज रहे हैं…",
    "No internet. Turn on mobile data or Wi-Fi to search for villages." to "इंटरनेट बंद है। गाँव खोजने के लिए मोबाइल डेटा या वाई-फ़ाई चालू करें।",
    "No place found. Try another spelling." to "जगह नहीं मिली। दूसरी वर्तनी आज़माएँ।",
    "Reported" to "शिकायत हो गई",
    // Report reasons
    "Full name" to "पूरा नाम",
    "Email (optional)" to "ईमेल (वैकल्पिक)",
    "Enter a valid email or leave it empty." to "सही ईमेल लिखें या खाली छोड़ दें।",
    "Save" to "सेव करें",
    "Saving…" to "सेव हो रहा है…",
    "Details saved." to "जानकारी सेव हो गई।",
    "Stolen or illegal vehicle" to "चोरी का या अवैध वाहन",
    "Fake or fraudulent listing" to "नकली या धोखे वाली लिस्टिंग",
    "Unsafe or prohibited use" to "असुरक्षित या मना किया गया इस्तेमाल",
    "Something else" to "कुछ और",
    "Tell us what is wrong" to "बताइए क्या गलत है",
    "Your listing and phone visibility will be switched off now. Kaamo may keep limited records the law requires, such as consent history and complaint records." to "आपकी लिस्टिंग और फ़ोन नंबर दिखना अभी बंद हो जाएगा। कानून के अनुसार ज़रूरी कुछ रिकॉर्ड, जैसे सहमति का इतिहास और शिकायतों का रिकॉर्ड, Kaamo अपने पास रख सकता है।",
    "Stolen or illegal" to "चोरी या अवैध",
    "Fake listing" to "नकली लिस्टिंग",
    "Unsafe use" to "असुरक्षित इस्तेमाल",
    "Wrong information" to "गलत जानकारी",
    "Other" to "अन्य",
    // Settings
    "Your details" to "आपकी जानकारी",
    "Edit my details" to "मेरी जानकारी बदलें",
    "Privacy" to "निजता",
    "Show my mobile number" to "मेरा मोबाइल नंबर दिखाएँ",
    "Customers can call you from the directory." to "ग्राहक डायरेक्टरी से आपको कॉल कर सकते हैं।",
    "Your number is hidden and your listing is not shown." to "आपका नंबर छिपा है और आपकी लिस्टिंग नहीं दिख रही।",
    "Remove my listing" to "मेरी लिस्टिंग हटाएँ",
    "Dark mode" to "डार्क मोड",
    "Language (Hindi / English)" to "भाषा (हिन्दी / English)",
    "Read legal notices in your language" to "कानूनी सूचनाएँ अपनी भाषा में पढ़ें",
    "Terms of Service" to "सेवा की शर्तें",
    "Privacy Notice" to "निजता सूचना",
    "Hide: what Kaamo is" to "छिपाएँ: Kaamo क्या है",
    "What Kaamo is, and is not" to "Kaamo क्या है और क्या नहीं",
    "Grievance Officer" to "शिकायत अधिकारी",
    "Report a listing or raise a complaint" to "लिस्टिंग की शिकायत करें या कोई समस्या बताएँ",
    "Complaint / report a listing" to "शिकायत / लिस्टिंग की रिपोर्ट",
    "Sign out" to "साइन आउट",
    "Delete my account" to "मेरा अकाउंट हटाएँ",
    "Erases your profile, listing and history from Kaamo." to "Kaamo से आपकी प्रोफ़ाइल, लिस्टिंग और इतिहास मिटा देता है।",
    "Delete your account?" to "अकाउंट हटाना है?",
    "Your profile, listing and history will be erased permanently. This cannot be undone." to "आपकी प्रोफ़ाइल, लिस्टिंग और इतिहास हमेशा के लिए मिट जाएँगे। इसे वापस नहीं किया जा सकता।",
    "Delete" to "हटाएँ",
    "Remove your listing?" to "लिस्टिंग हटानी है?",
    "Remove" to "हटाएँ",
    "Back" to "वापस",
    "Directory" to "डायरेक्टरी",
    "Kaamo" to "Kaamo",
    "Account" to "मेरा अकाउंट",
    "Kaamo user" to "Kaamo उपयोगकर्ता",
    "You are not signed in" to "आप साइन इन नहीं हैं",
    "Sign in to call providers and manage your details." to "कॉल करने और अपनी जानकारी सँभालने के लिए साइन इन करें।",
    "Sign in" to "साइन इन करें",
    "Appearance" to "दिखावट / थीम",
    "Legal" to "कानूनी जानकारी",
    // Messages
    "Couldn't update. Check your internet." to "बदल नहीं पाया। इंटरनेट जाँचें।",
    "Couldn't save. Check your internet and try again." to "सेव नहीं हुआ। इंटरनेट जाँचकर फिर कोशिश करें।",
    "Your listing has been removed." to "आपकी लिस्टिंग हटा दी गई।",
    "Couldn't remove the listing. Check your internet." to "लिस्टिंग नहीं हटी। इंटरनेट जाँचें।",
    "Your account has been deleted." to "आपका अकाउंट हटा दिया गया।",
    "Couldn't delete the account. Check your internet." to "अकाउंट नहीं हटा। इंटरनेट जाँचें।",
    // Policy update
    "Our terms have changed" to "हमारी शर्तें बदली हैं",
    "Yearly reminder: please review our Terms of Use and Privacy Notice." to "सालाना याद दिलाना: कृपया हमारी उपयोग की शर्तें और निजता सूचना देखें।",
    "We updated our Terms of Use, Privacy Notice or Rules. Please review the changes." to "हमने उपयोग की शर्तें, निजता सूचना या नियम बदले हैं। कृपया बदलाव देखें।",
    "Accept and continue" to "मंज़ूर करें और आगे बढ़ें",
    "What changed" to "क्या बदला",
    "I have read and agree to the updated Terms of Use and Privacy Notice." to "मैंने नई उपयोग की शर्तें और निजता सूचना पढ़ ली हैं और मैं सहमत हूँ।",
    "Terms of Use" to "उपयोग की शर्तें",
    // Work categories
    "Plumber" to "प्लंबर", "Plumbers" to "प्लंबर",
    "Electrician" to "इलेक्ट्रीशियन", "Electricians" to "इलेक्ट्रीशियन",
    "Construction workers" to "निर्माण मज़दूर", "Workers" to "मज़दूर",
    "Borewell" to "बोरवेल",
    "JCB / Earthmover" to "JCB / अर्थमूवर", "JCB" to "JCB",
    "Tractor" to "ट्रैक्टर", "Tractors" to "ट्रैक्टर",
    "Transport / Trailer" to "ट्रांसपोर्ट / ट्रेलर", "Transport" to "ट्रांसपोर्ट",
    "plumber" to "प्लंबर", "electrician" to "इलेक्ट्रीशियन", "borewell" to "बोरवेल", "mason" to "मिस्त्री", "tractor" to "ट्रैक्टर",
    "Pipe fitting" to "पाइप फ़िटिंग", "Leak repair" to "रिसाव की मरम्मत", "Bathroom fitting" to "बाथरूम फ़िटिंग", "Water tank" to "पानी की टंकी",
    "House wiring" to "घर की वायरिंग", "Fan / light repair" to "पंखा / लाइट की मरम्मत", "Inverter / UPS" to "इन्वर्टर / UPS",
    "Mason (mistri)" to "मिस्त्री", "Labour" to "मज़दूर", "Painter" to "पेंटर", "Carpenter" to "बढ़ई", "Tiles" to "टाइल्स",
    "Borewell drilling" to "बोरवेल की खुदाई", "Motor / pump repair" to "मोटर / पंप की मरम्मत", "Flushing" to "फ़्लशिंग",
    "Excavation" to "खुदाई", "Loading" to "लोडिंग", "Demolition" to "तुड़ाई", "Leveling" to "समतल करना",
    "Trolley" to "ट्रॉली", "Cultivator" to "कल्टीवेटर", "Water Tanker" to "पानी का टैंकर", "Thresher" to "थ्रेशर",
    // Legal copy
    "Kaamo is a directory only. We don't own, verify, insure or supervise any service provider, machine, operator or work." to "Kaamo सिर्फ़ एक डायरेक्टरी है। हम किसी सेवा देने वाले, मशीन, ऑपरेटर या काम के मालिक नहीं हैं और न उनकी जाँच, बीमा या निगरानी करते हैं।",
    "We acknowledge every complaint within 24 hours and aim to resolve it within 15 days." to "हम हर शिकायत की 24 घंटे में पुष्टि करते हैं और 15 दिन में निपटाने की कोशिश करते हैं।",
    "Kaamo is a neutral online directory that solely enables users to discover contact information of other users who list local services, workers and machinery. Kaamo does not own, operate, maintain, insure or control any machinery; does not employ, train or supervise any operator or driver; does not verify the fitness, roadworthiness, insurance, licensing or suitability of any machine or operator; does not select, recommend, rank or match users; does not take part in any hire or service contract; and does not handle any payment. All commercial terms, safety checks and payments are solely between the users." to
        "Kaamo एक निष्पक्ष ऑनलाइन डायरेक्टरी है, जिसमें लोग स्थानीय सेवाएँ, मज़दूर और मशीनें लिस्ट करते हैं और दूसरे लोग उनका संपर्क पा सकते हैं। Kaamo किसी मशीन का मालिक नहीं है और न उसे चलाता, सँभालता, उसका बीमा करता या नियंत्रित करता है; किसी ऑपरेटर या ड्राइवर को नौकरी पर नहीं रखता, प्रशिक्षण या निगरानी नहीं करता; किसी मशीन या ऑपरेटर की फ़िटनेस, सड़क योग्यता, बीमा, लाइसेंस या उपयुक्तता की जाँच नहीं करता; किसी को चुनता, सुझाता, रैंक या मिलान नहीं करता; किराये या सेवा के किसी अनुबंध में शामिल नहीं होता; और कोई भुगतान नहीं सँभालता। सारी व्यावसायिक शर्तें, सुरक्षा जाँच और भुगतान सिर्फ़ यूज़र्स के बीच हैं।",
    // Hindi/English heading words and misc
    "Find a " to "खोजें: ",
)
