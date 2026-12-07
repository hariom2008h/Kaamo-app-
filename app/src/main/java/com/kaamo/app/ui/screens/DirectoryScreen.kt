package com.kaamo.app.ui.screens

import android.content.Intent
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.text.style.TextOverflow
import com.kaamo.app.location.PlaceHit
import com.kaamo.app.location.hasLocationPermission
import com.kaamo.app.location.localPlaces
import com.kaamo.app.location.searchPlaces
import kotlinx.coroutines.delay
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import com.kaamo.app.ui.i18n.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import com.kaamo.app.AppConfig
import com.kaamo.app.data.ContactRepository
import com.kaamo.app.data.ReportReason
import com.kaamo.app.location.DeviceLocation
import com.kaamo.app.location.rememberLocationRequester
import com.kaamo.app.data.RevealResult
import com.kaamo.app.legal.LegalCopy
import com.kaamo.app.model.ServiceCategory
import com.kaamo.app.model.Partner
import com.kaamo.app.model.SearchOutcome
import android.app.Activity
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import com.kaamo.app.ui.i18n.Lang
import com.kaamo.app.ui.components.CheckOption
import com.kaamo.app.ui.components.FilterPill
import com.kaamo.app.ui.components.GradientButton
import com.kaamo.app.ui.components.KaamoBottomBar
import com.kaamo.app.ui.components.KaamoLogo
import com.kaamo.app.ui.components.RadioOption
import com.kaamo.app.ui.components.KaamoTextField
import com.kaamo.app.ui.components.StaticChip
import com.kaamo.app.ui.theme.KaamoColors
import kotlinx.coroutines.launch

/**
 * Directory. Neutral by design: filters and distance only, no ranking, no "recommended", no badges that
 * imply Kaamo checked anything, no booking. Full phone numbers are never in the list payload.
 */
@Composable
fun DirectoryScreen(
    partners: List<Partner>,
    search: suspend (String, ServiceCategory?, Int?) -> SearchOutcome? = { _, _, _ -> null },
    voicePick: suspend (List<String>) -> Int? = { null },
    loadFailed: Boolean = false,
    onRetry: () -> Unit = {},
    hasLocation: Boolean,
    locationLabel: String? = null,
    onLocation: (DeviceLocation?) -> Unit,
    contacts: ContactRepository,
    onOpenAccount: () -> Unit,
    onSignIn: (() -> Unit)? = null,
    onReport: suspend (partnerId: String, reason: ReportReason, details: String?) -> Boolean,
    notice: com.kaamo.app.data.AppNotice? = null,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var query by rememberSaveable { mutableStateOf("") }
    var filter by rememberSaveable { mutableStateOf<ServiceCategory?>(null) } // null = All
    var pending by remember { mutableStateOf<Partner?>(null) }
    var busy by remember { mutableStateOf(false) }
    var reporting by remember { mutableStateOf<Partner?>(null) }
    var filterSheet by remember { mutableStateOf(false) }
    var placeSheet by remember { mutableStateOf(false) }

    val requestLocation = rememberLocationRequester { fix ->
        onLocation(fix)
        if (fix == null) {
            scope.launch { snackbar.showSnackbar(com.kaamo.app.ui.i18n.tr("Couldn't get your location. Turn on location and allow permission.")) }
        }
    }
    // Permission was asked on first launch; if it was granted, pick the position up straight away.
    LaunchedEffect(Unit) {
        if (!hasLocation && hasLocationPermission(context)) requestLocation()
    }

    // Server search (synonyms, Hindi/Hinglish spelling, typos). Until it answers, the plain local filter is shown.
    val q = query.trim()
    // Search area: 15 km first (only when the phone knows where it is); "Search up to 25 km" widens it step by step.
    var radius by rememberSaveable { mutableStateOf<Int?>(15) }
    val radiusNow = if (hasLocation) radius else null
    var served by remember { mutableStateOf<Triple<Triple<String, ServiceCategory?, Int?>, SearchOutcome, Unit>?>(null) }
    var searching by remember { mutableStateOf(false) }
    var searchFailed by remember { mutableStateOf(false) }
    var searchRetry by remember { mutableStateOf(0) }
    LaunchedEffect(q) { radius = 15 }   // a new search starts small again
    LaunchedEffect(q, filter, hasLocation, locationLabel, radiusNow, searchRetry) {
        if (q.isEmpty()) { served = null; searching = false; searchFailed = false; return@LaunchedEffect }
        delay(400)
        searching = true
        val r = search(q, filter, radiusNow)
        searching = false
        searchFailed = r == null
        if (r != null) served = Triple(Triple(q, filter, radiusNow), r, Unit)
    }
    val showFailure = loadFailed || searchFailed
    val retryNow: () -> Unit = { if (searchFailed) searchRetry++ else onRetry() }
    val outcome = served?.takeIf { it.first == Triple(q, filter, radiusNow) }?.second
    val results = remember(partners, query, filter, outcome) {
        outcome?.partners
            ?: partners
                .filter { (filter == null || it.machine == filter) && it.matches(query) }
                .sortedWith(compareBy<Partner>({ it.distanceKm ?: Int.MAX_VALUE }, { it.name })) // only ordering: distance, then name
    }

    // Voice search: the system speech screen (Hindi first). The first result is shown back so a wrong hearing is obvious.
    var heard by remember { mutableStateOf<String?>(null) }
    val speech = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        if (res.resultCode == Activity.RESULT_OK) {
            val guesses = res.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.map { it.trim() }?.filter { it.isNotEmpty() }.orEmpty()
            if (guesses.isNotEmpty()) {
                // Take the first guess that matches real listings ("मक्का प्रेशर" -> "मक्का थ्रेशर"); else the top guess.
                scope.launch {
                    val pick = (voicePick(guesses) ?: 1).coerceIn(1, guesses.size)
                    val said = guesses[pick - 1]
                    heard = said; query = said
                }
            }
        }
    }
    fun listen() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hi-IN")
            putExtra(RecognizerIntent.EXTRA_PROMPT, if (Lang.hindi) "बोलिए: जैसे मक्का थ्रेशर" else "Speak: e.g. maize thresher")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "hi-IN")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
        }
        try { speech.launch(intent) } catch (e: Exception) {
            scope.launch { snackbar.showSnackbar(com.kaamo.app.ui.i18n.tr("Voice search is not available on this phone.")) }
        }
    }

    // The bottom bar slides away while the list is scrolled down and comes back as soon as it is scrolled up.
    val listState = rememberLazyListState()
    var barVisible by remember { mutableStateOf(true) }
    val atTop by remember { derivedStateOf { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset == 0 } }
    val nested = remember {
        object : NestedScrollConnection {
            override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                if (available.y < -6f) barVisible = false else if (available.y > 6f) barVisible = true
                return Offset.Zero
            }
        }
    }

    // The heading cycles through common work so people see what they can search.
    val words = remember { listOf("plumber", "JCB", "borewell", "electrician", "mason", "tractor") }
    var wordIndex by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(2300)
            wordIndex = (wordIndex + 1) % words.size
        }
    }

    Box(Modifier.fillMaxSize().background(KaamoColors.White)) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(start = 20.dp, end = 4.dp, top = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                KaamoLogo(size = 26.dp)
                Spacer(Modifier.width(8.dp))
                Text(AppConfig.NAME, style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.weight(1f))
                if (onSignIn != null) {
                    TextButton(onClick = onSignIn) { Text("Sign in", color = KaamoColors.Forest, style = MaterialTheme.typography.labelLarge) }
                }
            }
            notice?.let { n ->
                val msg = if (com.kaamo.app.ui.i18n.Lang.hindi) n.hi.ifBlank { n.en } else n.en.ifBlank { n.hi }
                if (msg.isNotBlank()) {
                    androidx.compose.material3.Text(
                        msg,
                        style = MaterialTheme.typography.bodyMedium,
                        color = if (n.warn) androidx.compose.ui.graphics.Color(0xFF7A5200) else androidx.compose.ui.graphics.Color(0xFF0F3D2E),
                        modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp).fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (n.warn) androidx.compose.ui.graphics.Color(0xFFFFF7E0) else androidx.compose.ui.graphics.Color(0xFFE6F4EE))
                            .padding(12.dp),
                    )
                }
            }
            Row(Modifier.padding(horizontal = 20.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("Find a ", style = MaterialTheme.typography.titleLarge)
                AnimatedContent(
                    targetState = words[wordIndex],
                    transitionSpec = {
                        (slideInVertically { h -> h / 2 } + fadeIn()) togetherWith (slideOutVertically { h -> -h / 2 } + fadeOut())
                    },
                    label = "work word",
                ) { word ->
                    Text(
                        word,
                        style = MaterialTheme.typography.titleLarge,
                        color = KaamoColors.Teal,
                        modifier = Modifier.clickable { query = word },
                    )
                }
            }
            Text(
                "आपको क्या काम है?",
                style = MaterialTheme.typography.labelMedium,
                modifier = Modifier.padding(start = 20.dp, bottom = 8.dp),
            )

            KaamoTextField(
                value = query,
                onValueChange = { query = it; heard = null },
                modifier = Modifier.padding(horizontal = 20.dp),
                placeholder = "Search work, name or place",
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = "Search") },
                trailingIcon = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            com.kaamo.app.ui.components.KaamoIcons.Tune,
                            contentDescription = "Filter by work",
                            tint = if (filter != null) KaamoColors.Forest else KaamoColors.Muted,
                            modifier = Modifier.clip(RoundedCornerShape(8.dp)).clickable(role = Role.Button) { filterSheet = true }.padding(10.dp).size(24.dp),
                        )
                        Icon(
                            com.kaamo.app.ui.components.KaamoIcons.Mic,
                            contentDescription = "Speak to search",
                            tint = KaamoColors.Muted,
                            modifier = Modifier.clip(RoundedCornerShape(8.dp)).clickable(role = Role.Button) { listen() }.padding(10.dp).size(24.dp),
                        )
                    }
                },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            )

            if (heard != null && heard == query) {
                Row(Modifier.padding(horizontal = 20.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text((if (Lang.hindi) "आपने बोला: " else "You said: ") + "“$heard”", style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                    TextButton(onClick = { listen() }) { Text("Speak again", color = KaamoColors.Forest, style = MaterialTheme.typography.labelLarge) }
                }
            }

            // Where the results are near, always visible, tap to change.
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 4.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .clickable(role = Role.Button) { placeSheet = true }
                    .padding(horizontal = 8.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Filled.LocationOn, contentDescription = null, tint = KaamoColors.Teal, modifier = Modifier.size(20.dp))
                Spacer(Modifier.width(6.dp))
                Text(
                    text = if (hasLocation) "Near ${locationLabel ?: "your current location"}" else "Location not set",
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = if (hasLocation) "Change place" else "Set place",
                    style = MaterialTheme.typography.labelLarge,
                    color = KaamoColors.Forest,
                )
            }
            if (filter != null) {
                Row(Modifier.padding(horizontal = 20.dp, vertical = 4.dp)) {
                    com.kaamo.app.ui.components.RemovableChip("${filter?.filterLabel}", onRemove = { filter = null })
                }
            }

            LazyColumn(
                state = listState,
                modifier = Modifier.weight(1f).nestedScroll(nested),
                contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 4.dp, bottom = 96.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (outcome != null) {
                    item {
                        Text(
                            text = if (Lang.hindi) (if (outcome.exactCount > 0) "$q · ${outcome.exactCount} लोग पास में" else "$q · कोई नहीं मिला")
                            else (if (outcome.exactCount > 0) "$q · ${outcome.exactCount} near you" else "$q · none found"),
                            style = MaterialTheme.typography.titleMedium,
                        )
                    }
                }
                item {
                    Text(
                        text = if (Lang.hindi)
                            (if (results.any { it.distanceKm != null }) "सबसे पास वाले पहले" else "वर्णमाला क्रम में") + "  ·  Kaamo सिर्फ़ डायरेक्टरी है, किसी की जाँच नहीं करता।"
                        else (if (results.any { it.distanceKm != null }) "Nearest first" else "Listed A to Z") + "  ·  Kaamo is a directory only. We do not verify anyone.",
                        style = MaterialTheme.typography.labelMedium,
                        color = KaamoColors.Muted,
                    )
                }
                if (showFailure && results.isNotEmpty()) {
                    // Older results are still on screen: say clearly that they may be out of date.
                    item {
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                "Could not load latest results.",
                                style = MaterialTheme.typography.labelMedium,
                                color = KaamoColors.Muted,
                                modifier = Modifier.weight(1f),
                            )
                            Text(
                                "Try again",
                                style = MaterialTheme.typography.labelLarge,
                                color = KaamoColors.Forest,
                                modifier = Modifier.clickable(role = Role.Button, onClick = retryNow).padding(12.dp),
                            )
                        }
                    }
                }
                if (showFailure && results.isEmpty()) {
                    item {
                        Column(Modifier.fillMaxWidth().padding(vertical = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("Could not load results", style = MaterialTheme.typography.titleMedium)
                            Spacer(Modifier.height(6.dp))
                            Text("Check your internet and try again. If it keeps happening, the server may be having a problem.", style = MaterialTheme.typography.bodyMedium, color = KaamoColors.Muted)
                            Spacer(Modifier.height(16.dp))
                            GradientButton(text = "Try again", onClick = retryNow, height = 48.dp)
                        }
                    }
                } else if (results.isEmpty()) {
                    item {
                        Text(
                            text = if (outcome != null) "No one found nearby." else "No one found. Try a different search or filter.",
                            style = MaterialTheme.typography.bodyLarge,
                            modifier = Modifier.padding(vertical = 32.dp),
                        )
                    }
                    if (outcome != null) item { WidenButton(radiusNow) { radius = it } }
                } else {
                    val exact = if (outcome != null) results.filter { it.isExact } else results
                    val related = if (outcome != null) results.filter { !it.isExact } else emptyList()
                    if (outcome != null && exact.isEmpty()) {
                        item {
                            Text(
                                "No exact match. Similar providers are below.",
                                style = MaterialTheme.typography.bodyLarge,
                                modifier = Modifier.padding(vertical = 8.dp),
                            )
                        }
                        item { WidenButton(radiusNow) { radius = it } }
                    }
                    items(exact, key = { it.id }) { partner ->
                        PartnerCard(
                            partner = partner,
                            onCall = { pending = partner },
                            onReport = { reporting = partner },
                            modifier = Modifier.animateItem(),
                        )
                    }
                    if (related.isNotEmpty()) {
                        item {
                            Column(Modifier.padding(top = 8.dp)) {
                                Text("Other similar providers", style = MaterialTheme.typography.titleMedium)
                                Text("Not the exact work, but similar", style = MaterialTheme.typography.labelMedium, color = KaamoColors.Muted)
                            }
                        }
                        items(related, key = { "r" + it.id }) { partner ->
                            PartnerCard(
                                partner = partner,
                                onCall = { pending = partner },
                                onReport = { reporting = partner },
                                modifier = Modifier.animateItem(),
                            )
                        }
                    }
                }
            }
        }

        if (filterSheet) {
            FilterSheet(selected = filter, onPick = { filter = it; filterSheet = false }, onDismiss = { filterSheet = false })
        }

        AnimatedVisibility(
            visible = barVisible || atTop,
            modifier = Modifier.align(Alignment.BottomCenter),
            enter = slideInVertically { it },
            exit = slideOutVertically { it },
        ) {
            KaamoBottomBar(selectedIndex = 0, onDirectory = {}, onAccount = onOpenAccount)
        }

        SnackbarHost(
            hostState = snackbar,
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 96.dp),
        )
    }

    if (placeSheet) {
        PlaceSheet(
            onDismiss = { placeSheet = false },
            onUseGps = { placeSheet = false; requestLocation() },
            onPick = { picked -> placeSheet = false; onLocation(picked) },
        )
    }

    reporting?.let { partner ->
        ReportSheet(
            partnerName = partner.name,
            onDismiss = { reporting = null },
            onSubmit = { reason, details ->
                reporting = null
                scope.launch {
                    // Say "received" only when the server really accepted the report.
                    val sent = onReport(partner.id, reason, details)
                    snackbar.showSnackbar(
                        com.kaamo.app.ui.i18n.tr(
                            if (sent) "Report received. We acknowledge every report within 24 hours."
                            else "Could not send report. Please try again.",
                        ),
                    )
                }
            },
        )
    }

    pending?.let { partner ->
        PreCallSheet(
            partnerName = partner.name,
            busy = busy,
            onDismiss = { if (!busy) pending = null },
            onConfirm = {
                scope.launch {
                    busy = true
                    val result = contacts.reveal(partner.id)
                    busy = false
                    pending = null
                    when (result) {
                        is RevealResult.Success -> {
                            // No dialer app (Wi-Fi tablet, stripped ROM): show the number so it can still be dialled by hand.
                            val opened = runCatching {
                                context.startActivity(Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", result.phoneNumber, null)))
                            }.isSuccess
                            if (!opened) {
                                snackbar.showSnackbar(com.kaamo.app.ui.i18n.tr("Call number") + ": ${result.phoneNumber}")
                            }
                        }
                        RevealResult.RateLimited ->
                            snackbar.showSnackbar(com.kaamo.app.ui.i18n.tr("You've reached the hourly call limit. Please try again later."))
                        RevealResult.ListingUnavailable ->
                            snackbar.showSnackbar(com.kaamo.app.ui.i18n.tr("This listing is no longer available."))
                        RevealResult.SignInRequired ->
                            snackbar.showSnackbar(com.kaamo.app.ui.i18n.tr("Please sign in to call."))
                        RevealResult.NetworkError ->
                            snackbar.showSnackbar(com.kaamo.app.ui.i18n.tr("Couldn't connect. Check your internet and try again."))
                    }
                }
            },
        )
    }
}

/** 15 -> 25 -> 50 -> everywhere. Only shown while a smaller area is active. */
@Composable
private fun WidenButton(radiusNow: Int?, onPick: (Int?) -> Unit) {
    val next: Int? = when (radiusNow) { 15 -> 25; 25 -> 50; else -> null }
    if (radiusNow == null) return
    GradientButton(text = if (next != null) "Search up to $next km" else "Search everywhere", onClick = { onPick(next) }, height = 48.dp)
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PartnerCard(partner: Partner, onCall: () -> Unit, onReport: () -> Unit, modifier: Modifier = Modifier) {
    val shape = RoundedCornerShape(16.dp)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(KaamoColors.White)
            .border(1.dp, KaamoColors.Border, shape)
            .padding(20.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                Text(partner.name, style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(4.dp))
                Text(partner.categoryLabel ?: partner.machine.label, style = MaterialTheme.typography.bodyMedium, color = KaamoColors.Ink)
                if (partner.subCategories.isNotEmpty()) {
                    Spacer(Modifier.height(2.dp))
                    Text(partner.subCategories.joinToString(" · "), style = MaterialTheme.typography.bodyMedium)
                }
                if (!partner.servicesText.isNullOrEmpty()) {
                    Spacer(Modifier.height(2.dp))
                    Text(partner.servicesText, style = MaterialTheme.typography.bodyMedium, color = KaamoColors.Muted)
                }
            }
            Text(
                text = "Report",
                style = MaterialTheme.typography.labelMedium,
                color = KaamoColors.Muted,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .clickable(role = Role.Button, onClick = onReport)
                    .padding(horizontal = 6.dp, vertical = 4.dp),
            )
        }

        Spacer(Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.LocationOn, contentDescription = null, tint = KaamoColors.Muted, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(4.dp))
            Text(
                text = partner.distanceKm?.let { "${partner.village} · $it km away" } ?: partner.village,
                style = MaterialTheme.typography.bodyMedium,
            )
        }
        if (partner.indicativeRate != null) {
            Spacer(Modifier.height(12.dp))
            Text(
                text = "Indicative rate: ${partner.indicativeRate} (negotiate directly)",
                style = MaterialTheme.typography.bodyMedium,
            )
        }

        Spacer(Modifier.height(16.dp))
        GradientButton(text = "Call", onClick = onCall, height = 48.dp)
    }
}

/** Work-type filter: a plain list in a bottom sheet (opened from the filter icon in the search bar). */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FilterSheet(selected: ServiceCategory?, onPick: (ServiceCategory?) -> Unit, onDismiss: () -> Unit) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = KaamoColors.White,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
    ) {
        Column(Modifier.padding(bottom = 24.dp)) {
            Text("Filter by work", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(horizontal = 24.dp, vertical = 8.dp))
            @Composable
            fun row(label: String, on: Boolean, onClick: () -> Unit) {
                Row(
                    Modifier.fillMaxWidth().clickable(role = Role.RadioButton, onClick = onClick).padding(horizontal = 24.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(label, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f), color = if (on) KaamoColors.Forest else KaamoColors.Ink)
                    if (on) Icon(Icons.Filled.Check, contentDescription = "Selected", tint = KaamoColors.Forest)
                }
            }
            row("All", selected == null) { onPick(null) }
            ServiceCategory.selectable.forEach { type -> row(type.filterLabel, selected == type) { onPick(type) } }
        }
    }
}

/** Shown before EVERY call. The call button stays disabled until the user acknowledges. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PreCallSheet(
    partnerName: String,
    busy: Boolean,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
) {
    var acknowledged by remember { mutableStateOf(false) }
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = KaamoColors.White,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
    ) {
        Column(Modifier.padding(horizontal = 24.dp).padding(bottom = 24.dp)) {
            Text("Before you call $partnerName", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(12.dp))
            // One language only: the app language (no English + Hindi stacked on top of each other).
            Text(if (Lang.hindi) LegalCopy.PRECALL_HI else LegalCopy.PRECALL_EN, style = MaterialTheme.typography.bodyLarge, color = KaamoColors.Ink)
            Spacer(Modifier.height(16.dp))
            CheckOption(
                label = if (Lang.hindi) LegalCopy.PRECALL_CHECK_HI else LegalCopy.PRECALL_CHECK_EN,
                checked = acknowledged,
                onCheckedChange = { acknowledged = it },
            )
            Spacer(Modifier.height(20.dp))
            GradientButton(
                text = if (busy) "Connecting…" else "Call",
                enabled = acknowledged && !busy,
                onClick = onConfirm,
            )
            TextButton(onClick = onDismiss, modifier = Modifier.fillMaxWidth(), enabled = !busy) {
                Text("Cancel", color = KaamoColors.Muted)
            }
        }
    }
}

/** One-tap report: the reason goes to the grievance queue, which can pause the listing and keep evidence. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ReportSheet(
    partnerName: String,
    onDismiss: () -> Unit,
    onSubmit: (ReportReason, String?) -> Unit,
) {
    var reason by remember { mutableStateOf<ReportReason?>(null) }
    var details by remember { mutableStateOf("") }
    // "Something else" has no ready-made reason, so the person must say what is wrong in their own words.
    val needsText = reason == ReportReason.Other
    val canSend = reason != null && (!needsText || details.trim().length >= 3)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = KaamoColors.White,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
    ) {
        Column(Modifier.padding(horizontal = 24.dp).padding(bottom = 24.dp)) {
            Text("Report $partnerName", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(8.dp))
            Text("What is wrong with this listing?", style = MaterialTheme.typography.bodyLarge)
            Spacer(Modifier.height(8.dp))
            ReportReason.entries.forEach { option ->
                RadioOption(label = option.label, selected = reason == option, onClick = { reason = option })
            }
            if (needsText) {
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = details,
                    onValueChange = { if (it.length <= 500) details = it },
                    modifier = Modifier.fillMaxWidth(),
                    minLines = 3,
                    maxLines = 5,
                    shape = RoundedCornerShape(16.dp),
                    placeholder = { Text("Tell us what is wrong", color = KaamoColors.Muted) },
                    textStyle = MaterialTheme.typography.bodyLarge.copy(color = KaamoColors.Ink),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = KaamoColors.Forest,
                        unfocusedBorderColor = KaamoColors.Border,
                        focusedContainerColor = KaamoColors.White,
                        unfocusedContainerColor = KaamoColors.White,
                        cursorColor = KaamoColors.Forest,
                    ),
                )
            }
            Spacer(Modifier.height(16.dp))
            GradientButton(
                text = "Submit report",
                enabled = canSend,
                onClick = { reason?.let { r -> onSubmit(r, if (r == ReportReason.Other) details.trim() else null) } },
            )
            TextButton(onClick = onDismiss, modifier = Modifier.fillMaxWidth()) {
                Text("Cancel", color = KaamoColors.Muted)
            }
        }
    }
}

/** Change the place results are shown near: use the phone's location, or search a village / town by name. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PlaceSheet(onDismiss: () -> Unit, onUseGps: () -> Unit, onPick: (DeviceLocation) -> Unit) {
    val scope = rememberCoroutineScope()
    var text by remember { mutableStateOf("") }
    var hits by remember { mutableStateOf<List<PlaceHit>>(emptyList()) }
    var searching by remember { mutableStateOf(false) }
    var searched by remember { mutableStateOf(false) }
    var offline by remember { mutableStateOf(false) }
    // Search as the user types: wait for a short pause (saves the server), cancel the older lookup when typing continues.
    LaunchedEffect(text) {
        val q = text.trim()
        if (q.isEmpty()) { hits = emptyList(); searching = false; searched = false; return@LaunchedEffect }
        // 1) Instant, offline, spelling-tolerant suggestions from the very first letter (no server load).
        offline = false
        val local = localPlaces(q)
        hits = local
        searched = local.isNotEmpty()
        // 2) Villages and small places come from the map server, only after 3 letters and a typing pause.
        if (q.length < 3) { searching = false; return@LaunchedEffect }
        searching = true
        delay(450)
        val found = searchPlaces(q)
        offline = found == null
        val remote = found ?: emptyList()
        hits = (local + remote).distinctBy { it.label.substringBefore(",").lowercase() }.take(8)
        searching = false
        searched = true
    }
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = KaamoColors.White,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
    ) {
        Column(Modifier.padding(horizontal = 24.dp).padding(bottom = 24.dp)) {
            Text("Change place", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(4.dp))
            Text("Results are shown near this place. If the village name looks wrong, search for your village below.", style = MaterialTheme.typography.bodyMedium)
            Spacer(Modifier.height(16.dp))
            GradientButton(text = "Use my current location", onClick = onUseGps, height = 48.dp)
            Spacer(Modifier.height(16.dp))
            KaamoTextField(
                value = text,
                onValueChange = { text = it },
                placeholder = "Type a village, town or area (हिंदी भी चलेगा)",
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = "Search place") },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { }),
            )
            Spacer(Modifier.height(8.dp))
            when {
                searching && hits.isEmpty() -> Text("Searching…", style = MaterialTheme.typography.bodyMedium)
                offline && !searching && hits.isEmpty() -> Text("No internet. Turn on mobile data or Wi-Fi to search for villages.", style = MaterialTheme.typography.bodyMedium)
                searched && !searching && hits.isEmpty() -> Text("No place found. Try another spelling.", style = MaterialTheme.typography.bodyMedium)
                else -> Column(
                    // Only about four suggestions show at once; the list scrolls, the search box stays put.
                    Modifier.heightIn(max = 208.dp).verticalScroll(rememberScrollState()),
                ) { hits.forEach { hit ->
                    Text(
                        text = hit.label,
                        style = MaterialTheme.typography.bodyLarge,
                        color = KaamoColors.Ink,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .clickable(role = Role.Button) { onPick(hit.location) }
                            .padding(vertical = 12.dp, horizontal = 4.dp),
                    )
                } }
            }
        }
    }
}
