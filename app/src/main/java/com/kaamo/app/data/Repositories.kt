package com.kaamo.app.data

import com.kaamo.app.data.supabase.SupabaseApi
import com.kaamo.app.location.DeviceLocation
import com.kaamo.app.location.distanceKm
import com.kaamo.app.model.ConsentEvent
import com.kaamo.app.model.CustomerRegistration
import com.kaamo.app.model.UserRole
import com.kaamo.app.model.Partner
import com.kaamo.app.model.SearchOutcome
import com.kaamo.app.model.ServiceCategory
import com.kaamo.app.model.PartnerRegistration
import com.kaamo.app.model.SampleCoordinates
import com.kaamo.app.model.SamplePartners
import kotlinx.coroutines.delay

/**
 * Data contracts. Two implementations exist:
 *  - Demo (Fake*): no network, used when SUPABASE_URL / SUPABASE_ANON_KEY are blank.
 *  - Supabase (data/supabase): calls the Postgres functions defined in supabase/schema.sql.
 * The Android client only ever holds the anon key. Never ship the service_role key.
 */
interface AuthRepository {
    suspend fun sendOtp(mobile: String): Boolean
    suspend fun verifyOtp(mobile: String, code: String): Boolean
}

interface PartnerRepository {
    /** [location] is the live GPS fix (null = unknown). It is used for distance only and never stored. */
    /** Returns null when the list could not be loaded (no internet or a server problem), so the screen can say so. */
    suspend fun listPartners(location: DeviceLocation? = null): List<Partner>?

    /** Server-side search (Hindi/Hinglish words, synonyms, typos). Returns null when it could not be reached. */
    suspend fun search(query: String, location: DeviceLocation? = null, category: ServiceCategory? = null, radiusKm: Int? = null): SearchOutcome?

    /** Voice: index of the first of the (up to 5) spoken guesses that matches listings, or null. Writes nothing. */
    suspend fun voicePick(candidates: List<String>): Int?
}

sealed interface RevealResult {
    data class Success(val phoneNumber: String) : RevealResult
    data object RateLimited : RevealResult
    data object ListingUnavailable : RevealResult
    data object SignInRequired : RevealResult
    data object NetworkError : RevealResult
}

interface ContactRepository {
    suspend fun reveal(partnerId: String): RevealResult
}

/** Result of the server-side check: has the user accepted the current Terms/Privacy version within the last year? */
data class PolicyStatus(
    val currentVersion: String,
    val summaryEn: String,
    val summaryHi: String,
    val acceptedVersion: String?,
    val needsAccept: Boolean,
    val reason: String?,
)

interface PolicyRepository {
    /** Null when the check is unavailable (demo mode or no network); the app then continues without the gate. */
    suspend fun status(): PolicyStatus?
}

interface ConsentRepository {
    suspend fun record(event: ConsentEvent)
}

enum class ReportReason(val code: String, val label: String) {
    Illegal("stolen_or_illegal", "Stolen or illegal vehicle"),
    Fake("fake", "Fake or fraudulent listing"),
    Unsafe("unsafe_use", "Unsafe or prohibited use"),
    WrongInfo("wrong_info", "Wrong information"),
    Other("other", "Something else"),
}

/** Announcement set in the admin console (shown at the top of the directory). */
data class AppNotice(val en: String, val hi: String, val warn: Boolean)

interface AccountRepository {
    /** The current announcement, or null when there is none (or it could not be loaded). */
    suspend fun appNotice(): AppNotice? = null
    suspend fun saveCustomer(registration: CustomerRegistration): Boolean
    suspend fun savePartner(registration: PartnerRegistration): Boolean
    suspend fun setPhoneVisible(visible: Boolean): Boolean
    suspend fun removeListing(): Boolean
    /** The role this login is already registered as, or null when it has no account yet. */
    suspend fun existingRole(): UserRole? = null
    /** True for a provider who signed up but never finished the listing form (no listing row at all). */
    suspend fun providerFormPending(): Boolean = false
    /** Status of this provider's listing (pending / active / paused / suspended / rejected / removed), null if none or unknown. */
    suspend fun listingStatus(): String? = null
    /** Permanently erases the signed-in account. */
    suspend fun deleteAccount(): Boolean
    /** Name and mobile of the signed-in account, for the Settings card (null if not available). */
    suspend fun profile(): Pair<String?, String?>? = null
    /** The e-mail saved on this account, or null. */
    suspend fun email(): String? = null
    /** Saves name and/or e-mail (a blank value keeps the old one). */
    suspend fun updateProfile(name: String?, email: String?): Boolean = false
    suspend fun report(partnerId: String, reason: ReportReason, details: String?): Boolean
}

/** Everything the UI needs, created once in [Backend.create]. */
class Services(
    val auth: AuthRepository,
    val partners: PartnerRepository,
    val contacts: ContactRepository,
    val consent: ConsentRepository,
    val policy: PolicyRepository,
    val account: AccountRepository,
    val isDemo: Boolean,
    /** Live backend client (null in demo mode); the embedded web form shares its sign-in. */
    val api: SupabaseApi? = null,
)

// ---- Demo implementations (no network) ----

class FakeAuthRepository : AuthRepository {
    override suspend fun sendOtp(mobile: String): Boolean { delay(300); return true }
    override suspend fun verifyOtp(mobile: String, code: String): Boolean { delay(300); return true } // any 6 digits
}

class FakePartnerRepository : PartnerRepository {
    override suspend fun voicePick(candidates: List<String>): Int? {
        val all = listPartners(null)
        val i = candidates.indexOfFirst { c -> c.isNotBlank() && all.any { it.matches(c) } }
        return if (i >= 0) i + 1 else null
    }

    override suspend fun search(query: String, location: DeviceLocation?, category: ServiceCategory?, radiusKm: Int?): SearchOutcome {
        val all = listPartners(location).filter { (category == null || it.machine == category) && (radiusKm == null || it.distanceKm == null || it.distanceKm <= radiusKm) }
        val hit = all.filter { it.matches(query) }
        val words = query.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        val related = if (hit.isEmpty()) all.filter { p -> words.any { p.matches(it) } } else emptyList()
        val rows = (hit.map { it.copy(isExact = true) } + related.map { it.copy(isExact = false) })
            .sortedWith(compareBy<Partner>({ !it.isExact }, { it.distanceKm ?: Int.MAX_VALUE }, { it.name }))
        return SearchOutcome(rows, hit.size, related.size)
    }

    override suspend fun listPartners(location: DeviceLocation?): List<Partner> =
        SamplePartners.map { partner ->
            val coords = SampleCoordinates[partner.id]
            partner.copy(
                distanceKm = if (location != null && coords != null) {
                    distanceKm(location.latitude, location.longitude, coords.first, coords.second)
                } else {
                    null
                },
            )
        }
}

class FakeContactRepository : ContactRepository {
    // Deliberately invalid numbers so a demo call can never ring a real person.
    private val demoNumbers = SamplePartners.associate { it.id to "00000000" + it.id.padStart(2, '0') }
    private val revealTimes = ArrayDeque<Long>()

    override suspend fun reveal(partnerId: String): RevealResult {
        delay(400)
        val now = System.currentTimeMillis()
        while (revealTimes.isNotEmpty() && now - revealTimes.first() > 3_600_000L) revealTimes.removeFirst()
        if (revealTimes.size >= 10) return RevealResult.RateLimited // mirrors the 10 reveals / hour rule
        val number = demoNumbers[partnerId] ?: return RevealResult.ListingUnavailable
        revealTimes.addLast(now)
        return RevealResult.Success(number)
    }
}

class FakePolicyRepository : PolicyRepository {
    override suspend fun status(): PolicyStatus? = null
}

class FakeConsentRepository : ConsentRepository {
    val events = mutableListOf<ConsentEvent>()
    override suspend fun record(event: ConsentEvent) {
        events += event
    }
}

class FakeAccountRepository : AccountRepository {
    override suspend fun saveCustomer(registration: CustomerRegistration) = true
    override suspend fun savePartner(registration: PartnerRegistration) = true
    override suspend fun setPhoneVisible(visible: Boolean) = true
    override suspend fun removeListing() = true
    override suspend fun deleteAccount() = true
    override suspend fun report(partnerId: String, reason: ReportReason, details: String?) = true
}
