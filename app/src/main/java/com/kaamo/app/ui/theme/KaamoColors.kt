package com.kaamo.app.ui.theme

import androidx.compose.ui.graphics.Color

/**
 * The single Kaamo shade card (brand anchor Primary500 = #0A7061). Never add a hex code outside this object.
 * Top block = fixed primitives. Bottom block = names the screens use; they pick a primitive for light or dark mode.
 */
object KaamoColors {
    // Primary (Kaamo brand #0A7061)
    val Primary50 = Color(0xFFEEF8F6)
    val Primary100 = Color(0xFFD2EFEA)
    val Primary200 = Color(0xFFA5DFD6)
    val Primary300 = Color(0xFF6CC6B9) // dark mode accent text and icons
    val Primary400 = Color(0xFF2E9C8D) // dark mode CTA pressed
    val Primary500 = Color(0xFF0A7061) // brand anchor and primary CTA (5.99:1 on white)
    val Primary600 = Color(0xFF085B4F) // light mode CTA pressed, links
    val Primary700 = Color(0xFF06473E)
    val Primary800 = Color(0xFF04332C)
    val Primary900 = Color(0xFF02201C)

    // Neutral
    val White = Color(0xFFFFFFFF)
    val Neutral50 = Color(0xFFF7F9F8)
    val Neutral100 = Color(0xFFEDF1F0)
    val Neutral200 = Color(0xFFDCE3E1)
    val Neutral300 = Color(0xFFC1CCC9)
    val Neutral400 = Color(0xFF94A39F)
    val Neutral500 = Color(0xFF647470)
    val Neutral600 = Color(0xFF475552)
    val Neutral700 = Color(0xFF303B38)
    val Neutral800 = Color(0xFF1D2624)
    val Neutral900 = Color(0xFF101715)

    // Semantic status
    val Success100 = Color(0xFFDCFCE7); val Success500 = Color(0xFF15803D); val Success700 = Color(0xFF14532D)
    val SuccessDarkBg = Color(0xFF0E2E1D); val SuccessDarkText = Color(0xFF86EFAC)

    val Warning100 = Color(0xFFFEF3C7); val Warning500 = Color(0xFFB45309); val Warning700 = Color(0xFF78350F)
    val WarningDarkBg = Color(0xFF2E210A); val WarningDarkText = Color(0xFFFDE68A)

    val Error100 = Color(0xFFFEE2E2); val Error500 = Color(0xFFDC2626); val Error700 = Color(0xFF991B1B)
    val ErrorDarkBg = Color(0xFF331212); val ErrorDarkText = Color(0xFFFCA5A5)

    // ---- What the screens use (follow the dark mode switch) ----
    private val dark get() = ThemeState.dark
    val Page: Color get() = if (dark) Neutral900 else Neutral50                // page background
    val Surface: Color get() = if (dark) Neutral800 else White                 // cards, search bar, bottom bar, sheets
    val Forest: Color get() = if (dark) Primary300 else Primary600             // accent text, links, active tab, selected icons
    val Teal: Color get() = if (dark) Primary300 else Primary600               // same accent (kept as its own name)
    val Ink: Color get() = if (dark) White else Neutral900                     // headings
    val Body: Color get() = if (dark) Neutral50 else Neutral800                // body text
    val Muted: Color get() = if (dark) Neutral400 else Neutral500              // secondary text
    val Border: Color get() = if (dark) Neutral700 else Neutral200             // card and input borders, dividers
    val OnBrand = White                                                        // text on the brand button
    val Error: Color get() = if (dark) ErrorDarkText else Error500
    val Soft: Color get() = if (dark) Neutral700 else Neutral100               // unselected chips, subtle fills
    val Tint: Color get() = if (dark) Primary800 else Primary50                // soft brand background
    val AvatarBg: Color get() = if (dark) Primary800 else Primary100
    val AvatarFg: Color get() = if (dark) Primary200 else Primary700
    val NoticeBg: Color get() = if (dark) Primary800 else Primary50
    val NoticeText: Color get() = if (dark) Primary200 else Primary700
    val WarnBg: Color get() = if (dark) WarningDarkBg else Warning100
    val WarnText: Color get() = if (dark) WarningDarkText else Warning700
}
