package com.kaamo.app.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.unit.sp
import com.kaamo.app.ui.components.GradientButton
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import com.kaamo.app.ui.i18n.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import com.kaamo.app.legal.LegalConfig
import com.kaamo.app.legal.LegalCopy
import com.kaamo.app.model.NoticeLanguage
import com.kaamo.app.model.UserRole
import com.kaamo.app.ui.components.KaamoBottomBar
import com.kaamo.app.ui.components.KaamoSwitch
import com.kaamo.app.ui.components.LanguageChip
import com.kaamo.app.ui.components.OutlineButton
import com.kaamo.app.ui.theme.KaamoColors
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/**
 * Account: privacy controls (partners), notice language, legal documents and the Grievance Officer.
 * Withdrawing consent is ONE tap with no survey, no verification and no review.
 */
@Composable
fun AccountScreen(
    role: UserRole,
    language: NoticeLanguage,
    onLanguageChange: (NoticeLanguage) -> Unit,
    onRequestLanguage: () -> Unit,
    phonePublic: Boolean,
    lastConsentChange: Instant?,
    onPhonePublicChange: (Boolean) -> Unit,
    onRemoveListing: () -> Unit,
    onOpenDirectory: () -> Unit,
    onEditListing: (() -> Unit)? = null,
    darkMode: Boolean = false,
    onDarkModeChange: ((Boolean) -> Unit)? = null,
    onSignOut: (() -> Unit)? = null,
    onDeleteAccount: (() -> Unit)? = null,
    /** null = demo mode with no accounts. */
    signedIn: Boolean? = null,
    userName: String? = null,
    userMobile: String? = null,
    userEmail: String? = null,
    /** Customers edit their name and e-mail here; calls back with true when the server saved it. */
    onSaveProfile: ((name: String, email: String, done: (Boolean) -> Unit) -> Unit)? = null,
    onSignIn: (() -> Unit)? = null,
    /** Provider listing status from the server: pending / active / paused / suspended / rejected (null = unknown). */
    listingStatus: String? = null,
) {
    val context = LocalContext.current
    var confirmRemove by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    var confirmSignOut by remember { mutableStateOf(false) }
    var editDetails by remember { mutableStateOf(false) }
    var showFullNotice by remember { mutableStateOf(false) }
    val shape = RoundedCornerShape(16.dp)

    fun open(url: String) = context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    fun mail(subject: String) = context.startActivity(
        Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:${LegalConfig.GRIEVANCE_EMAIL}?subject=${Uri.encode(subject)}")),
    )

    Column(Modifier.fillMaxSize().background(KaamoColors.Page).statusBarsPadding()) {
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp),
        ) {
            Spacer(Modifier.height(16.dp))
            Text(
                "Settings",
                style = MaterialTheme.typography.headlineLarge.copy(fontSize = 28.sp),
                maxLines = 1,
                softWrap = false,
            )
            Spacer(Modifier.height(20.dp))

            // ---- Account card ----
            if (signedIn == true) {
                SectionLabel("Account")
                Column(Modifier.fillMaxWidth().background(KaamoColors.Surface, shape).border(1.dp, KaamoColors.Border, shape)) {
                    val customerEdit = role != UserRole.Partner && onSaveProfile != null
                    val editable = (role == UserRole.Partner && onEditListing != null) || customerEdit
                    Row(
                        Modifier.fillMaxWidth()
                            .clip(shape)
                            .then(if (editable) Modifier.clickable(role = Role.Button) { if (customerEdit) editDetails = true else onEditListing?.invoke() } else Modifier)
                            .padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(14.dp),
                    ) {
                        val initial = (userName?.trim()?.firstOrNull() ?: 'K').uppercaseChar().toString()
                        Box(Modifier.size(48.dp).clip(CircleShape).background(KaamoColors.AvatarBg), contentAlignment = Alignment.Center) {
                            Text(initial, style = MaterialTheme.typography.titleLarge, color = KaamoColors.AvatarFg)
                        }
                        Column(Modifier.weight(1f)) {
                            Text(userName ?: "Kaamo user", style = MaterialTheme.typography.titleMedium)
                            val mobile = formatMobile(userMobile)
                            if (mobile != null) Text(mobile, style = MaterialTheme.typography.bodyMedium, color = KaamoColors.Muted)
                            val kind = if (role == UserRole.Partner) "Service provider" else "Customer"
                            val status = when (listingStatus) {
                                "active" -> "Live"
                                "pending" -> "Under review"
                                "paused" -> "Paused by you"
                                "suspended" -> "Suspended by Kaamo"
                                "rejected" -> "Not approved"
                                else -> null
                            }
                            Text(
                                if (role == UserRole.Partner && status != null) com.kaamo.app.ui.i18n.tr(kind) + " · " + com.kaamo.app.ui.i18n.tr(status) else com.kaamo.app.ui.i18n.tr(kind),
                                style = MaterialTheme.typography.labelMedium,
                                color = KaamoColors.Forest,
                            )
                        }
                        if (editable) Icon(com.kaamo.app.ui.components.KaamoIcons.Chevron, contentDescription = "Edit my details", tint = KaamoColors.Muted)
                    }
                    if (onSignOut != null) {
                        HorizontalDivider(color = KaamoColors.Border)
                        Text(
                            "Sign out",
                            style = MaterialTheme.typography.labelLarge,
                            color = KaamoColors.Ink,
                            modifier = Modifier.fillMaxWidth().clickable(role = Role.Button) { confirmSignOut = true }.padding(16.dp),
                        )
                    }
                }
                Spacer(Modifier.height(28.dp))
            } else if (signedIn == false && onSignIn != null) {
                Column(Modifier.fillMaxWidth().background(KaamoColors.Surface, shape).border(1.dp, KaamoColors.Border, shape).padding(20.dp)) {
                    Text("You are not signed in", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(4.dp))
                    Text("Sign in to call providers and manage your details.", style = MaterialTheme.typography.bodyMedium, color = KaamoColors.Muted)
                    Spacer(Modifier.height(16.dp))
                    GradientButton(text = "Sign in", onClick = onSignIn, modifier = Modifier.fillMaxWidth())
                }
                Spacer(Modifier.height(28.dp))
            }

            // ---- Privacy (partners) ----
            if (role == UserRole.Partner) {
                SectionLabel("Privacy")
                Column(Modifier.fillMaxWidth().background(KaamoColors.Surface, shape).border(1.dp, KaamoColors.Border, shape).padding(20.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text("Show my mobile number", style = MaterialTheme.typography.titleMedium)
                            Spacer(Modifier.height(4.dp))
                            Text(
                                if (phonePublic) "Customers can call you from the directory."
                                else "Your number is hidden and your listing is not shown.",
                                style = MaterialTheme.typography.bodyMedium,
                            )
                        }
                        KaamoSwitch(checked = phonePublic, onCheckedChange = onPhonePublicChange)
                    }
                    if (lastConsentChange != null) {
                        Spacer(Modifier.height(12.dp))
                        Text(
                            "Last changed ${formatTime(lastConsentChange)}",
                            style = MaterialTheme.typography.labelMedium,
                            color = KaamoColors.Muted,
                        )
                    }
                    Spacer(Modifier.height(16.dp))
                    OutlineButton(text = "Remove my listing", onClick = { confirmRemove = true })
                }
                Spacer(Modifier.height(28.dp))
            }

            // ---- Preferences ----
            SectionLabel("Preferences")
            if (onDarkModeChange != null) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    Text("Dark mode", style = MaterialTheme.typography.bodyLarge, color = KaamoColors.Ink, modifier = Modifier.weight(1f))
                    KaamoSwitch(checked = darkMode, onCheckedChange = onDarkModeChange)
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text("App language", style = MaterialTheme.typography.bodyLarge, color = KaamoColors.Ink, modifier = Modifier.weight(1f))
                LanguageChip(language, onLanguageChange, onRequestLanguage)
            }
            Spacer(Modifier.height(28.dp))

            // ---- Legal ----
            SectionLabel("Help and legal")
            LinkRow("Terms of Service") { open(LegalConfig.TERMS_URL) }
            LinkRow("Privacy Notice") { open(LegalConfig.PRIVACY_URL) }
            LinkRow(if (showFullNotice) "Hide: what Kaamo is" else "What Kaamo is, and is not") {
                showFullNotice = !showFullNotice
            }
            if (showFullNotice) {
                Text(
                    LegalCopy.DIRECTORY_ONLY_FULL,
                    style = MaterialTheme.typography.bodyMedium,
                    color = KaamoColors.Ink,
                    modifier = Modifier.padding(bottom = 12.dp),
                )
            }
            Spacer(Modifier.height(28.dp))

            // ---- Grievance Officer (IT Rules 2021, Rule 3(2)) ----
            SectionLabel("Grievance Officer")
            Column(Modifier.fillMaxWidth().background(KaamoColors.Surface, shape).border(1.dp, KaamoColors.Border, shape).padding(20.dp)) {
                // Until the real officer name / address are filled in LegalConfig, never show the "[...]" placeholders.
                if (!LegalConfig.GRIEVANCE_OFFICER.startsWith("[")) {
                    Text(LegalConfig.GRIEVANCE_OFFICER, style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(4.dp))
                }
                if (!LegalConfig.GRIEVANCE_ADDRESS.startsWith("[")) {
                    Text(LegalConfig.GRIEVANCE_ADDRESS, style = MaterialTheme.typography.bodyMedium)
                    Spacer(Modifier.height(2.dp))
                }
                Text(LegalConfig.GRIEVANCE_EMAIL, style = MaterialTheme.typography.bodyMedium, color = KaamoColors.Forest)
                Spacer(Modifier.height(12.dp))
                Text(LegalCopy.GRIEVANCE_SLA, style = MaterialTheme.typography.bodyMedium)
                Spacer(Modifier.height(16.dp))
                OutlineButton(text = "Report a problem", onClick = { mail("Complaint / report a listing") })
            }
            Spacer(Modifier.height(28.dp))

            // ---- Delete account: last, on its own, in red ----
            if (onDeleteAccount != null && signedIn != false) {
                SectionLabel("Delete account")
                Column(Modifier.fillMaxWidth().border(1.dp, KaamoColors.Error.copy(alpha = 0.5f), shape).padding(16.dp)) {
                    Text(
                        "Erases your profile, listing and history from Kaamo. This cannot be undone.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = KaamoColors.Muted,
                    )
                    Spacer(Modifier.height(12.dp))
                    Box(
                        Modifier.fillMaxWidth().height(48.dp).clip(RoundedCornerShape(12.dp))
                            .border(1.dp, KaamoColors.Error, RoundedCornerShape(12.dp))
                            .clickable(role = Role.Button) { confirmDelete = true },
                        contentAlignment = Alignment.Center,
                    ) { Text("Delete my account", style = MaterialTheme.typography.labelLarge, color = KaamoColors.Error) }
                }
            }
            Spacer(Modifier.height(24.dp))
            Text(
                "Terms ${LegalConfig.TERMS_VERSION} · Notice ${LegalConfig.NOTICE_VERSION}",
                style = MaterialTheme.typography.labelMedium,
                color = KaamoColors.Muted,
            )
            Spacer(Modifier.height(24.dp))
        }
        KaamoBottomBar(selectedIndex = 1, onDirectory = onOpenDirectory, onAccount = {})
    }

    if (confirmSignOut) {
        AlertDialog(
            onDismissRequest = { confirmSignOut = false },
            containerColor = KaamoColors.Surface,
            title = { Text("Sign out?", style = MaterialTheme.typography.titleLarge) },
            text = { Text("You will need a new OTP to sign in again.", style = MaterialTheme.typography.bodyMedium) },
            confirmButton = { TextButton(onClick = { confirmSignOut = false; onSignOut?.invoke() }) { Text("Sign out", color = KaamoColors.Error) } },
            dismissButton = { TextButton(onClick = { confirmSignOut = false }) { Text("Cancel", color = KaamoColors.Muted) } },
        )
    }

    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            containerColor = KaamoColors.Surface,
            title = { Text("Delete your account?", style = MaterialTheme.typography.titleLarge) },
            text = {
                Text(
                    "Your profile, listing and history will be erased permanently. This cannot be undone.",
                    style = MaterialTheme.typography.bodyMedium,
                )
            },
            confirmButton = {
                TextButton(onClick = { confirmDelete = false; onDeleteAccount?.invoke() }) {
                    Text("Delete", color = KaamoColors.Error)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmDelete = false }) { Text("Cancel", color = KaamoColors.Muted) }
            },
        )
    }

    if (editDetails && onSaveProfile != null) {
        var name by remember { mutableStateOf(userName.orEmpty()) }
        var mail by remember { mutableStateOf(userEmail.orEmpty()) }
        var saving by remember { mutableStateOf(false) }
        val mailOk = mail.isBlank() || Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$").matches(mail.trim())
        AlertDialog(
            onDismissRequest = { if (!saving) editDetails = false },
            containerColor = KaamoColors.Surface,
            title = { Text("Edit my details", style = MaterialTheme.typography.titleLarge) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    com.kaamo.app.ui.components.KaamoTextField(
                        value = name,
                        onValueChange = { if (it.length <= 80) name = it },
                        label = "Full name",
                    )
                    com.kaamo.app.ui.components.KaamoTextField(
                        value = mail,
                        onValueChange = { if (it.length <= 120) mail = it },
                        label = "Email (optional)",
                        isError = !mailOk,
                        supportingText = if (!mailOk) "Enter a valid email or leave it empty." else null,
                        keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Email),
                    )
                    val mobile = formatMobile(userMobile)
                    if (mobile != null) {
                        Text(mobile, style = MaterialTheme.typography.bodyMedium, color = KaamoColors.Muted)
                    }
                }
            },
            confirmButton = {
                TextButton(
                    enabled = !saving && name.trim().length >= 2 && mailOk,
                    onClick = {
                        saving = true
                        onSaveProfile(name.trim(), mail.trim()) { ok -> saving = false; if (ok) editDetails = false }
                    },
                ) { Text(if (saving) "Saving…" else "Save", color = KaamoColors.Forest) }
            },
            dismissButton = {
                TextButton(enabled = !saving, onClick = { editDetails = false }) { Text("Cancel", color = KaamoColors.Muted) }
            },
        )
    }

    if (confirmRemove) {
        AlertDialog(
            onDismissRequest = { confirmRemove = false },
            containerColor = KaamoColors.Surface,
            title = { Text("Remove your listing?", style = MaterialTheme.typography.titleLarge) },
            text = {
                Text(
                    "Your listing and phone visibility will be switched off now. Kaamo may keep limited records " +
                        "the law requires, such as consent history and complaint records.",
                    style = MaterialTheme.typography.bodyMedium,
                )
            },
            confirmButton = {
                TextButton(onClick = { confirmRemove = false; onRemoveListing() }) {
                    Text("Remove", color = KaamoColors.Error)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmRemove = false }) { Text("Cancel", color = KaamoColors.Muted) }
            },
        )
    }
}

@Composable
private fun SectionLabel(text: String) {
    Text(com.kaamo.app.ui.i18n.tr(text).uppercase(), style = MaterialTheme.typography.labelMedium, color = KaamoColors.Muted)
    Spacer(Modifier.height(12.dp))
}

@Composable
private fun LinkRow(label: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable(role = Role.Button, onClick = onClick)
            .padding(vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, style = MaterialTheme.typography.bodyLarge, color = KaamoColors.Ink, modifier = Modifier.weight(1f))
        Icon(com.kaamo.app.ui.components.KaamoIcons.Chevron, contentDescription = null, tint = KaamoColors.Muted)
    }
}

private fun formatMobile(raw: String?): String? {
    val d = raw?.filter { it.isDigit() }?.takeLast(10) ?: return null
    return if (d.length == 10) "+91 ${d.take(5)} ${d.drop(5)}" else null
}

private fun formatTime(instant: Instant): String =
    DateTimeFormatter.ofPattern("d MMM yyyy, h:mm a").withZone(ZoneId.systemDefault()).format(instant)
