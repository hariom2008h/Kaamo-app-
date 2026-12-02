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

object KaamoColors {
    val Forest: Color get() = if (ThemeState.dark) Color(0xFF34D399) else Color(0xFF064E3B)
    val Teal = Color(0xFF0D9488)
    val Ink: Color get() = if (ThemeState.dark) Color(0xFFF3F4F6) else Color(0xFF111827)      // headings
    val Muted: Color get() = if (ThemeState.dark) Color(0xFF9CA3AF) else Color(0xFF6B7280)    // secondary text
    val Border: Color get() = if (ThemeState.dark) Color(0xFF2B3532) else Color(0xFFE5E7EB)   // card / input borders
    val White: Color get() = if (ThemeState.dark) Color(0xFF101614) else Color(0xFFFFFFFF)    // page / card background
    val OnBrand = Color(0xFFFFFFFF)                                                           // text on the green gradient
    val Error: Color get() = if (ThemeState.dark) Color(0xFFF87171) else Color(0xFFDC2626)
    val Soft: Color get() = if (ThemeState.dark) Color(0xFF18211E) else Color(0xFFF9FAFB)    // info banners, segmented controls
    val Tint: Color get() = if (ThemeState.dark) Color(0xFF12302B) else Color(0xFFF3FAF9)    // success / receipt background
}

/** Brand gradient. Use ONLY for primary actions, selected cards and key interactive highlights. */
val KaamoGradient: Brush = androidx.compose.ui.graphics.SolidColor(Color(0xFF0A7D4F))   // one flat brand green, no gradient

private fun kaamoScheme(dark: Boolean) = if (dark) darkColorScheme(
    primary = KaamoColors.Forest,
    onPrimary = Color(0xFF052E22),
    secondary = KaamoColors.Teal,
    background = KaamoColors.White,
    onBackground = KaamoColors.Ink,
    surface = KaamoColors.White,
    onSurface = KaamoColors.Ink,
    onSurfaceVariant = KaamoColors.Muted,
    outline = KaamoColors.Border,
    outlineVariant = KaamoColors.Border,
    error = KaamoColors.Error,
    surfaceTint = Color.Transparent,
) else lightColorScheme(
    primary = KaamoColors.Forest,
    onPrimary = KaamoColors.OnBrand,
    secondary = KaamoColors.Teal,
    background = KaamoColors.White,
    onBackground = KaamoColors.Ink,
    surface = KaamoColors.White,
    onSurface = KaamoColors.Ink,
    onSurfaceVariant = KaamoColors.Muted,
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
