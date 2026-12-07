package com.kaamo.app.ui.navigation

import com.kaamo.app.ui.theme.ThemeState
import com.kaamo.app.location.hasLocationPermission
import com.kaamo.app.AppPrefs
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.rememberLauncherForActivityResult
import android.Manifest
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.kaamo.app.AppConfig
import com.kaamo.app.data.Backend
import com.kaamo.app.location.DeviceLocation
import com.kaamo.app.location.placeLabel
import com.kaamo.app.legal.LegalConfig
import com.kaamo.app.model.ConsentAction
import com.kaamo.app.model.NoticeLanguage
import com.kaamo.app.model.ConsentEvent
import com.kaamo.app.model.ConsentType
import com.kaamo.app.model.Partner
import com.kaamo.app.model.UserRole
import com.kaamo.app.ui.OnboardingViewModel
import com.kaamo.app.ui.screens.AccountScreen
import com.kaamo.app.ui.screens.AuthScreen
import com.kaamo.app.ui.screens.CustomerDetailsScreen
import com.kaamo.app.ui.screens.DirectoryScreen
import com.kaamo.app.ui.screens.PartnerConsentScreen
import com.kaamo.app.ui.screens.PolicyUpdateScreen
import com.kaamo.app.data.PolicyStatus
import com.kaamo.app.ui.screens.PartnerDeclarationScreen
import com.kaamo.app.ui.screens.PartnerDetailsScreen
import com.kaamo.app.ui.screens.PartnerWebFormScreen
import com.kaamo.app.ui.screens.RoleSelectionScreen
import com.kaamo.app.ui.screens.SplashScreen
import kotlinx.coroutines.launch
import java.time.Instant

private object Routes {
    const val SPLASH = "splash"
    const val ROLE = "role"
    const val AUTH = "auth"
    const val POLICY = "policy"
    const val CUSTOMER = "customer-details"
    const val PARTNER_DETAILS = "partner-details"
    const val PARTNER_WEB = "partner-web"
    const val ONBOARD = "onboard"
    const val PARTNER_DECLARATION = "partner-declaration"
    const val PARTNER_CONSENT = "partner-consent"
    const val DIRECTORY = "directory"
    const val ACCOUNT = "account"
}

@Composable
fun KaamoNavHost(inviteCode: String? = null) {
    var editListing by remember { mutableStateOf(false) }
    val nav = rememberNavController()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val vm: OnboardingViewModel = viewModel()
    LaunchedEffect(com.kaamo.app.ui.i18n.Lang.hindi) {
        vm.language = if (com.kaamo.app.ui.i18n.Lang.hindi) NoticeLanguage.Hindi else NoticeLanguage.English
    }

    // Ask for location once, right after install (first launch), so the directory can show people near them.
    val askLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { }
    LaunchedEffect(Unit) {
        if (!AppPrefs.askedLocation(context) && !hasLocationPermission(context)) {
            AppPrefs.setAskedLocation(context)
            askLocation.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
        }
    }

    // Demo data unless Supabase keys are set in local.properties (see README).
    val services = remember { Backend.create(context) }
    // An invite link (kaamo-web.vercel.app/?invite=CODE) opens the app straight on sign-in as a service provider.
    LaunchedEffect(inviteCode) {
        if (inviteCode != null) {
            vm.role = UserRole.Partner
            services.api?.role = UserRole.Partner.name
            val route = nav.currentDestination?.route
            val target = if (services.api != null) Routes.ONBOARD else Routes.AUTH
            if (route != null && route != Routes.SPLASH && route != target) nav.navigate(target) { launchSingleTop = true }
        }
    }
    var policyStatus by remember { mutableStateOf<PolicyStatus?>(null) }
    var policyNext by remember { mutableStateOf(Routes.CUSTOMER) }

    var partners by remember { mutableStateOf(emptyList<Partner>()) }
    var listFailed by remember { mutableStateOf(false) }
    var reloadKey by remember { mutableStateOf(0) }
    var userLocation by remember { mutableStateOf<DeviceLocation?>(null) }
    var locationLabel by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(userLocation) {
        locationLabel = null
        userLocation?.let { locationLabel = placeLabel(it) }
    }
    LaunchedEffect(reloadKey, userLocation) {
        val rows = services.partners.listPartners(userLocation)
        listFailed = rows == null
        if (rows != null) partners = rows
    }

    // Tell a provider once when the admin approved, rejected or suspended the listing (in-app message, no push).
    var statusNotice by remember { mutableStateOf<String?>(null) }
    val signedNow = services.api?.signedIn
    LaunchedEffect(signedNow, reloadKey) {
        if (signedNow != true || services.api?.role != UserRole.Partner.name) return@LaunchedEffect
        val now = services.account.listingStatus() ?: return@LaunchedEffect
        val before = AppPrefs.lastStatus(context)
        if (before != null && before != now && now in setOf("active", "rejected", "suspended")) statusNotice = now
        if (now != "removed") AppPrefs.setLastStatus(context, now)
    }

    fun record(type: ConsentType, action: ConsentAction, version: String) {
        scope.launch { services.consent.record(ConsentEvent(type, action, version, vm.language.code)) }
    }

    fun toast(message: String) = Toast.makeText(context, com.kaamo.app.ui.i18n.tr(message), Toast.LENGTH_SHORT).show()

    fun openUrl(url: String) = context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))

    fun requestLanguage() = context.startActivity(
        Intent(
            Intent.ACTION_SENDTO,
            Uri.parse("mailto:${LegalConfig.GRIEVANCE_EMAIL}?subject=${Uri.encode("Notice language request")}"),
        ),
    )

    fun signOutToStart() {
        services.api?.clearSession()
        AppPrefs.setLastStatus(context, null)
        com.kaamo.app.ui.i18n.Lang.reset(context)
        android.webkit.WebStorage.getInstance().deleteAllData()   // forget the page's saved language so it starts at language selection
        nav.navigate(if (services.api != null) Routes.ONBOARD else Routes.ROLE) { popUpTo(nav.graph.id) { inclusive = true } }
    }

    fun goToDirectory() {
        reloadKey++
        nav.navigate(Routes.DIRECTORY) {
            popUpTo(nav.graph.id) { inclusive = true }
            launchSingleTop = true
        }
    }

    fun setPhonePublic(value: Boolean) {
        vm.phonePublic = value
        vm.lastConsentChange = Instant.now()
        record(
            ConsentType.PublicDirectoryPhone,
            if (value) ConsentAction.Granted else ConsentAction.Withdrawn,
            LegalConfig.NOTICE_VERSION,
        )
        scope.launch {
            if (!services.account.setPhoneVisible(value)) toast("Couldn't update. Check your internet.")
        }
    }

    statusNotice?.let { st ->
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { statusNotice = null },
            containerColor = com.kaamo.app.ui.theme.KaamoColors.Surface,
            title = { com.kaamo.app.ui.i18n.Text(when (st) { "active" -> "Your listing is approved"; "rejected" -> "Your listing was not approved"; else -> "Your listing is paused by Kaamo" }) },
            text = { com.kaamo.app.ui.i18n.Text(when (st) {
                "active" -> "Your listing is now live and shows in search."
                "rejected" -> "Please edit your details and send them again."
                else -> "Your listing does not show in search. Contact us if this is a mistake."
            }) },
            confirmButton = { androidx.compose.material3.TextButton(onClick = { statusNotice = null }) { com.kaamo.app.ui.i18n.Text("OK") } },
        )
    }

    NavHost(
        navController = nav,
        startDestination = Routes.SPLASH,
        enterTransition = { fadeIn(tween(400)) },
        exitTransition = { fadeOut(tween(300)) },
        popEnterTransition = { fadeIn(tween(400)) },
        popExitTransition = { fadeOut(tween(300)) },
    ) {
        composable(Routes.SPLASH) {
            SplashScreen(
                onFinished = {
                    val api = services.api
                    val savedRole = api?.role?.let { r -> UserRole.values().firstOrNull { it.name == r } }
                    if (inviteCode == null && api != null && api.signedIn && savedRole != null) {
                        // Returning user with a saved session: skip role selection and sign-in.
                        vm.role = savedRole
                        scope.launch {
                            val status = services.policy.status()
                            if (status != null && status.needsAccept && status.acceptedVersion != null) {
                                policyStatus = status
                                policyNext = Routes.DIRECTORY
                                nav.navigate(Routes.POLICY) { popUpTo(Routes.SPLASH) { inclusive = true } }
                            } else {
                                goToDirectory()
                            }
                        }
                    } else {
                        // Live backend: sign-in and sign-up run in the shared Hindi/English page (language, mobile, name, place, role).
                        val first = if (api != null) Routes.ONBOARD else if (inviteCode != null) Routes.AUTH else Routes.ROLE
                        nav.navigate(first) { popUpTo(Routes.SPLASH) { inclusive = true } }
                    }
                },
            )
        }

        composable(Routes.ONBOARD) {
            val api = services.api
            if (api == null) {
                LaunchedEffect(Unit) { nav.navigate(Routes.ROLE) { popUpTo(Routes.ONBOARD) { inclusive = true } } }
            } else {
                val url = remember(inviteCode) {
                    val base = "${AppConfig.WEB_URL}/app.html?embed=1&flow=onboard" + (if (com.kaamo.app.ui.i18n.Lang.chosen) "&lang=${com.kaamo.app.ui.i18n.Lang.code}&langSet=1" else "") + (if (ThemeState.dark) "&dark=1" else "")
                    if (inviteCode != null) "$base&invite=${Uri.encode(inviteCode)}" else base
                }
                PartnerWebFormScreen(
                    url = url,
                    api = api,
                    onClose = { (context as? android.app.Activity)?.finish() },
                    onDone = { phonePublic ->
                        vm.phonePublic = phonePublic
                        if (phonePublic) vm.lastConsentChange = Instant.now()
                        vm.role = UserRole.values().firstOrNull { it.name == api.role } ?: UserRole.Customer
                        goToDirectory()
                    },
                    onOpenExternal = ::openUrl,
                )
            }
        }

        composable(Routes.ROLE) {
            RoleSelectionScreen(
                language = vm.language,
                onLanguageChange = { vm.language = it; com.kaamo.app.ui.i18n.Lang.set(context, it == NoticeLanguage.Hindi) },
                onRequestLanguage = ::requestLanguage,
                onContinue = { role ->
                    vm.role = role
                    services.api?.role = role.name
                    nav.navigate(Routes.AUTH)
                },
            )
        }

        composable(Routes.AUTH) {
            AuthScreen(
                role = vm.role,
                onBack = { nav.popBackStack() },
                onSendOtp = { mobile ->
                    scope.launch {
                        if (!services.auth.sendOtp(mobile)) toast("Couldn't send the code. Check the details and internet.")
                    }
                },
                onVerify = { mobile, otp, done ->
                    scope.launch {
                        val ok = services.auth.verifyOtp(mobile, otp)
                        done(ok)
                        if (ok) {
                            if ('@' in mobile) { vm.email = mobile; vm.mobile = "" } else { vm.email = ""; vm.mobile = mobile }
                            // Already registered: straight to the directory, no registration form again.
                            val existing = if (inviteCode == null) services.account.existingRole() else null
                            if (existing != null && (existing == UserRole.Partner || existing == vm.role)) {
                                vm.role = existing
                                services.api?.role = existing.name
                            }
                            if (existing != null && existing == vm.role) toast("Welcome back!")
                            // A provider who never finished the listing form carries on with it instead of landing in the directory.
                            val resumeForm = existing == UserRole.Partner && vm.role == UserRole.Partner && !services.isDemo && services.account.providerFormPending()
                            val registered = existing != null && existing == vm.role && !resumeForm
                            val next = when {
                                registered -> Routes.DIRECTORY
                                // Live backend: the registration form is the hosted web form, managed from the admin panel.
                                vm.role == UserRole.Partner && !services.isDemo -> Routes.PARTNER_WEB
                                vm.role == UserRole.Partner -> Routes.PARTNER_DETAILS
                                else -> Routes.CUSTOMER
                            }
                            val status = services.policy.status()
                            when {
                                // No server check available (demo): behave as before.
                                status == null -> {
                                    record(ConsentType.TermsAndPrivacy, ConsentAction.Granted, LegalConfig.TERMS_VERSION)
                                    if (registered) goToDirectory() else nav.navigate(next)
                                }
                                // Returning user: terms changed or a year passed, so ask again.
                                status.needsAccept && status.acceptedVersion != null -> {
                                    policyStatus = status
                                    policyNext = next
                                    nav.navigate(Routes.POLICY)
                                }
                                // New user: they just ticked the box on the sign-in screen.
                                status.needsAccept -> {
                                    record(ConsentType.TermsAndPrivacy, ConsentAction.Granted, status.currentVersion)
                                    if (registered) goToDirectory() else nav.navigate(next)
                                }
                                else -> if (registered) goToDirectory() else nav.navigate(next)
                            }
                        }
                    }
                },
                onOpenTerms = { openUrl(LegalConfig.TERMS_URL) },
                onOpenPrivacy = { openUrl(LegalConfig.PRIVACY_URL) },
            )
        }

        composable(Routes.POLICY) {
            val status = policyStatus
            if (status == null) {
                LaunchedEffect(Unit) { nav.popBackStack() }
            } else {
                PolicyUpdateScreen(
                    status = status,
                    language = vm.language,
                    onBack = { nav.popBackStack() },
                    onAccept = {
                        record(ConsentType.TermsAndPrivacy, ConsentAction.Granted, status.currentVersion)
                        nav.navigate(policyNext) { popUpTo(Routes.POLICY) { inclusive = true } }
                    },
                    onOpenTerms = { openUrl(LegalConfig.TERMS_URL) },
                    onOpenPrivacy = { openUrl(LegalConfig.PRIVACY_URL) },
                )
            }
        }

        composable(Routes.CUSTOMER) {
            CustomerDetailsScreen(
                vm = vm,
                onBack = { nav.popBackStack() },
                onSubmit = {
                    scope.launch {
                        if (services.account.saveCustomer(vm.toCustomerRegistration())) goToDirectory()
                        else toast("Couldn't save. Check your internet and try again.")
                    }
                },
            )
        }

        composable(Routes.PARTNER_WEB) {
            val api = services.api
            if (api == null) {
                LaunchedEffect(Unit) { nav.navigate(Routes.PARTNER_DETAILS) { popUpTo(Routes.PARTNER_WEB) { inclusive = true } } }
            } else {
                val lang = com.kaamo.app.ui.i18n.Lang.code
                val url = remember(lang, inviteCode, editListing) {
                    val base = "${AppConfig.WEB_URL}/app.html?embed=1&lang=$lang" + if (editListing) "&edit=1" else ""
                    if (inviteCode != null) "$base&invite=${Uri.encode(inviteCode)}" else base
                }
                PartnerWebFormScreen(
                    url = url,
                    api = api,
                    onClose = { nav.popBackStack(); editListing = false },
                    onDone = { phonePublic ->
                        vm.phonePublic = phonePublic
                        if (phonePublic) vm.lastConsentChange = Instant.now()
                        goToDirectory()
                        editListing = false
                    },
                    onOpenExternal = ::openUrl,
                )
            }
        }

        composable(Routes.PARTNER_DETAILS) {
            PartnerDetailsScreen(
                vm = vm,
                onBack = { nav.popBackStack() },
                onContinue = { nav.navigate(Routes.PARTNER_DECLARATION) },
            )
        }

        composable(Routes.PARTNER_DECLARATION) {
            PartnerDeclarationScreen(
                vm = vm,
                onBack = { nav.popBackStack() },
                onRequestLanguage = ::requestLanguage,
                onContinue = {
                    record(ConsentType.PartnerDeclaration, ConsentAction.Granted, LegalConfig.DECLARATION_VERSION)
                    nav.navigate(Routes.PARTNER_CONSENT)
                },
            )
        }

        composable(Routes.PARTNER_CONSENT) {
            PartnerConsentScreen(
                vm = vm,
                onBack = { nav.popBackStack() },
                onRequestLanguage = ::requestLanguage,
                onFinish = {
                    scope.launch {
                        // The listing stays hidden server-side unless phone_public is true.
                        if (!services.account.savePartner(vm.toPartnerRegistration())) {
                            toast("Couldn't save. Check your internet and try again.")
                            return@launch
                        }
                        if (vm.phonePublic) {
                            vm.lastConsentChange = Instant.now()
                            record(ConsentType.PublicDirectoryPhone, ConsentAction.Granted, LegalConfig.NOTICE_VERSION)
                        }
                        goToDirectory()
                    }
                },
            )
        }

        composable(Routes.DIRECTORY) {
            var notice by remember { mutableStateOf<com.kaamo.app.data.AppNotice?>(null) }
            LaunchedEffect(reloadKey) { notice = services.account.appNotice() }
            DirectoryScreen(
                notice = notice,
                partners = partners,
                search = { q, c, r -> services.partners.search(q, userLocation, c, r) },
                voicePick = { guesses -> services.partners.voicePick(guesses) },
                loadFailed = listFailed,
                onRetry = { reloadKey++ },
                hasLocation = userLocation != null,
                locationLabel = locationLabel,
                onLocation = { userLocation = it },
                contacts = services.contacts,
                onOpenAccount = { nav.navigateSingleTop(Routes.ACCOUNT) },
                onReport = { partnerId, reason, details -> services.account.report(partnerId, reason, details) },
            )
        }

        composable(Routes.ACCOUNT) {
            var profile by remember { mutableStateOf<Pair<String?, String?>?>(null) }
            var listingStatus by remember { mutableStateOf<String?>(null) }
            var email by remember { mutableStateOf<String?>(null) }
            val signedInNow = services.api?.signedIn
            LaunchedEffect(signedInNow) { if (signedInNow == true) { profile = services.account.profile(); listingStatus = services.account.listingStatus(); email = services.account.email() } }
            AccountScreen(
                listingStatus = listingStatus,
                signedIn = signedInNow,
                userName = profile?.first,
                userMobile = profile?.second,
                userEmail = email,
                onSaveProfile = if (services.api != null) ({ name, mail, done ->
                    scope.launch {
                        val ok = services.account.updateProfile(name, mail)
                        if (ok) {
                            profile = services.account.profile()
                            email = services.account.email()
                            toast("Details saved.")
                        } else toast("Couldn't save. Check your internet and try again.")
                        done(ok)
                    }
                }) else null,
                role = vm.role,
                language = vm.language,
                onLanguageChange = { vm.language = it; com.kaamo.app.ui.i18n.Lang.set(context, it == NoticeLanguage.Hindi) },
                onRequestLanguage = ::requestLanguage,
                phonePublic = vm.phonePublic,
                lastConsentChange = vm.lastConsentChange,
                onPhonePublicChange = ::setPhonePublic,
                onRemoveListing = {
                    setPhonePublic(false)
                    scope.launch {
                        if (services.account.removeListing()) toast("Your listing has been removed.")
                        else toast("Couldn't remove the listing. Check your internet.")
                    }
                },
                onOpenDirectory = { nav.popBackStack() },
                darkMode = ThemeState.dark,
                onDarkModeChange = { ThemeState.dark = it; AppPrefs.setDark(context, it) },
                onSignOut = if (services.api != null) ({ signOutToStart() }) else null,
                onDeleteAccount = if (services.api != null) ({
                    scope.launch {
                        if (services.account.deleteAccount()) { toast("Your account has been deleted."); signOutToStart() }
                        else toast("Couldn't delete the account. Check your internet.")
                    }
                }) else null,
                onEditListing = if (services.api != null) ({ editListing = true; nav.navigate(Routes.PARTNER_WEB) }) else null,
            )
        }
    }
}

private fun NavController.navigateSingleTop(route: String) =
    navigate(route) { launchSingleTop = true }
