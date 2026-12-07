package com.kaamo.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/** Dark mode switch. Colours below read it, so every screen follows without being touched. */
object ThemeState {
    var dark by mutableStateOf(false)
}

/** Brand gradient. Use ONLY for primary actions, selected cards and key interactive highlights. */
val KaamoGradient: Brush = androidx.compose.ui.graphics.SolidColor(KaamoColors.Primary500)   // one flat brand green, no gradient

private fun kaamoScheme(dark: Boolean) = if (dark) darkColorScheme(
    primary = KaamoColors.Forest,
    onPrimary = KaamoColors.Neutral900,
    secondary = KaamoColors.Teal,
    background = KaamoColors.Page,
    onBackground = KaamoColors.Ink,
    surface = KaamoColors.Surface,
    onSurface = KaamoColors.Ink,
    onSurfaceVariant = KaamoColors.Muted,
    surfaceVariant = KaamoColors.Soft,
    outline = KaamoColors.Border,
    outlineVariant = KaamoColors.Border,
    error = KaamoColors.Error,
    surfaceTint = Color.Transparent,
) else lightColorScheme(
    primary = KaamoColors.Forest,
    onPrimary = KaamoColors.OnBrand,
    secondary = KaamoColors.Teal,
    background = KaamoColors.Page,
    onBackground = KaamoColors.Ink,
    surface = KaamoColors.Surface,
    onSurface = KaamoColors.Ink,
    onSurfaceVariant = KaamoColors.Muted,
    surfaceVariant = KaamoColors.Soft,
    outline = KaamoColors.Border,
    outlineVariant = KaamoColors.Border,
    error = KaamoColors.Error,
    surfaceTint = Color.Transparent,
)

// Swap for Inter / Google Sans by adding fonts under res/font and building a FontFamily.
private val Sans = FontFamily.SansSerif

private fun kaamoTypography() = Typography(
    headlineLarge = TextStyle(
        fontFamily = Sans, fontWeight = FontWeight.Bold, fontSize = 30.sp,
        lineHeight = 36.sp, letterSpacing = (-0.6).sp, color = KaamoColors.Ink,
    ),
    titleLarge = TextStyle(
        fontFamily = Sans, fontWeight = FontWeight.SemiBold, fontSize = 22.sp,
        lineHeight = 28.sp, letterSpacing = (-0.3).sp, color = KaamoColors.Ink,
    ),
    titleMedium = TextStyle(
        fontFamily = Sans, fontWeight = FontWeight.SemiBold, fontSize = 17.sp,
        lineHeight = 22.sp, color = KaamoColors.Ink,
    ),
    bodyLarge = TextStyle(
        fontFamily = Sans, fontWeight = FontWeight.Normal, fontSize = 16.sp,
        lineHeight = 24.sp, color = KaamoColors.Muted,
    ),
    bodyMedium = TextStyle(
        fontFamily = Sans, fontWeight = FontWeight.Normal, fontSize = 14.sp,
        lineHeight = 20.sp, color = KaamoColors.Muted,
    ),
    labelLarge = TextStyle(
        fontFamily = Sans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, letterSpacing = 0.1.sp,
    ),
    labelMedium = TextStyle(
        fontFamily = Sans, fontWeight = FontWeight.Medium, fontSize = 13.sp,
    ),
)

@Composable
fun KaamoTheme(content: @Composable () -> Unit) {
    val dark = ThemeState.dark
    val typography = remember(dark) { kaamoTypography() } // text colours are baked into the styles
    MaterialTheme(colorScheme = kaamoScheme(dark), typography = typography, content = content)
}
