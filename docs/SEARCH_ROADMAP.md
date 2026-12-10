# Kaamo — Search roadmap & hand-over notes

Read this first in any new chat. It says what is built, what is NOT built on purpose, what is left, and the
trigger that decides when each remaining part is started. Last updated: 2026-12-05.

## 0. How to work with the owner (important)
- Reply in **simple Hinglish** (English + Hindi mix). Not pure Hindi.
- Everything must stay **free (₹0)**, **no credit card** (UPI only if ever paid), India **DPDP Act** aware.
- Neutral directory: sort by **distance only**. No ranking by reviews/payment/ads, no "verified" claims.
- Users are low-literacy, Hindi-first. Big touch targets, short Hindi labels, voice input.
- The owner does not run commands. Claude applies migrations (Supabase MCP), pushes code, checks the build.
- Claude cannot schedule work by itself on the free plan; the owner starts each phase in chat when its trigger is hit.
- Pilot: the owner's own tehsil. He knows the providers personally and invites them himself.

## 1. Where things live
| What | Where |
|---|---|
| Repo | https://github.com/hariom2008h/Kaamo-app- (capital K, trailing `-`). Old lower-case URL redirects. |
| Android app | `app/src/main/java/com/kaamo/app/` (Kotlin, Jetpack Compose). Strings are English in code; Hindi in `ui/i18n/I18n.kt` (`HI` map + `RULES` regexes). |
| Web (providers register here, also admin) | `web/app.js`, `web/admin.js`, `web/admin.html`, `web/config.js` (Vercel, deploys on push to main) |
| Database | Supabase project `kaamo`, ref `tqrghcrfwzvwamaxabyx`, Mumbai, free plan. Migrations in `supabase/migrations/` (`schema.sql` is stale; migrations are the truth). |
| Android CI | `.github/workflows/android.yml` (builds APK on push). Check with `gh api repos/hariom2008h/Kaamo-app-/actions/runs`. |
| Keep-alive | `.github/workflows/keepalive.yml` (see §3) |
| Poster maker (separate project) | repo `hariom2008h/kaamo-posters`, Render + Neon. Not part of search. |

Migrations are applied live with the Supabase MCP (`apply_migration`). The sandbox cannot reach `*.supabase.co`
directly, so test SQL either on a scratch local Postgres or through the MCP `execute_sql`.

## 2. What is built (search phase 1, no AI) — DONE
Migration `012_search_phase1.sql` (applied live) and `013_voice_pick.sql` (applied live).

- `partners` got `extra_categories text[]`, `services_text` (<=300 chars), `search_tokens text[]` (GIN indexed).
  A trigger fills `search_tokens` from category labels + keywords + sub-categories + services_text.
  Provider side saves the new fields with `set_my_search_info(p_extra_categories, p_services_text)` and loads them with
  `get_my_search_info()`. `register_partner` / `get_my_partner` were deliberately NOT changed (the live
  `register_partner` has a 'pending/skip_review' patch that is not in the migration files).
- `norm_text()` / `norm_tokens()`: lowercase, strips nukta + zero-width chars, chandrabindu→anusvara, long→short vowels.
- `search_synonyms` (term→group_key, 293 terms, ~45 groups: maize/wheat/thresher/JCB/नींव/नाली/plumber/borewell/…).
  Only an admin adds to it. `search_vocab` = all words seen in listings (for typo matching).
- `search_partners(p_query, p_lat, p_lng, p_category, p_radius_km, p_limit, p_offset)`:
  login required; expands each query word (synonyms + typo tolerance with `levenshtein`, 1 edit for 4-6 chars,
  2 edits for 7+); a listing is **exact** if every word matches, **related** if some words match.
  Returns exact first, then related (ALWAYS shown), then by distance. Also returns `exact_count`, `related_count`.
- `search_misses`: anonymous counter (no user id) of searches with no exact result; max 5000 rows; purge after 90 days.
- Admin RPCs: `admin_list_misses`, `admin_add_synonym(term, like_term)`, `admin_dismiss_miss`, `admin_list_synonyms`.
- `voice_pick(p_candidates text[])` (013): index of the first of up to 5 spoken guesses that matches listings. Writes nothing.
- Web: services text box + extra categories + 1-tap chips (`SVC_CHIPS` in `web/app.js`) in the provider form;
  directory search uses the server; admin tab "जो खोजें नहीं मिलीं" (misses → approve synonym / dismiss).
- Android `DirectoryScreen.kt`: server search, header "आपने खोजा: … — आपके पास के N लोग (X किमी में)", exact section,
  "दूसरे मिलते-जुलते लोग" section, never-empty zero state, 🎤 voice (hi-IN, 5 guesses, "आपने बोला" + "फिर से बोलें"),
  radius ladder 15 → 25 → 50 → everywhere ("N किमी तक खोजें" button), trust strip "सबसे पास वाले पहले (कोई विज्ञापन नहीं)".

Decisions already made with the owner (do not re-open without asking):
1. Customer login stays as it is (login needed to see/reveal numbers).
2. No new `providers` table; extend `partners`.
3. No auto-learned synonyms; only suggestions + admin approval. Related ("दूसरे थ्रेशर वाले") is always shown.
4. Photos/R2 and WhatsApp OTP skipped for the pilot.

## 3. Operations
- **Keep-alive**: Supabase free pauses after ~7 days idle. `keepalive.yml` runs every 3 days and calls `get_invite('KEEPALIVE')`
  (returns `{"status":"invalid"}`, writes nothing). If the project ever shows "paused": Supabase dashboard → Restore, then
  run the workflow manually (Actions → Supabase keep-alive → Run workflow).
- Config changes in admin (categories/keywords) trigger a re-index of `search_tokens` automatically
  (`form_config_reindex` trigger). To force: `select public.reindex_search();`
- To add a synonym by hand: Admin → "जो खोजें नहीं मिलीं", or SQL `select admin_add_synonym('मकायी','मक्का');` (needs admin).
- Live form config has 29 categories (plumber, electrician, construction, borewell, jcb, tractor, transport, …). The Android
  app still has a fixed enum of 7 categories (`ServiceCategory`); listings in other categories are skipped by the Android
  list parser. If the owner wants those visible in the app, that is a separate task.

## 4. What is NOT done, and the trigger for each
Source: the Gemini-written guide `Kaamo_Search_Architecture_Guide.md` (owner attached it). Anything below is later work.

| # | Item | Why it waits | Start when (owner reports) |
|---|---|---|---|
| A | Synonym list admin screen (view / edit / delete; RPC `admin_list_synonyms` exists, no delete RPC yet) | Misses tab is enough for the pilot | The list grows past ~50 admin-added words |
| B | "Broad query" chips in search ("किस फसल के लिए? [मक्का][गेहूँ][सब]") | Needs real query data | After the pilot's misses show which words are ambiguous |
| C | Android 🔊 "सुनें" (TextToSpeech hi-IN) per card, 56 dp buttons, call button always in the same place | UX polish | Right after pilot feedback from real providers/customers |
| D | **Groq tagging** (`openai/gpt-oss-20b`): clean tags + 1-2 follow-up questions at registration | Not needed for 20-100 providers | >100 providers OR >1 h/week spent cleaning provider text |
| E | **Groq Whisper** (`whisper-large-v3-turbo`) voice backup | Android's own recogniser is free and enough to start | Real complaints that voice mis-hears |
| F | **Cloudflare `@cf/baai/bge-m3` + pgvector + `query_cache`** (meaning-based search) | Synonyms + typos cover the pilot | >500 providers OR >15% of searches have 0 exact result though matching providers exist |
| G | Self-learning synonyms from call-taps | Owner chose admin approval instead | Only if the owner changes his mind; never auto-insert without asking |
| H | Plan B: Gemini paid tier via UPI | Only a fallback | Cloudflare >7000 Neurons/day or free tier removed |
| I | WhatsApp OTP for providers without Truecaller | Pilot uses Truecaller + manual WhatsApp approval | >100 providers |
| J | Photos (R2 / WebP <40 KB) | Skipped by owner | Owner asks |
| K | Admin quota meters, `app_config` kill switches, growth/top-query analytics | Nothing to meter before AI exists | Together with D or F |
| L | PostGIS | Lat/lng is rounded to 2 decimals + haversine; fine for a tehsil | Only if distance queries get slow (>10k listings) |
| M | Anonymous customers (no login) | Owner decided login stays for the pilot | Owner asks |

### How to start D / F when the time comes (outline)
- D: Supabase Edge Function receives only `{ service_text }` (<=300 chars, phone-number regex scrubbed: `/\b[6-9]\d{9}\b/g`),
  calls Groq, returns tags + follow-up options; provider confirms with one tap; tags are appended to `services_text`/
  `search_tokens`. Never send name, phone, village or lat/lng to any AI.
- F: add `embedding halfvec(1024)` to `partners`, HNSW index; Edge Function embeds the query via Cloudflare with a
  1.5 s timeout and falls back silently to `search_partners` on timeout/429/5xx; cache query vectors in `query_cache`.
  Keep `search_partners` as the first layer; AI only runs when it returns 0 exact matches.

### Facts from the guide that are NOT verified (check before relying on them)
Groq free-plan limits and "ZDR on free plan"; some model names (e.g. `qwen/qwen3.8-27b`); Gemini UPI billing;
WhatsApp OTP price (₹0.115); Firebase claim. Verified earlier: Cloudflare Workers AI 10,000 Neurons/day (bge-m3 = 1,075
Neurons per 1M tokens); Supabase free = 50K MAU, 500 MB DB, 5 GB + 5 GB egress, 500K Edge Function calls, pause after
1 week idle, Pro $25.

## 5. Pilot checklist (owner)
1. Invite 20-30 real providers in the tehsil (admin → invites). Ask each to fill "और कौन-कौन से काम करते हैं?".
2. After 2-3 weeks open Admin → "जो खोजें नहीं मिलीं". Add synonyms for real misses.
3. Count calls (admin stats) and note: % of searches with no exact result, which words fail.
4. Bring those numbers to Claude; decide D vs F from the data, not from guesses.

## 6. Status log
- 2026-12-05: 012 applied live; Android + web phase 1 shipped (builds green at `cfbf6d9`).
- 2026-12-05: 013 applied live (voice_pick tested). Keep-alive workflow, radius ladder (15/25/50/everywhere), voice top-5 and
  provider 1-tap chips shipped. If an Android build fails, check `gh api repos/hariom2008h/Kaamo-app-/actions/runs` first.
- 2026-12-06: Bug report `Kaamo_Claude_Handoff_8ddec13.md` Batch 1 done on branch `fix/batch1-security-crash` (draft PR #1, Android CI green).
  Fixed: B-01 (bridge + geolocation origin check), B-02 (EncryptedSharedPreferences + migration), B-03, B-04 (single refresh,
  no anonKey fallback, only 4xx refresh answer logs out), B-05, B-06, B-09 (`014_fix_my_account.sql`, applied live; keeps live
  `name/email/phone` fields that migration 009 lacks). NOT changed: B-08 (Android mobile field only accepts 10 digits, so the
  reported failure cannot happen; pasted "+91 ..." is just rejected by the field). Batch 2 and 3 are waiting for the owner:
  Decision #1 (B-07 Option A/B), #2, #3, #4, #5 in the report. Needs a real-device test: login stays after update, GPS with
  "Approximate" only, call with no dialer.
- 2026-12-06 (later): Batch 2 + Batch 3 of the same report done on the same branch (PR #1, Android CI green at 7bfd80d).
  Batch 2: B-07 (Option A: unknown live categories show as `ServiceCategory.Other` with a readable name; Other is never offered
  for selection), B-10, B-11, B-12, B-13 (`015_fix_voice_pick.sql`, applied live), U-01 (Devanagari font is SELF-HOSTED in
  `web/fonts`, no Google Fonts call; declaration/phone notice follow the chosen language until the user picks one), U-02, U-03.
  Batch 3: U-04, U-05, U-06, U-07 (status badge only; `get_my_partner` already returned `status`, no DB change; no Pause button),
  U-08 (provider dialog shows only fields the list RPC returns: name, phone, category, place, status, joined),
  B-14 (merged `<queries>`; `autoVerify` NOT added yet, needs `web/.well-known/assetlinks.json` first).
  Still open / owner decisions: #2 remove "Phone verified account" badge?, #4 remove repeated EN|हिं header toggle?,
  #5 disable test-phone OTP before launch, RC/insurance in provider dialog needs a NEW read-only admin RPC,
  Pause button (U-07 option), assetlinks.json for autoVerify. Web changes were smoke-tested in a headless browser (demo mode)
  only; Android changes only by CI build. Please test on a phone before merging.

- 2026-12-06 (evening): PR #1 merged into main (8e7749e). Delete-account bug: old web code used `confirm()` which WebViews block, so the
  RPC was never called; fixed with an in-app sheet (server `delete_my_account` was always fine).
  Owner decisions done on branch `feat/owner-decisions`: "Phone verified account" badge removed (web + Android, only "Self-declared by provider"
  stays); header EN|हिं toggle removed from top bars (language switch now lives in the Account screen; the language-selection screen is unchanged);
  "Pause listing": migration `016_pause_listing.sql` (applied live) adds status `paused` + RPC `set_listing_paused(bool)` (only active<->paused),
  separate from admin `suspended` so a provider can never undo a suspension; web Account has Pause/Resume button, banner + admin labels added.
  Android has no account-listing UI for pause (account is the web page there), so no Kotlin change except badge removal.
  Still open: RC/insurance admin RPC (decision #4 not answered), assetlinks.json / autoVerify, test OTP removal before launch, phone testing.

- 2026-12-06 (night): Owner could not delete users from the Supabase dashboard ("this table is append-only"). Cause: only the
  `delete_my_account` RPC set `kaamo.erasing`. `017_erase_on_user_delete.sql` (applied live) adds a BEFORE DELETE trigger on `auth.users`
  that sets it, so dashboard deletes now work too (tested with rollback on all users). The in-app RPC itself was tested the same way and works.

- 2026-12-06 (night 2): Regression from B-09 fixed. `my_account()` now ALWAYS returns an object (role null for new users), and web
  `afterLogin()` treated any object as "already registered", so new users skipped the form. Now "registered" = `acc.role` is set.
  Returning user: "Welcome back" toast (web + Android) then directory; new user: profile -> intent -> form. Same check added in web boot.
  Rule for the future: never use `if (acc)` on my_account(); check `acc.role`.

- 2026-12-06 (night 3): Provider who signed up but never finished the listing form now continues the form after login (web + Android).
  `018_my_account_ever_listed.sql` (applied live) adds `ever_listed` to `my_account()` (any partners row, even removed), so a provider who
  deliberately removed the listing is NOT pushed back into the form.

- 2026-12-06 (night 4): Hindi search checked live (`search_partners` with Devanagari words works: प्लंबर, जेसीबी, बोरवेल, बिजली मिस्त्री, ट्रैक्टर...).
  `019_hindi_synonyms_more.sql` (applied live) adds ~45 more everyday words (नलसाज, मकान, ड्राइवर, मैकेनिक, एसी, ईंट, सरिया, कुआं...).
  Known limit: a query word with spaces between letters ("जे सी बी") is split into 3 words; admin can't add multi-word terms. Zero results for
  AC / brick / rebar are only because no such provider is listed yet (the never-empty "related" section still shows).

- 2026-12-06 (night 5): ALL real searches failed with HTTP 400 / SQLSTATE 21000 ("DELETE requires a WHERE clause"). Supabase loads the
  `safeupdate` guard for API sessions (role `authenticator`), and `search_partners()` had `delete from _sp_exp;` / `delete from _sp_hit;`
  without WHERE. It worked in the SQL editor (no safeupdate), so earlier tests passed. Fixed in `020_fix_search_safeupdate.sql` (applied live).
  The Android failure screen said "No internet" for any failure; now "Could not load results".
  RULE: every DELETE/UPDATE inside an API-callable function needs a WHERE clause (use `where true`). Test search through the real app, not only SQL editor.
  How the cause was found: edge_logs row -> `response.headers.proxy_status` = "PostgREST; error=21000".

- 2026-12-06 (night 6): Owner wants a professional look: NO emoji as icons anywhere. Android: mic is `KaamoIcons.Mic` (vector in
  `ui/components/KaamoIcons.kt`, because Mic is not in the core Material icon set), filter menu uses Check icon, active filter uses
  `RemovableChip` with Close icon, 📍 removed. Web: ✅/📍/← replaced by inline SVG (`.ic` class). Rule: use vector icons only, never emoji.

- 2026-12-07: Owner UX batch (all on branch `feat/ux-batch`, merged after CI):
  1) Pre-call sheet shows ONE language (app language) instead of EN + HI stacked.
  2+5) Settings (`AccountScreen.kt`): account card shows "Service provider / Customer" (+ listing status for providers), tapping the card edits details
  (providers; chevron), "Sign out" is inside the card and asks for confirmation; groups: Account, Privacy, Preferences (dark mode, App language),
  Help and legal (chevron rows), Grievance Officer (button text shortened so it no longer clips), "Delete account" last in a red-bordered box.
  3) Provider cards no longer show the masked phone or the "Self-declared by provider" chip (disclaimer lives in the one-line text above the list
  and in the pre-call sheet). Web card too.
  4) In-app status message: when the listing changes to active / rejected / suspended the provider sees a dialog ONCE (baseline stored locally:
  Android `AppPrefs.lastStatus`, web `kaamo.lastStatus`; baseline "pending" is stored at first open, cleared on sign out). No push, no Firebase
  (owner chose this; Firebase FCM is the later option if ever needed). Needs `AccountRepository.listingStatus()` (get_my_partner).
  6) Directory: the 3-dot menu is gone; a filter icon in the search bar opens a bottom sheet list; active filter shows as a removable chip.
  7) Results screen: short heading ("JCB · 3 near you"), one-line disclaimer, simple empty state with ONE button (widen radius).
  Not tested on a phone yet. Pause listing exists on web only (Android toggle hides the listing).

- 2026-12-07 (batch 2, branch `feat/ux-batch2`): small owner changes.
  1) Report sheet (`DirectoryScreen.kt`): reasons now have Hindi (HI map); choosing "Something else" shows a text box (3-500 chars, required);
  the text goes to `report_listing(p_details)` (already in DB). `onReport` now takes `details`.
  2) "Remove your listing?" dialog body was missing in HI; added. Scanned all Text/title/label literals: remaining English-only strings are in the
  OLD native onboarding screens (AuthScreen, RoleSelection, CustomerDetails, PartnerDetails/Consent/Declaration). They are not used by the real flow
  (onboarding runs in the WebView `app.html?flow=onboard`), so they were left untranslated on purpose.
  3) Web login: "Send OTP" is the primary button right under the terms line; Truecaller is a smaller outlined button under an "or" line; the long
  Truecaller disclaimer is removed everywhere (`tcNote` string deleted; Privacy Notice covers it).
  4) Web "Your name and place": name is always an editable field (Truecaller name pre-filled, email shown as a small line); the "Use my current
  location" button shows a spinner + "Finding your place..." while GPS/lookup runs (`.spin`, `.locbtn.busy` in styles.css).
  5) Android Settings: a CUSTOMER can tap the account card -> dialog to edit name + email (mobile shown read-only). New repo calls
  `AccountRepository.email()` (my_account) and `updateProfile()` (RPC `update_my_profile`, already in DB). Providers still edit via the web form.
  Not tested on a phone yet.

- 2026-12-07 (admin control, branch `feat/admin-control`, migration `021_admin_control.sql`, applied live):
  Admin console (`web/admin.js`) has new tabs. Group "Control": **Where Kaamo works** (areas), **Search settings**, **Announcement**, **Admins**;
  under People: **Customers** (read-only list). Categories on/off already existed (tab "Categories").
  AREAS: table `area_rules(kind S/D/T, code, enabled)` on LGD codes (`lgd_units`: S=state, D=district, T=tehsil). Most specific rule wins
  (tehsil > district > state), else global default `app_settings.areas_default` ('open' | 'closed'; 'closed' = pilot mode: only switched-on places work).
  Functions: `area_open(state,district,tehsil)`, `partner_area_open(village_code)`, admin RPCs `admin_area_tree/admin_set_area_rule/admin_list_area_rules`.
  ENFORCEMENT (important limit): the app does not know a CUSTOMER's tehsil (lgd_units has no coordinates), so a closed area is enforced on the
  PROVIDER side: (a) `search_partners` hides providers whose village is in a closed area, (b) trigger `guard_partner_area` on `partners` refuses a new
  listing / changed village in a closed area with error `area_closed` (web shows "Kaamo has not started in your area yet"). Providers with no
  village_code follow the global default. Nothing is deleted when an area is closed; reopening brings them back.
  SETTINGS: `app_settings` keys `search_default_radius_km`, `search_max_radius_km` (applied inside `search_partners`), `notice` {active, level info|warn, en, hi}.
  RPCs: `admin_get_settings`, `admin_set_setting` (validated whitelist), public `get_app_notice()` (anon + authenticated).
  ANNOUNCEMENT is shown on top of the directory: Android `DirectoryScreen(notice=...)` via `AccountRepository.appNotice()`, web `noticeHtml()`.
  ADMINS: `admin_list_admins/admin_add_admin/admin_remove_admin` on `admin_mobiles` (cannot remove yourself). Customers: `admin_list_customers`.
  Not done yet / ideas: block a single user, tehsil check for the customer (would need village coordinates), per-category announcement.
  Not tested on a phone. Tested: SQL (rules, default closed, search through a simulated session), admin UI in a headless browser (demo mode).

- 2026-12-07 (colour system, branch `feat/color-system`): ONE shade card, brand anchor Primary500 = #0A7061 (spec file "Kaamo Unified Light & Dark Color System").
  Android: new `ui/theme/KaamoColors.kt` (the object moved out of KaamoTheme.kt). Fixed primitives Primary50-900, Neutral0/50-900, Success/Warning/Error
  (+dark bg/text). Screen names follow the dark switch: `Page` (page bg), `Surface` (cards, search bar, bottom bar, sheets, dialogs), `Forest`/`Teal` (accent:
  Primary600 light, Primary300 dark), `Ink`, `Muted`, `Border`, `Soft`, `Tint`, `AvatarBg/Fg`, `NoticeBg/Text`, `WarnBg/Text`. `KaamoColors.White` is now PURE white
  (was "page background"; those places use `Page` or `Surface`). Brand CTA = `KaamoGradient` = Primary500; switch track = Primary500.
  Web: `web/styles.css` and `web/admin.css` use the same variables (`--primary-*`, `--neutral-*`, `--bg-page`, `--bg-card`, `--accent`, `--btn-primary`...).
  Dark: `html.dark` in styles.css (class set by `?dark=1` from the Android app), `prefers-color-scheme: dark` in admin.css (no admin switch).
  Only intentional leftover hex: Truecaller's own blue (#0087FF/#0070D6/#EAF4FF) on the Truecaller button (their brand rule). JS inline colours in app.js
  (language-page badge colours, #0D9488 in two inline styles) were NOT touched (scope was CSS files + Kotlin).
  Rule: never add a hex outside KaamoColors.kt / the :root block.

### Early closed-area notice (migration 022)
- `geo_units` now returns `open` per state/district/tehsil (same rule as `area_open`: tehsil > district > state > default).
- Web provider form (`web/app.js`): closed options show "— not available" / "— उपलब्ध नहीं" in the list; a warning card appears under the pickers with level wording (state / district / block) in EN or HI; "Use my current location" shows the same message; Continue is blocked while the place is closed (`geoClosed()`, `S.err.closed`). Only for providers (`S.role === "partner"`); customers are not blocked.
- The server trigger `guard_partner_area` is still the final check.
- Not phone-tested: close a state/district/block in admin, then open the provider form and use the picker and GPS.

## 7. Prompt to resume in a new chat
"Kaamo repo hariom2008h/Kaamo-app- ka `docs/SEARCH_ROADMAP.md` padho. Wahan se aage kaam karo: <jo karna hai, jaise 'pilot ke misses dekhkar Phase 2 plan karo'>."
