(() => {
"use strict";
const APP_NAME = "Kaamo";
const CFG = window.KAAMO_CONFIG || {};
const DEMO = !CFG.url || !CFG.anonKey || /[?&]demo\b/.test(location.search);
const VER = "v1.0_2026";
// Embed mode: the Android app opens this page inside a WebView (?embed=1) and hands over its sign-in
// through the KaamoAndroid bridge, so the service-provider form is one shared codebase.
const QS = new URLSearchParams(location.search);
const BR = QS.get("embed") === "1" && window.KaamoAndroid ? window.KaamoAndroid : null;
if (QS.get("dark") === "1") document.documentElement.classList.add("dark");
const ONB = !!(window.KaamoAndroid && QS.get("embed") === "1" && QS.get("flow") === "onboard"); // Android: the whole sign-up runs here, in Hindi/English
const bridge = (fn, ...a) => { try { return BR && typeof BR[fn] === "function" ? BR[fn](...a) : null; } catch(e){ return null; } };
const GRIEVANCE_EMAIL = "grievance@kaamo.com";

/* ---------------- storage helpers ---------------- */
const store = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k,v){ try { localStorage.setItem(k,v); } catch(e){} },
  del(k){ try { localStorage.removeItem(k); } catch(e){} },
};

/* ---------------- i18n ---------------- */
const DEFAULT_CFG = window.KAAMO_DEFAULT_CFG;
let CFG_LIVE = DEFAULT_CFG;
const cats = () => CFG_LIVE.categories.filter(c => c.enabled !== false);
const catBy = code => CFG_LIVE.categories.find(x => x.code === code);
const fstate = k => { const f = (CFG_LIVE.fields || {})[k] || {}; if (f.enabled === false) return "off"; return f.required ? "required" : "optional"; };
const flabel = (k, fallbackKey) => { const f = (CFG_LIVE.fields || {})[k] || {}; const v = S.lang === "hi" ? f.label_hi : f.label_en; return v || T[S.lang][fallbackKey]; };
const customFor = code => (CFG_LIVE.custom || []).filter(cf => cf.enabled !== false && (!cf.categories || cf.categories.includes("*") || cf.categories.includes(code)));
const subLabel = (code, en) => { const c = catBy(code); const s = c && (c.subs || []).find(x => x.en === en); return s ? (S.lang === "hi" ? s.hi : s.en) : en; };
const optLabel = (cf, en) => { const o = (cf.options || []).find(x => x.en === en); return o ? (S.lang === "hi" ? o.hi : o.en) : en; };
const cfLabel = cf => S.lang === "hi" ? (cf.label_hi || cf.label_en) : cf.label_en;

const T = {
  en: {
    tagline:"Find local help, fast", ask:"What work do you need?",
    chooseRole:"How will you use Kaamo?", roleCustomer:"I need work done", roleCustomerSub:"Find plumbers, borewell, JCB, workers near you",
    rolePartner:"I provide a service", rolePartnerSub:"List yourself or your machine and get calls",
    directoryOnly:"Kaamo is a directory only. We don't own, verify, insure or supervise any service provider, machine, operator or work.",
    pName:"What is your name?", pNameSub:"This is how customers will see you.", pWork:"What work do you do?", pWorkSub:"Pick your main work. You can add details below it.", pPlace:"Where do you work?", pPlaceSub:"Use your location to fill this in, or choose it from the list.", pMore:"A few more details", pMoreSub:"Optional details help customers choose you.", stepOf:"Step {a} of {b}", next:"Next",
    wSearch:"Search your work: JCB, plumber, borewell…", wAll:"All kinds of work", wBack:"Back to all work", wNone:"No work found. Try another word.", wChange:"Change", wPick:"Choose your work", wChosen:"Your work", wMore:"Search or choose from the list. You can add details after choosing.",
    editListing:"Edit my details", editTitle:"Edit your details", editSaved:"Your details have been updated.", editFail:"Could not load your details. Check your internet.", editNone:"You have not registered yet.",
    back:"Back", continue:"Continue", language:"Language",
    mobile:"Mobile number", tcBtn:"Continue with Truecaller", tcOr:"or use OTP", tcOr2:"or", tcFail:"Truecaller sign-in did not work. Please use OTP.", sendOtp:"Send OTP", enterOtp:"Enter the 6-digit OTP", verify:"Verify & continue", verifying:"Verifying…", resend:"Change number",
    email:"Email address", emailBad:"Enter a valid email address.", sendCode:"Send code", enterCode:"Enter the 6-digit code", codeSentTo:"Code sent to ", useEmail:"Use email instead", usePhone:"Use mobile number instead", custMobile:"Mobile number (optional for now)", custMobileNote:"Service providers may call you on this number. It is not verified yet.",
    otpSent:"OTP sent to +91 ", otpFail:"Could not send OTP. Try again.", otpBad:"Wrong or expired OTP.",
    demoNote:"Demo mode: any 6-digit code works.",
    agreeTerms:"I have read and agree to the Terms of Use and Privacy Notice.", terms:"Terms", privacy:"Privacy",
    yourName:"Your name", fromTc:"from Truecaller", myProfile:"My profile", emailLbl:"Email (optional)", editProfile:"Edit my details", saveBtn:"Save", notSet:"Not set", badEmail:"Enter a valid email or leave it empty.", yourArea:"Your area / city (optional)", finish:"Finish",
    homeVillage:"Home village / area", district:"District", category:"Service category", subs:"What do you do?",
    cevUse:"How will the machine be used?", cevOn:"On-site machine hire (excavation, demolition or loading at the worksite)", cevLow:"Low-bed trailer transport required (chain excavator)",
    serviceAreas:"Areas you serve", addArea:"Add", areaPh:"e.g. Hoshangabad Road", rate:"Indicative rate (optional)", ratePh:"e.g. ₹900 / hour", svc:"Other work you do (optional)", svcPh:"e.g. maize thresher, foundation digging", xcat:"More work types (optional)", xcatAdd:"Add", searchedFor:"You searched", peopleNear:"{n} people near you", withinKm:"within {k} km", exactHead:"Exact match", relatedHead:"Other similar providers", relatedSub:"Not the exact work, but similar", zeroTitle:"No one found for this yet", zeroBody:"We have noted your search. Try a simpler word like thresher or JCB.",
    useGps:"Use my work location (GPS)", gpsSet:"Work location saved (approx. 1 km)", gpsFail:"Could not get location. You can continue without it.",
    locUse:"Use my current location", locFinding:"Finding your place…", locDone:"We filled these from your location. Please check them.", locPart:"We could only fill part of it. Please pick the rest.", locFail:"Could not find your place. Please pick it from the lists.",
    locState:"State", areaNoState:"Kaamo is not available in your state yet.", areaNoDistrict:"Kaamo is not available in your district yet.", areaNoTehsil:"Kaamo is not available in your block yet.", areaNoSub:"You cannot list your work here right now. Please check again later.", locClosedTag:"not available", locDistrict:"District", locTehsil:"Tehsil", locVillage:"Village", locPickState:"Select state", locPickDistrict:"Select district", locPickTehsil:"Select tehsil",
    locSearch:"Type the village name (English or हिन्दी)", locNone:"No village found with this name in this tehsil.", locNotListed:"My village is not in the list", locBackToList:"Pick from the list instead",
    locChange:"Change", locOwnName:"Type your village name", locCredit:"Place lookup uses OpenStreetMap data (© OpenStreetMap contributors).", locLoading:"Loading…",
    gpsNote:"Only an approximate location (about 1 km) is stored and it is never shown to customers.",
    flagged:"Hauling sand, bricks, soil or other construction material is not allowed on Kaamo.",
    declTitle:"Your declaration", declAgree:"I make this declaration.", docs:"Documents", rc:"Vehicle RC number",
    insurance:"Insurance valid until (DD/MM/YYYY)", fitness:"Fitness certificate valid until (DD/MM/YYYY)", dateBad:"Enter a future date as DD/MM/YYYY.",
    noticeLang:"Notice language", phoneTitle:"Show my phone number?", phoneLead:"Customers can call you only if you allow it. You can change this any time.",
    phoneToggle:"Show my number to Kaamo customers", phoneConsent:"Done — open directory",
    search:"Search plumber, JCB, borewell…", all:"All", live:"Use my live location", liveOn:"Showing nearest first", liveNear:"Showing results near", liveNoName:"your current GPS position", liveStop:"Stop", liveFinding:"Finding your location…", liveHint:"Distances are approximate, in a straight line.", liveFail:"Location not available. Allow location access in your browser.",
    away:"km away", verifiedAcc:"Phone verified account", selfDecl:"Self-declared by provider", call:"Call", report:"Report",
    noResults:"No one found. Try another category or clear search.", noResultsFor:"Nothing found for", clearFilters:"Clear search and filters", loadFail:"Could not load the list. Check your internet and try again.", saving:"Saving…", resendIn:"Send again in", resendNow:"Send code again", tickToCall:"Tick the box above to enable the call button.", loading:"Loading…", langTitle:"Choose your language", profTitle:"Your name and place", profSub:"Tell us once. We will remember it.", intentTitle:"What do you want to do?", intentCust:"I need work done", intentCustSub:"Find plumbers, JCB, workers and more near you.", intentProv:"I do this work", intentProvSub:"List your service and get calls from people nearby.", offline:"No internet. Turn on mobile data or Wi-Fi and try again.", retry:"Try again", pendTitle:"We have your details", pendBody:"We will check your listing and may call you on your mobile number. It will show in search once approved.", pendOk:"OK, go to the app", bPending:"Your listing is under review. It will show in search after approval.", bRejected:"Your listing was not approved. Edit your details and send again.", bSuspended:"Your listing is suspended. Contact us if this is a mistake.", bPaused:"Your listing is paused. Open Account to resume it.",
    precallTitle:"Before you call", precall:"You are speaking directly with the service provider. Kaamo does not verify the person, machine, licence, insurance or skill. Please check these yourself and agree the price before any work begins.",
    precallCheck:"I understand and will check the provider, documents and site safety myself.", callNow:"Call now", cancel:"Cancel",
    signIn:"Please sign in to call.", rateLimited:"You have reached the call limit. Try again later.", unavailable:"This listing is no longer available.", netErr:"Network problem. Try again.",
    closeLbl:"Close", reportTitle:"Report this listing", r_stolen_or_illegal:"Stolen or illegal vehicle", r_fake:"Fake or fraudulent listing", r_unsafe_use:"Unsafe or prohibited use", r_wrong_info:"Wrong information", r_other:"Something else",
    details:"Details (optional)", submit:"Submit", reported:"Thank you. We will review this report.",
    account:"Account", yourPhone:"Show my number to customers", lastChange:"Last changed: ", removeListing:"Remove my listing", removeAsk:"Remove your listing? You can register again later.", removed:"Your listing has been removed.",
    welcomeBack:"Welcome back", nAppr:"Your listing is approved", nApprB:"Your listing is now live and shows in search.", nRej:"Your listing was not approved", nRejB:"Please edit your details and send them again.", nSusp:"Your listing is paused by Kaamo", nSuspB:"Your listing does not show in search. Contact us if this is a mistake.", ok:"OK", signOut:"Sign out", haveAccount:"Already registered? Sign in", noAccount:"No account found for this login. Please choose how you want to use Kaamo.", listingStatus:"Listing status", stPending:"Under review", stActive:"Live", stSuspended:"Suspended by Kaamo", stPaused:"Paused by you", pauseListing:"Pause listing", resumeListing:"Resume listing", pauseNote:"While paused, you will not show in search. You can resume anytime.", pausedOk:"Listing paused.", resumedOk:"Listing is live again.", pauseFail:"Could not change the listing. Please try again.", stRejected:"Not approved", deleteAcc:"Delete my account", deleteAsk:"Delete your account permanently? Your profile, listing and history will be erased and this cannot be undone.", deleted:"Your account has been deleted.", deleteFail:"Could not delete the account. Please try again.", deleteNote:"Erases your profile, listing and history from Kaamo.", help:"Help & legal", grievance:"Grievance Officer", grievanceSla:"We acknowledge every complaint within 24 hours and aim to resolve it within 15 days.",
    directory:"Directory", myListing:"Your listing", saved:"Saved.", fail:"Something went wrong. Try again.",
    policyTitle:"Our terms have changed", policyAnnual:"Yearly reminder: please review our Terms of Use, Privacy Notice and Listing & Safety Rules.", policyNew:"We have updated our Terms of Use, Privacy Notice or Rules. Please review the changes.", policyWhat:"What changed", policyAgree:"I have read and agree to the updated Terms of Use, Privacy Notice and Listing & Safety Rules.", policyAccept:"Accept and continue",
    inviteBanner:"You have been invited to list on Kaamo", inviteInvalid:"This invite link is not valid or has expired.", inviteMobile:"This invite is for a different mobile number.", inviteRequired:"Listing is by invitation only right now.", yes:"Yes", no:"No", pickOne:"Select…",
    required:"Please fill this in.", mobileBad:"Enter a valid 10-digit mobile number.", tick:"Please tick to continue.",
  },
  hi: {
    tagline:"अपने पास मदद, तुरंत", ask:"आपको क्या काम है?",
    chooseRole:"आप Kaamo कैसे इस्तेमाल करेंगे?", roleCustomer:"मुझे काम करवाना है", roleCustomerSub:"अपने पास प्लंबर, बोरवेल, JCB, मज़दूर खोजें",
    rolePartner:"मैं सेवा देता/देती हूँ", rolePartnerSub:"खुद को या अपनी मशीन को लिस्ट करें और कॉल पाएँ",
    directoryOnly:"Kaamo केवल एक डायरेक्टरी है। हम किसी सेवा देने वाले, मशीन, ऑपरेटर या काम के मालिक नहीं हैं, और न ही उनकी जाँच, बीमा या निगरानी करते हैं।",
    pName:"आपका नाम क्या है?", pNameSub:"ग्राहकों को आप इसी नाम से दिखेंगे।", pWork:"आप कौन सा काम करते हैं?", pWorkSub:"अपना मुख्य काम चुनें। नीचे और जानकारी जोड़ सकते हैं।", pPlace:"आप कहाँ काम करते हैं?", pPlaceSub:"अपनी लोकेशन से अपने आप भरें, या सूची से चुनें।", pMore:"कुछ और जानकारी", pMoreSub:"थोड़ी जानकारी से ग्राहकों को आपको चुनना आसान होता है।", stepOf:"भाग {a} / {b}", next:"आगे",
    wSearch:"अपना काम खोजें: जेसीबी, नल, बोरवेल…", wAll:"सभी तरह के काम", wBack:"सभी काम पर वापस", wNone:"कोई काम नहीं मिला। दूसरा शब्द लिखें।", wChange:"बदलें", wPick:"अपना काम चुनें", wChosen:"आपका काम", wMore:"खोजें या सूची से चुनें। चुनने के बाद और जानकारी जोड़ सकते हैं।",
    editListing:"मेरी जानकारी बदलें", editTitle:"अपनी जानकारी बदलें", editSaved:"आपकी जानकारी अपडेट हो गई।", editFail:"जानकारी नहीं मिल सकी। इंटरनेट देखें।", editNone:"आपने अभी रजिस्टर नहीं किया है।",
    back:"वापस", continue:"आगे बढ़ें", language:"भाषा",
    mobile:"मोबाइल नंबर", tcBtn:"Truecaller से जारी रखें", tcOr:"या OTP से", tcOr2:"या", tcFail:"Truecaller से साइन-इन नहीं हुआ। कृपया OTP इस्तेमाल करें।", sendOtp:"OTP भेजें", enterOtp:"6 अंकों का OTP डालें", verify:"जाँचें और आगे बढ़ें", verifying:"जाँच हो रही है…", resend:"नंबर बदलें",
    email:"ईमेल पता", emailBad:"सही ईमेल पता डालें।", sendCode:"कोड भेजें", enterCode:"6 अंकों का कोड डालें", codeSentTo:"कोड भेजा गया: ", useEmail:"ईमेल से लॉगिन करें", usePhone:"मोबाइल नंबर से लॉगिन करें", custMobile:"मोबाइल नंबर (अभी वैकल्पिक)", custMobileNote:"सेवा देने वाले इस नंबर पर आपसे बात कर सकते हैं। यह अभी सत्यापित नहीं है।",
    otpSent:"OTP भेजा गया: +91 ", otpFail:"OTP नहीं भेज पाए। फिर कोशिश करें।", otpBad:"OTP गलत है या समाप्त हो गया।",
    demoNote:"डेमो मोड: कोई भी 6 अंकों का कोड चलेगा।",
    agreeTerms:"मैंने उपयोग की शर्तें और गोपनीयता सूचना पढ़ ली हैं और सहमत हूँ।", terms:"शर्तें", privacy:"गोपनीयता",
    yourName:"आपका नाम", fromTc:"Truecaller से", myProfile:"मेरी प्रोफ़ाइल", emailLbl:"ईमेल (वैकल्पिक)", editProfile:"मेरी जानकारी बदलें", saveBtn:"सेव करें", notSet:"भरा नहीं है", badEmail:"सही ईमेल लिखें या खाली छोड़ दें।", yourArea:"आपका इलाका / शहर (वैकल्पिक)", finish:"पूरा करें",
    homeVillage:"गाँव / इलाका", district:"ज़िला", category:"सेवा की श्रेणी", subs:"आप क्या काम करते हैं?",
    cevUse:"मशीन का उपयोग कैसे होगा?", cevOn:"साइट पर मशीन किराये पर (खुदाई, तोड़फोड़ या लोडिंग)", cevLow:"लो-बेड ट्रेलर से ढुलाई चाहिए (चेन एक्सकेवेटर)",
    serviceAreas:"आप किन इलाकों में सेवा देते हैं", addArea:"जोड़ें", areaPh:"जैसे होशंगाबाद रोड", rate:"अनुमानित दाम (वैकल्पिक)", ratePh:"जैसे ₹900 / घंटा", svc:"और कौन-कौन से काम करते हैं? (वैकल्पिक)", svcPh:"जैसे मक्का थ्रेशर, नींव की खुदाई", xcat:"और काम के प्रकार (वैकल्पिक)", xcatAdd:"जोड़ें", searchedFor:"आपने खोजा", peopleNear:"आपके पास के {n} लोग", withinKm:"{k} किमी में", exactHead:"ठीक यही काम", relatedHead:"दूसरे मिलते-जुलते लोग", relatedSub:"ठीक वही काम नहीं, पर मिलता-जुलता काम करते हैं", zeroTitle:"अभी इसके लिए कोई नहीं मिला", zeroBody:"हमने आपकी खोज नोट कर ली है। थ्रेशर या JCB जैसा आसान शब्द आज़माएँ।",
    useGps:"मेरी काम की जगह (GPS) लें", gpsSet:"काम की जगह सेव हुई (लगभग 1 किमी)", gpsFail:"लोकेशन नहीं मिली। आप बिना इसके आगे बढ़ सकते हैं।",
    locUse:"मेरी मौजूदा जगह लें", locFinding:"आपकी जगह खोज रहे हैं…", locDone:"हमने आपकी जगह से ये भर दिए हैं। कृपया जाँच लें।", locPart:"कुछ ही भर पाए। बाकी कृपया चुन लें।", locFail:"आपकी जगह नहीं मिली। कृपया सूची से चुनें।",
    locState:"राज्य", areaNoState:"आपके राज्य में अभी सेवाएं उपलब्ध नहीं हैं।", areaNoDistrict:"आपके ज़िले में अभी सेवाएं उपलब्ध नहीं हैं।", areaNoTehsil:"आपके ब्लॉक में अभी सेवाएं उपलब्ध नहीं हैं।", areaNoSub:"अभी यहाँ आप अपना काम लिस्ट नहीं कर सकते। कुछ समय बाद फिर देखें।", locClosedTag:"उपलब्ध नहीं", locDistrict:"ज़िला", locTehsil:"तहसील", locVillage:"गाँव", locPickState:"राज्य चुनें", locPickDistrict:"ज़िला चुनें", locPickTehsil:"तहसील चुनें",
    locSearch:"गाँव का नाम लिखें (हिन्दी या English)", locNone:"इस तहसील में इस नाम का गाँव नहीं मिला।", locNotListed:"मेरा गाँव सूची में नहीं है", locBackToList:"सूची से चुनें",
    locChange:"बदलें", locOwnName:"अपने गाँव का नाम लिखें", locCredit:"जगह की खोज में OpenStreetMap का डेटा इस्तेमाल होता है (© OpenStreetMap contributors)।", locLoading:"लोड हो रहा है…",
    gpsNote:"केवल अनुमानित लोकेशन (लगभग 1 किमी) सेव होती है और ग्राहकों को कभी नहीं दिखती।",
    flagged:"रेत, ईंट, मिट्टी या अन्य निर्माण सामग्री की ढुलाई Kaamo पर मना है।",
    declTitle:"आपकी घोषणा", declAgree:"मैं यह घोषणा करता/करती हूँ।", docs:"दस्तावेज़", rc:"वाहन RC नंबर",
    insurance:"बीमा कब तक वैध (DD/MM/YYYY)", fitness:"फिटनेस सर्टिफिकेट कब तक वैध (DD/MM/YYYY)", dateBad:"भविष्य की तारीख DD/MM/YYYY में डालें।",
    noticeLang:"सूचना की भाषा", phoneTitle:"फ़ोन नंबर दिखाएँ?", phoneLead:"ग्राहक आपको तभी कॉल कर पाएँगे जब आप अनुमति देंगे। इसे कभी भी बदल सकते हैं।",
    phoneToggle:"मेरा नंबर Kaamo के ग्राहकों को दिखाएँ", phoneConsent:"हो गया — डायरेक्टरी खोलें",
    search:"प्लंबर, JCB, बोरवेल खोजें…", all:"सभी", live:"मेरी लाइव लोकेशन लें", liveOn:"सबसे पास वाले पहले", liveNear:"इस जगह के पास के नतीजे दिख रहे हैं", liveNoName:"आपकी मौजूदा GPS लोकेशन", liveStop:"बंद करें", liveFinding:"आपकी लोकेशन ढूँढ रहे हैं…", liveHint:"दूरी अनुमानित है, सीधी रेखा में।", liveFail:"लोकेशन नहीं मिली। ब्राउज़र में लोकेशन की अनुमति दें।",
    away:"किमी दूर", verifiedAcc:"फ़ोन सत्यापित अकाउंट", selfDecl:"सेवा देने वाले की स्वयं-घोषणा", call:"कॉल करें", report:"रिपोर्ट",
    noResults:"कोई नहीं मिला। दूसरी श्रेणी चुनें या खोज साफ़ करें।", noResultsFor:"इसके लिए कुछ नहीं मिला:", clearFilters:"खोज और फ़िल्टर साफ़ करें", loadFail:"सूची लोड नहीं हो पाई। इंटरनेट जाँचकर फिर कोशिश करें।", saving:"सेव हो रहा है…", resendIn:"दोबारा भेजें:", resendNow:"कोड दोबारा भेजें", tickToCall:"कॉल बटन चालू करने के लिए ऊपर वाले डिब्बे पर टिक करें।", loading:"लोड हो रहा है…", langTitle:"अपनी भाषा चुनें", profTitle:"आपका नाम और जगह", profSub:"बस एक बार बताइए। हम याद रखेंगे।", intentTitle:"आप क्या करना चाहते हैं?", intentCust:"मुझे काम करवाना है", intentCustSub:"प्लंबर, JCB, मज़दूर और बहुत कुछ अपने पास ढूँढें।", intentProv:"मैं यह काम करता हूँ", intentProvSub:"अपनी सेवा लिस्ट करें और पास के लोगों के फ़ोन पाएँ।", offline:"इंटरनेट बंद है। मोबाइल डेटा या वाई-फ़ाई चालू करके फिर कोशिश करें।", retry:"फिर कोशिश करें", pendTitle:"आपकी जानकारी हमें मिल गई", pendBody:"हम आपकी लिस्टिंग की जाँच करेंगे और ज़रूरत हो तो आपके मोबाइल नंबर पर फ़ोन करेंगे। मंज़ूरी के बाद यह खोज में दिखेगी।", pendOk:"ठीक है, ऐप खोलें", bPending:"आपकी लिस्टिंग की जाँच चल रही है। मंज़ूरी के बाद यह खोज में दिखेगी।", bRejected:"आपकी लिस्टिंग मंज़ूर नहीं हुई। अपनी जानकारी सुधारकर फिर भेजें।", bSuspended:"Kaamo ने आपकी लिस्टिंग रोकी है। गलती लगे तो हमसे संपर्क करें।", bPaused:"आपने लिस्टिंग रोकी हुई है। चालू करने के लिए अकाउंट खोलें।",
    precallTitle:"कॉल से पहले", precall:"आप सीधे सेवा देने वाले से बात कर रहे हैं। Kaamo किसी व्यक्ति, मशीन, लाइसेंस, बीमा या हुनर की जाँच नहीं करता। काम शुरू करने से पहले इन्हें खुद जाँच लें और दाम पहले तय कर लें।",
    precallCheck:"मैं समझता/समझती हूँ और सेवा देने वाले, दस्तावेज़ व साइट की सुरक्षा खुद जाँचूँगा/जाँचूँगी।", callNow:"अभी कॉल करें", cancel:"रद्द करें",
    signIn:"कॉल करने के लिए साइन इन करें।", rateLimited:"कॉल की सीमा पूरी हो गई। बाद में कोशिश करें।", unavailable:"यह लिस्टिंग अब उपलब्ध नहीं है।", netErr:"नेटवर्क में दिक्कत। फिर कोशिश करें।",
    closeLbl:"बंद करें", reportTitle:"इस लिस्टिंग की रिपोर्ट करें", r_stolen_or_illegal:"चोरी या अवैध वाहन", r_fake:"नकली या धोखाधड़ी वाली लिस्टिंग", r_unsafe_use:"असुरक्षित या प्रतिबंधित उपयोग", r_wrong_info:"गलत जानकारी", r_other:"कुछ और",
    details:"विवरण (वैकल्पिक)", submit:"भेजें", reported:"धन्यवाद। हम इस रिपोर्ट की जाँच करेंगे।",
    account:"अकाउंट", yourPhone:"ग्राहकों को मेरा नंबर दिखाएँ", lastChange:"आख़िरी बदलाव: ", removeListing:"मेरी लिस्टिंग हटाएँ", removeAsk:"अपनी लिस्टिंग हटाएँ? आप बाद में फिर रजिस्टर कर सकते हैं।", removed:"आपकी लिस्टिंग हटा दी गई है।",
    welcomeBack:"वापसी पर स्वागत है", nAppr:"आपकी लिस्टिंग मंज़ूर हो गई", nApprB:"आपकी लिस्टिंग अब चालू है और सर्च में दिख रही है।", nRej:"आपकी लिस्टिंग मंज़ूर नहीं हुई", nRejB:"कृपया अपनी जानकारी सुधारकर दोबारा भेजें।", nSusp:"Kaamo ने आपकी लिस्टिंग रोकी है", nSuspB:"आपकी लिस्टिंग सर्च में नहीं दिख रही। गलती लगे तो हमसे संपर्क करें।", ok:"ठीक है", signOut:"साइन आउट", haveAccount:"पहले से रजिस्टर्ड हैं? साइन इन करें", noAccount:"इस लॉगिन से कोई अकाउंट नहीं मिला। कृपया चुनें कि आप Kaamo कैसे इस्तेमाल करेंगे।", listingStatus:"लिस्टिंग की स्थिति", stPending:"जाँच में है", stActive:"चालू है", stSuspended:"Kaamo ने रोकी है", stPaused:"आपने रोकी है", pauseListing:"लिस्टिंग रोकें", resumeListing:"लिस्टिंग फिर चालू करें", pauseNote:"रोकने पर आप सर्च में नहीं दिखेंगे। जब चाहें दोबारा चालू कर सकते हैं।", pausedOk:"लिस्टिंग रोक दी गई।", resumedOk:"लिस्टिंग फिर चालू हो गई।", pauseFail:"लिस्टिंग बदली नहीं जा सकी। कृपया दोबारा कोशिश करें।", stRejected:"मंज़ूर नहीं हुई", deleteAcc:"मेरा अकाउंट डिलीट करें", deleteAsk:"अपना अकाउंट हमेशा के लिए डिलीट करें? आपकी प्रोफ़ाइल, लिस्टिंग और इतिहास मिट जाएँगे और यह वापस नहीं हो सकेगा।", deleted:"आपका अकाउंट डिलीट हो गया है।", deleteFail:"अकाउंट डिलीट नहीं हो सका। कृपया दोबारा कोशिश करें।", deleteNote:"आपकी प्रोफ़ाइल, लिस्टिंग और इतिहास Kaamo से मिटा देता है।", help:"सहायता और कानूनी", grievance:"शिकायत अधिकारी", grievanceSla:"हम हर शिकायत की 24 घंटे में पावती देते हैं और 15 दिनों में निपटाने का लक्ष्य रखते हैं।",
    directory:"डायरेक्टरी", myListing:"आपकी लिस्टिंग", saved:"सेव हो गया।", fail:"कुछ गड़बड़ हुई। फिर कोशिश करें।",
    policyTitle:"हमारी शर्तें बदली हैं", policyAnnual:"सालाना याद-दिहानी: कृपया हमारी उपयोग की शर्तें, गोपनीयता सूचना और लिस्टिंग व सुरक्षा नियम एक बार देख लें।", policyNew:"हमने उपयोग की शर्तें, गोपनीयता सूचना या नियम अपडेट किए हैं। कृपया बदलाव देखें।", policyWhat:"क्या बदला", policyAgree:"मैंने अपडेट की गई उपयोग की शर्तें, गोपनीयता सूचना और लिस्टिंग व सुरक्षा नियम पढ़ लिए हैं और सहमत हूँ।", policyAccept:"स्वीकार करें और आगे बढ़ें",
    inviteBanner:"आपको Kaamo पर लिस्ट होने का न्योता मिला है", inviteInvalid:"यह इनवाइट लिंक सही नहीं है या समाप्त हो गया है।", inviteMobile:"यह इनवाइट किसी दूसरे मोबाइल नंबर के लिए है।", inviteRequired:"अभी लिस्टिंग केवल इनवाइट से होती है।", yes:"हाँ", no:"नहीं", pickOne:"चुनें…",
    required:"कृपया यह भरें।", mobileBad:"सही 10 अंकों का मोबाइल नंबर डालें।", tick:"आगे बढ़ने के लिए टिक करें।",
  },
};

const DECL = {
  en: {
    intro:"I confirm that the details and documents I submitted are accurate and current.",
    tractor:"I will use and list my tractor only for lawful farm work (tillage, sowing, harvesting, threshing). I will not carry sand, bricks, earth or other construction material for hire through Kaamo.",
    jcb:"My machine has a valid RTO fitness certificate where required, and every operator holds a valid licence.",
    transport:"My vehicle is registered, permitted and insured for goods carriage, and every driver holds a valid licence.",
    borewell:"My borewell machine and operators follow the applicable rules, and I hold any permission required where I work.",
    other:"I work independently and I am responsible for my own work.",
    dir:"I understand Kaamo is only a digital directory. It does not guarantee any machine's fitness or the quality of any work.",
    resp:"I am personally responsible for any accident, fine or challan, and I will keep Kaamo harmless from related claims.",
    valid:"I will keep my documents valid. My listing is hidden automatically when a document expires, and Kaamo may suspend or remove it if information is false or a prohibited use is detected.",
    phone:"We collect your name, mobile number, village or area and service category to create and display your service-provider listing. If you turn on \"Show my number\", your mobile number will be visible to Kaamo customers, who may contact you directly by phone. Kaamo does not arrange or guarantee any resulting hire. You can turn off phone visibility or remove your listing in your account at any time. This stops new Kaamo disclosures but cannot retrieve information already copied by third parties.",
  },
  hi: {
    intro:"मैं पुष्टि करता/करती हूँ कि मेरे द्वारा दिए गए सभी विवरण और दस्तावेज़ सही और वैध हैं।",
    tractor:"मैं अपने ट्रैक्टर का उपयोग और लिस्टिंग केवल खेती के कामों (जुताई, बुआई, कटाई, थ्रेशिंग) के लिए करूँगा/करूँगी। Kaamo के माध्यम से किराये पर रेत, बजरी, ईंट, मिट्टी या अन्य निर्माण सामग्री नहीं ढोऊँगा/ढोऊँगी।",
    jcb:"मेरी मशीन का RTO फिटनेस सर्टिफिकेट (जहाँ आवश्यक हो) वैध है और हर ऑपरेटर के पास वैध लाइसेंस है।",
    transport:"मेरा वाहन माल ढुलाई के लिए पंजीकृत, परमिट-युक्त और बीमा-युक्त है, और हर ड्राइवर के पास वैध लाइसेंस है।",
    borewell:"मेरी बोरवेल मशीन और ऑपरेटर पर लागू नियम लागू हैं और जहाँ अनुमति ज़रूरी है वहाँ मेरे पास वह अनुमति है।",
    other:"मैं स्वतंत्र रूप से काम करता/करती हूँ और अपने काम के लिए स्वयं ज़िम्मेदार हूँ।",
    dir:"मैं समझता/समझती हूँ कि Kaamo केवल एक डिजिटल डायरेक्टरी है। वह किसी मशीन की फिटनेस या काम की गुणवत्ता की गारंटी नहीं देता।",
    resp:"किसी भी हादसे, जुर्माने या चालान के लिए मैं स्वयं ज़िम्मेदार रहूँगा/रहूँगी और Kaamo को संबंधित दावों से मुक्त रखूँगा/रखूँगी।",
    valid:"मैं अपने दस्तावेज़ वैध रखूँगा/रखूँगी। समाप्त हो चुके दस्तावेज़ों पर मेरी लिस्टिंग अपने-आप छिप जाएगी, और जानकारी गलत पाए जाने या प्रतिबंधित उपयोग मिलने पर Kaamo लिस्टिंग निलंबित या हटा सकता है।",
    phone:"हम आपकी सेवा देने वाले की लिस्टिंग बनाने और दिखाने के लिए आपका नाम, मोबाइल नंबर, गाँव/इलाका और सेवा की श्रेणी लेते हैं। यदि आप \"मेरा नंबर दिखाएँ\" चालू करते हैं, तो आपका मोबाइल नंबर Kaamo के ग्राहकों को दिखेगा और वे आपको सीधे फ़ोन कर सकते हैं। Kaamo किसी भी किराये की व्यवस्था नहीं करता और न ही उसकी गारंटी देता है। आप कभी भी अपने अकाउंट में फ़ोन नंबर दिखाना बंद कर सकते हैं या अपनी लिस्टिंग हटा सकते हैं। इससे Kaamo द्वारा आगे का प्रदर्शन रुक जाएगा, लेकिन जो जानकारी तीसरे पक्ष पहले ही कॉपी कर चुके हैं उसे वापस नहीं लिया जा सकता।",
  },
};
const declFor = (cat, lang) => {
  const d = DECL[lang];
  const cc = catBy(cat);
  const specific = {tractor:d.tractor, jcb:d.jcb, transport:d.transport, borewell:d.borewell}[cat] || (cc && cc.vehicle ? d.transport : d.other);
  return [d.intro, specific, d.dir, d.resp, d.valid];
};

const PROHIBITED = new Set(["sand","bajri","bajari","mitti","eent","int","brick","bricks","cement","mining","रेत","बजरी","मिट्टी","ईंट"]);
const flagged = s => (s || "").toLowerCase().split(/[^\p{L}\p{M}]+/u).some(w => PROHIBITED.has(w));

/* ---------------- state ---------------- */
const S = {
  lang: (BR && ["hi","en"].includes(QS.get("lang")) ? QS.get("lang") : null) || store.get("kaamo.lang") || "hi",
  screen: "splash",
  role: store.get("kaamo.role") || null,
  pstep: 0, catSet: false, wq: "", wopen: "", mobile: "", authMode: "phone", email: "", cmobile: "", otpStage: false, otpBusy: false, termsOk: false, err: {},
  // registration
  name:"", area:"", village:"", district:"", tehsil:"", stateName:"", vcode:null, vfree:false, vq:"", geo:{states:[], districts:[], tehsils:[], villages:[], sc:0, dc:0, tc:0, loading:false, off:false, msg:"", busy:false}, cat:"plumber", subs:[], cev:"on_site", areas:[], rate:"", lat:null, lng:null, gpsMsg:"", xcats:[], svc:"", sr:null, srBusy:false,
  extra:{}, invite:null, policy:null, afterPolicy:null, policyOk:false,
  rc:"", insurance:"", fitnessDate:"", declOk:false, noticeLang:"hi", phonePublic:false, lastChange:null,
  // directory
  partners:[], loading:false, q:"", filter:"all", userLoc:null, locMsg:"", locLabel:"", reloadKey:0,
};
S.noticeLang = S.lang;       // the declaration / phone notice start in the language the user chose
S.noticeTouched = false;     // becomes true when the user picks a notice language on its own
const t = k => T[S.lang][k] ?? k;
const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function toast(msg){
  if (api._netAt && Date.now() - api._netAt < 4000) msg = t("offline"); // a failed request just now means no internet, not "something went wrong"
  const el = $("#toast"); el.textContent = msg; el.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 3200);
}

/* ---------------- Supabase client (fetch-based) ---------------- */
const api = {
  session: null,
  load(){
    try { this.session = JSON.parse((BR ? bridge("getSession") : null) || store.get("kaamo.session") || "null"); } catch(e){ this.session = null; }
  },
  save(body){
    try {
      const j = typeof body === "string" ? JSON.parse(body) : body;
      if (!j.access_token) return false;
      this.session = { access_token:j.access_token, refresh_token:j.refresh_token };
      store.set("kaamo.session", JSON.stringify(this.session));
      bridge("saveSession", JSON.stringify(this.session)); // keep the app's copy in step: refresh tokens rotate
      return true;
    } catch(e){ return false; }
  },
  clear(){ this.session = null; store.del("kaamo.session"); store.del("kaamo.lastStatus"); bridge("clearSession"); },
  get signedIn(){ return !!(this.session && this.session.access_token); },
  async raw(path, body, bearer){
    const headers = { "apikey":CFG.anonKey, "Content-Type":"application/json", "Authorization":"Bearer " + (bearer || CFG.anonKey) };
    try {
      const r = await fetch(CFG.url + path, { method:"POST", headers, body: JSON.stringify(body || {}) });
      const text = await r.text();
      let json = null; try { json = text ? JSON.parse(text) : null; } catch(e){}
      return { ok:r.ok, code:r.status, json };
    } catch(e){ this._netAt = Date.now(); return { ok:false, code:-1, json:null }; }
  },
  auth(p, body){ return this.raw("/auth/v1" + p, body); },
  // One refresh at a time: the refresh token rotates, so two parallel refreshes would make the second fail and log the user out.
  refresh(){
    if (!this.session || !this.session.refresh_token) return Promise.resolve(false);
    if (this._rf) return this._rf;
    const used = this.session.refresh_token;
    this._net = false;
    this._rf = (async () => {
      const r = await this.raw("/auth/v1/token?grant_type=refresh_token", { refresh_token:used });
      if (r.ok && this.save(r.json)) return true;
      if (r.code === -1 || r.code >= 500) { this._net = true; return false; } // offline or server hiccup: keep the session
      this.load(); // another tab may already have rotated it
      return !!(this.session && this.session.refresh_token && this.session.refresh_token !== used);
    })().finally(() => { this._rf = null; });
    return this._rf;
  },
  async rpc(fn, args){
    if (!this.signedIn) return { ok:false, code:401, json:null };
    let r = await this.raw("/rest/v1/rpc/" + fn, args, this.session.access_token);
    if (r.code === 401 && await this.refresh()) r = await this.raw("/rest/v1/rpc/" + fn, args, this.session.access_token);
    if (r.code === 401 && !this._net) this.clear();
    return r;
  },
};

/* ---------------- repositories (live + demo) ---------------- */
const DEMO_PARTNERS = [
  {id:"d1", full_name:"Ramesh Yadav", service_category:"jcb", sub_categories:["Excavation","Loading"], village:"Misrod", district:"Bhopal", distance_km:5, masked_phone:"98•••••012", phone_verified:true, indicative_rate:"₹1,100 / hour"},
  {id:"d2", full_name:"Mohan Sahu", service_category:"borewell", sub_categories:["Borewell drilling"], village:"Bairagarh", district:"Bhopal", distance_km:4, masked_phone:"97•••••345", phone_verified:true, indicative_rate:"₹90 / ft"},
  {id:"d3", full_name:"Sunil Verma", service_category:"plumber", sub_categories:["Leak repair","Bathroom fitting"], village:"Arera Colony", district:"Bhopal", distance_km:3, masked_phone:"96•••••678", phone_verified:true, indicative_rate:"₹400 / visit"},
  {id:"d4", full_name:"Imran Khan", service_category:"electrician", sub_categories:["House wiring"], village:"Kolar Road", district:"Bhopal", distance_km:8, masked_phone:"99•••••210", phone_verified:false, indicative_rate:null},
  {id:"d5", full_name:"Bhura Singh", service_category:"tractor", sub_categories:["Trolley","Cultivator"], village:"Berasia", district:"Bhopal", distance_km:32, masked_phone:"94•••••774", phone_verified:true, indicative_rate:"₹700 / hour"},
  {id:"d6", full_name:"Dinesh Kushwaha", service_category:"construction", sub_categories:["Mason (mistri)","Tiles"], village:"Ashoka Garden", district:"Bhopal", distance_km:6, masked_phone:"93•••••905", phone_verified:true, indicative_rate:"₹800 / day"},
  {id:"d7", full_name:"Kailash Transport", service_category:"transport", sub_categories:[], village:"Mandideep", district:"Raisen", distance_km:21, masked_phone:"91•••••560", phone_verified:true, indicative_rate:null},
];
const demoPhone = id => "+91 98765 4" + String(1000 + (id.charCodeAt(1) || 0)).slice(-4) ;

const tcWebOk = () => !!CFG.tcWebKey && /Android/i.test(navigator.userAgent) && !/; wv\)/.test(navigator.userAgent);
const tcAvailable = () => { if (DEMO) return false; if (!BR) return tcWebOk(); if (!CFG.tcWebKey) return false; const v = bridge("truecallerAvailable"); return v === true || v === "true"; };

const repo = {
  async sendOtp(m, email){
    if (DEMO) return true;
    return (await api.auth("/otp", email ? { email, create_user:true } : { phone:"+91" + m, create_user:true })).ok;
  },
  async verifyOtp(m, code, email){
    if (DEMO) { api.session = { access_token:"demo" }; return /^\d{6}$/.test(code); }
    const r = await api.auth("/verify", email ? { type:"email", email, token:code } : { type:"sms", phone:"+91" + m, token:code });
    return r.ok && api.save(r.json);
  },
  async list(){
    if (DEMO) {
      let rows = DEMO_PARTNERS.map(p => ({...p}));
      if (!S.userLoc) rows.forEach(p => p.distance_km = null);
      return rows;
    }
    const args = S.userLoc ? { p_lat:S.userLoc.lat, p_lng:S.userLoc.lng } : {};
    const r = await api.rpc("list_partners", args);
    return r.ok && Array.isArray(r.json) ? r.json : (r.code === -1 || r.code >= 500 ? null : []);
  },
  async search(q, cat){
    if (DEMO) { const k = q.toLowerCase(); const rows = DEMO_PARTNERS.filter(p => (cat === "all" || p.service_category === cat) && JSON.stringify(p).toLowerCase().includes(k)).map(p => ({...p, is_exact:true}));
      return { rows, exact:rows.length, related:0 }; }
    const args = { p_query:q, p_limit:50 };
    if (S.userLoc) { args.p_lat = S.userLoc.lat; args.p_lng = S.userLoc.lng; }
    if (cat && cat !== "all") args.p_category = cat;
    const r = await api.rpc("search_partners", args);
    if (!r.ok || !Array.isArray(r.json)) return null;
    const a = r.json[0] || {};
    return { rows:r.json, exact:Number(a.exact_count || 0), related:Number(a.related_count || 0) };
  },
  async reveal(id){
    if (DEMO) return { status:"ok", phone:demoPhone(id) };
    const r = await api.rpc("reveal_contact", { p_partner_id:id });
    if (r.code === -1) return { status:"network" };
    if (r.code === 401) return { status:"not_signed_in" };
    if (!r.ok || !r.json) return { status:"network" };
    return r.json;
  },
  async consent(type, action, version){
    if (DEMO) { if (type === "TermsAndPrivacy" && action === "Granted") store.set("kaamo.demo.acc", JSON.stringify({ version, at:Date.now() })); return true; }
    return (await api.rpc("record_consent", { p_type:type, p_action:action, p_version:version, p_language:S.lang })).ok;
  },
  async saveCustomer(){
    if (DEMO) return true;
    return (await api.rpc("register_customer", { p_full_name:S.name.trim(), p_location:S.area.trim(), p_mobile:S.cmobile })).ok;
  },
  // official place lists (state > district > tehsil > village) and place lookup; not available in demo mode
  async geoUnits(kind, parent){
    if (DEMO) return null;
    const r = await api.rpc("geo_units", { p_kind:kind, p_parent:parent || 0 });
    return r.ok && Array.isArray(r.json) ? r.json : null;
  },
  async geoVillages(sub){
    if (DEMO) return null;
    const r = await api.rpc("geo_villages", { p_subdistrict:sub });
    return r.ok && Array.isArray(r.json) ? r.json : null;
  },
  async geoFeedback(lat, lng, village, source){ if (!DEMO) api.rpc("geo_feedback", { p_lat:lat, p_lng:lng, p_village:village, p_source:source }); },
  // OpenStreetMap blocks server-side requests from cloud hosts (403), so the lookup runs from the user's own device,
  // as their usage policy allows for occasional user-triggered requests. Position is rounded to ~110 m first.
  async geoReverse(lat, lng){
    if (DEMO) return null;
    const rl = Number(lat).toFixed(3), rn = Number(lng).toFixed(3);
    try {
      const r = await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=16&accept-language=en&lat=" + rl + "&lon=" + rn, { headers: { "Accept": "application/json" } });
      if (!r.ok) return null;
      const a = (await r.json()).address || {};
      return { state: a.state || null, district: a.state_district || null, county: a.county || null,
        village: a.village || a.hamlet || null, town: a.town || a.city || null, suburb: a.suburb || a.neighbourhood || null };
    } catch(e){ return null; }
  },
  async notice(){ if (DEMO) return null; const r = await api.rpc("get_app_notice", {}); return r.ok && r.json && r.json.active ? r.json : null; },
  async savePartner(){
    if (DEMO) return { ok:true };
    const c = catBy(S.cat);
    const extra = {}; customFor(S.cat).forEach(cf => { if (S.extra[cf.id] !== undefined && S.extra[cf.id] !== "") extra[cf.id] = String(S.extra[cf.id]); });
    const r = await api.rpc("register_partner", {
      p_full_name:S.name.trim(), p_village:S.village.trim(), p_district:S.district.trim(), p_category:S.cat,
      p_sub_categories:S.subs, p_service_areas:S.areas, p_phone_public:S.phonePublic, p_notice_language:S.noticeLang,
      p_indicative_rate:S.rate.trim() || null, p_rc_number:c.vehicle ? (S.rc.trim() || null) : null,
      p_insurance_until:c.vehicle ? isoDate(S.insurance) : null, p_fitness_until:c.fitness ? isoDate(S.fitnessDate) : null,
      p_cev_use:c.cev ? S.cev : null, p_latitude:S.lat, p_longitude:S.lng,
      p_extra:extra, p_invite_code:S.invite ? S.invite.code : null,
      p_tehsil:S.tehsil || null, p_state:S.stateName || null, p_village_code:S.vcode || null,
    });
    if (r.ok && (S.xcats.length || S.svc.trim() || S.editing)) {
      const r2 = await api.rpc("set_my_search_info", { p_extra_categories:S.xcats, p_services_text:S.svc.trim() || null });
      // Only a real rejection (e.g. prohibited word) blocks; if the server does not have the function yet, the rest is already saved.
      if (!r2.ok && /prohibited|bad_category|services_too_long|too_many/.test((r2.json && r2.json.message) || "")) return { ok:false, err:(r2.json && r2.json.message) || "" };
    }
    return { ok:r.ok, err:(r.json && r.json.message) || "" };
  },
  async config(){
    if (DEMO) { try { const o = JSON.parse(store.get("kaamo.demo.cfg") || "null"); if (o) return o; } catch(e){} return DEFAULT_CFG; }
    const r = await api.rpc("get_form_config", {});
    return r.ok && r.json && r.json.config ? r.json.config : DEFAULT_CFG;
  },
  async policy(){
    if (DEMO) {
      const cur = CFG_LIVE.policy || DEFAULT_CFG.policy; let acc = null;
      try { acc = JSON.parse(store.get("kaamo.demo.acc") || "null"); } catch(e){}
      const reason = !acc ? "none" : acc.version !== cur.version ? "new_version" : (Date.now() - acc.at > 365*864e5 ? "annual" : null);
      return { current_version:cur.version, summary_en:cur.summary_en, summary_hi:cur.summary_hi, accepted_version:acc && acc.version, needs_accept:!!reason, reason };
    }
    const r = await api.rpc("get_policy_status", {});
    return r.ok ? r.json : null;
  },
  async getInvite(code){
    if (DEMO) {
      let list = []; try { list = JSON.parse(store.get("kaamo.demo.invites") || "[]"); } catch(e){}
      const hit = list.find(i => i.code === code.toUpperCase() && i.status === "active");
      if (hit) return { status:"ok", name:hit.name, category:hit.category };
      return code.toUpperCase() === "DEMO" ? { status:"ok", name:"Demo Invitee", category:"plumber" } : { status:"invalid" };
    }
    const r = await api.raw("/rest/v1/rpc/get_invite", { p_code:code });
    return r.ok && r.json ? r.json : { status:"invalid" };
  },
  async setPhone(v){ if (DEMO) return true; return (await api.rpc("set_phone_visibility", { p_visible:v })).ok; },
  async account(){ if (DEMO) return null; const r = await api.rpc("my_account", {}); return r.ok && r.json ? r.json : null; },
  async updateProfile(name, email){ if (DEMO) return true; return (await api.rpc("update_my_profile", { p_name:name, p_email:email })).ok; },
  async deleteAccount(){ if (DEMO) return true; const r = await api.rpc("delete_my_account", {}); return r.ok; },
  async myPartner(){ if (DEMO) return null; const r = await api.rpc("get_my_partner", {}); return r.ok ? { data: r.json } : null; },
  async setPaused(p){ if (DEMO) return true; return (await api.rpc("set_listing_paused", { p_paused: p })).ok; },
  async remove(){ if (DEMO) return true; return (await api.rpc("remove_listing", {})).ok; },
  async report(id, reason, details){
    if (DEMO) return true;
    return (await api.rpc("report_listing", { p_partner_id:id, p_reason:reason, p_details:details || null })).ok;
  },
};

/* ---------------- utilities ---------------- */
function parseDate(s){
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((s || "").trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return d.getUTCFullYear() === +m[3] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[1] ? d : null;
}
const isoDate = s => { const d = parseDate(s); return d ? d.toISOString().slice(0,10) : null; };
const futureDate = s => { const d = parseDate(s); return !!d && d.getTime() > Date.now(); };
const validMobile = m => /^[6-9]\d{9}$/.test(m);
function getPosition(){
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error("unsupported"));
    navigator.geolocation.getCurrentPosition(p => res({lat:p.coords.latitude, lng:p.coords.longitude}), rej, {enableHighAccuracy:true, timeout:12000, maximumAge:60000});
  });
}
const round2 = n => Math.round(n * 100) / 100; // ~1 km

let _lg=0;
const logo = () => { const i="lg"+(++_lg); return LOGO_T.replace(/lg/g,i); };
const LANG_ICON = `<svg viewBox="0 0 96 96" aria-hidden="true"><defs><linearGradient id="lpg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#064E3B"/><stop offset="1" stop-color="#0D9488"/></linearGradient></defs><rect width="96" height="96" rx="26" fill="url(#lpg)"/><g transform="translate(32.25 24.6) scale(.06)"><path fill="#fff" d="M0,0 H88 A88,88 0 0 1 176,88 V692 A88,88 0 0 1 88,780 H0 Z M349,88 A88,88 0 0 1 437,0 H525 V290 A88,88 0 0 1 437,378 H196 V290 A88,88 0 0 1 284,202 H337 A12,12 0 0 0 349,190 Z M349,692 A88,88 0 0 0 437,780 H525 V490 A88,88 0 0 0 437,402 H196 V490 A88,88 0 0 0 284,578 H337 A12,12 0 0 1 349,590 Z"/></g></svg>`;
const LOGO_T = `<svg viewBox="0 0 525 780" aria-hidden="true"><defs><linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="525" y2="780"><stop offset="0" stop-color="#064E3B"/><stop offset="1" stop-color="#0D9488"/></linearGradient></defs><path fill="url(#lg)" d="M0,0 H88 A88,88 0 0 1 176,88 V692 A88,88 0 0 1 88,780 H0 Z M349,88 A88,88 0 0 1 437,0 H525 V290 A88,88 0 0 1 437,378 H196 V290 A88,88 0 0 1 284,202 H337 A12,12 0 0 0 349,190 Z M349,692 A88,88 0 0 0 437,780 H525 V490 A88,88 0 0 0 437,402 H196 V490 A88,88 0 0 0 284,578 H337 A12,12 0 0 1 349,590 Z"/></svg>`;

/* ---------------- navigation ---------------- */
function netBar(){ let b = document.getElementById("netbar"); if (!b) { b = document.createElement("div"); b.id = "netbar"; b.setAttribute("role", "status"); b.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:99;background:#B42318;color:#fff;text-align:center;padding:8px 12px;font-size:14px"; document.body.appendChild(b); }
  b.textContent = t("offline"); b.hidden = navigator.onLine !== false; }
window.addEventListener("offline", netBar); window.addEventListener("online", () => { netBar(); if (S.listErr && S.screen === "directory") loadPartners(); });
function go(screen){ S.screen = screen; S.err = {}; render(); window.scrollTo(0,0); }
function setLang(l){ bridge("setLanguage", l); S.lang = l; if (!S.noticeTouched) S.noticeLang = l; store.set("kaamo.lang", l); document.documentElement.lang = l; render(); }
const langSeg = () => `<div class="seg" role="group" aria-label="${esc(t("language"))}"><button data-lang="en" class="${S.lang==="en"?"on":""}">EN</button><button data-lang="hi" class="${S.lang==="hi"?"on":""}">हिन्दी</button></div>`;
const topbar = (back, right) => `<div class="top">${back ? `<button class="link" data-act="back"><svg class="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z"/></svg> ${esc(t("back"))}</button>` : `<div class="brand">${logo()}${APP_NAME}</div>`}${right || ""}</div>`;
const field = (id, label, val, opts = {}) => `<div class="field ${S.err[id] ? "err" : ""}"><label for="${id}">${esc(label)}</label><input id="${id}" value="${esc(val)}" ${opts.ph ? `placeholder="${esc(opts.ph)}"` : ""} ${opts.mode ? `inputmode="${opts.mode}"` : ""} ${opts.max ? `maxlength="${opts.max}"` : ""} autocomplete="off">${S.err[id] ? `<div class="errtxt">${esc(S.err[id])}</div>` : ""}</div>`;
const pSteps = () => {
  const cfs = customFor(S.cat);
  const list = S.profileDone ? ["work"] : ["name", "work"];
  // village / district are asked in step 1 when profileDone, so they alone do not make a "place" step
  const askPlace = (!S.profileDone && (fstate("village") !== "off" || fstate("district") !== "off")) || fstate("areas") !== "off" || fstate("gps") !== "off";
  if (askPlace) list.push("place");
  if (fstate("rate") !== "off" || cfs.length) list.push("more");
  return list;
};
const steps = (n, total) => `<div class="steps">${Array.from({length:total}, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div>`;
const legalLinks = () => ["terms:"+t("terms"), "privacy:"+t("privacy"), "rules:"+(S.lang==="hi"?"नियम":"Rules"), "grievance:"+(S.lang==="hi"?"शिकायत":"Grievance")].map(x => { const [k,l] = x.split(":"); return `<a href="${k}.html?lang=${S.lang}" target="_blank" rel="noopener">${esc(l)}</a>`; }).join(" · ");
const catName = c => S.lang === "hi" ? (c.label_hi || c.label_en) : c.label_en;
// Optional photo for a category (config field "img", https only). No picture is shown when none is set.
const catImg = (code, px) => { const c = catBy(code); return c && /^https:\/\//.test(c.img || "") ? `<img class="cicon" src="${esc(c.img)}" alt="" width="${px}" height="${px}" loading="lazy" style="object-fit:cover;border-radius:12px">` : ""; };
// Extra words people use for the same work (Hindi, English, Hinglish). Admin-defined categories can carry their own "keywords".
const WORD_HINTS = {
  jcb:"जेसीबी jcb पोकलेन poclain खुदाई मशीन earthmover excavator backhoe loader जे सी बी",
  tractor:"ट्रैक्टर ट्रेक्टर tractor trector ट्राली खेती farm trolley",
  transport:"ट्रक truck ट्रांसपोर्ट ट्रेलर ट्रॉला tipper टिपर गाड़ी लोडिंग गाड़ी",
  borewell:"बोरवेल borewell बोर tubewell ट्यूबवेल हैंडपंप handpump पानी जमीन drilling",
  plumber:"प्लंबर plumber नल पाइप नलसाज़ टोंटी बाथरूम plumbing",
  electrician:"इलेक्ट्रीशियन electrician बिजली लाइट वायरिंग बिजली मिस्त्री पंखा wiring light",
  construction:"मिस्त्री राजमिस्त्री मज़दूर mazdoor mistri painter पेंटर कारपेंटर बढ़ई carpenter टाइल्स construction निर्माण",
};
const DEFAULT_GROUP = { jcb:["Vehicles & machines","वाहन और मशीन"], tractor:["Vehicles & machines","वाहन और मशीन"], transport:["Vehicles & machines","वाहन और मशीन"], borewell:["Vehicles & machines","वाहन और मशीन"],
  plumber:["Home repair","घर की मरम्मत"], electrician:["Home repair","घर की मरम्मत"], construction:["Construction","निर्माण"] };
const groupOf = c => { const d = DEFAULT_GROUP[c.code] || ["", ""]; const en = c.group_en || d[0], hi = c.group_hi || d[1] || en; return { key:en || hi || "", label:S.lang === "hi" ? (hi || en) : (en || hi) }; };
// Browse list: grouped. With many work types the groups fold up and one group opens at a time.
const browseList = row => {
  const all = cats(), groups = [], map = {};
  all.forEach(c => { const g = groupOf(c); if (!(g.key in map)) { map[g.key] = { label:g.label, items:[] }; groups.push(map[g.key]); } map[g.key].items.push(c); });
  const named = groups.filter(g => g.label);
  if (!named.length) return `<div class="worklist">${all.map(x => row(x.code)).join("")}</div>`;
  const fold = all.length > 12;
  return groups.map(g => {
    const open = !fold || S.wopen === g.label;
    return `<div class="workgroup">${g.label ? (fold ? `<button class="grouphead" data-act="wopen" data-g="${esc(g.label)}" aria-expanded="${open}"><b>${esc(g.label)}</b><span class="xs muted">${g.items.length}</span><i aria-hidden="true">${open ? "⌃" : "⌄"}</i></button>` : `<div class="xs muted" style="margin:10px 0 6px"><b>${esc(g.label)}</b></div>`) : ""}
      ${open ? `<div class="worklist">${g.items.map(x => row(x.code)).join("")}</div>` : ""}</div>`;
  }).join("");
};
const workMatches = q => {
  const G_ = window.KaamoGeo, k = G_ ? G_.skey(q) : q.toLowerCase(), lq = q.trim().toLowerCase();
  if (!lq) return [];
  const hit = txt => { const t_ = (txt || "").toLowerCase(); return t_.includes(lq) || (G_ && k.length >= 2 && (txt || "").split(/[\s/›,]+/).some(w => { const sw = G_.skey(w); return sw && (k.length >= 3 ? sw.includes(k) : sw.startsWith(k)); })); };
  const out = [];
  cats().forEach(c => {
    const hay = [c.label_en, c.label_hi, WORD_HINTS[c.code], ...(c.keywords || [])].join(" ");
    const catHit = hit(hay);
    if (catHit) out.push({ code:c.code, sub:null });
    (c.subs || []).forEach(sb => { if (hit(sb.en + " " + sb.hi + " " + (sb.keywords || []).join(" "))) out.push({ code:c.code, sub:sb.en }); });
  });
  return out.slice(0, 12);
};
const extrasHtml = p => {
  const ex = p.extra || {}; const parts = [];
  (CFG_LIVE.custom || []).forEach(cf => { if (!cf.show_public || ex[cf.id] === undefined) return;
    const v = cf.type === "yesno" ? t(ex[cf.id] === "true" ? "yes" : "no") : cf.type === "select" ? optLabel(cf, ex[cf.id]) : ex[cf.id];
    parts.push(`<span class="chip">${esc(cfLabel(cf))}: ${esc(v)}</span>`); });
  return parts.length ? `<div class="row wrap">${parts.join("")}</div>` : "";
};

/* ---------------- screens ---------------- */
/* ---------------- place picker: state > district > tehsil > village ---------------- */
const G = window.KaamoGeo;
const geoNeeded = () => fstate("village") !== "off" || fstate("district") !== "off";
function geoInit(){ // load the state list the first time the form is shown
  const g = S.geo;
  if (DEMO) { g.off = true; return; }
  if (g.states.length || g.loading || g.off) return;
  g.loading = true;
  repo.geoUnits("S").then(r => { g.loading = false; if (!r || !r.length) g.off = true; else g.states = r; render(); });
}
async function geoSet(level, code){
  const g = S.geo, nameOf = (l, c) => (l.find(u => u.code === c) || {}).name || "";
  if (level === "state") {
    g.sc = code; g.dc = 0; g.tc = 0; g.districts = []; g.tehsils = []; g.villages = [];
    S.stateName = nameOf(g.states, code); S.district = ""; S.tehsil = ""; S.village = ""; S.vcode = null; S.vq = "";
    if (code) g.districts = (await repo.geoUnits("D", code)) || [];
  } else if (level === "district") {
    g.dc = code; g.tc = 0; g.tehsils = []; g.villages = [];
    S.district = nameOf(g.districts, code); S.tehsil = ""; S.village = ""; S.vcode = null; S.vq = "";
    if (code) g.tehsils = (await repo.geoUnits("T", code)) || [];
  } else {
    g.tc = code; g.villages = [];
    S.tehsil = nameOf(g.tehsils, code); S.village = ""; S.vcode = null; S.vq = "";
    if (code) g.villages = (await repo.geoVillages(code)) || [];
  }
}
// which level (if any) is closed for the place picked so far: the highest closed one decides the wording
function geoClosed(){
  if (S.role !== "partner") return null;
  const g = S.geo, shut = (l, c) => c && (l.find(u => u.code === c) || {}).open === false;
  return shut(g.states, g.sc) ? "state" : shut(g.districts, g.dc) ? "district" : shut(g.tehsils, g.tc) ? "tehsil" : null;
}
const closedMsg = lv => t({ state:"areaNoState", district:"areaNoDistrict", tehsil:"areaNoTehsil" }[lv]);
function pickVillage(v, fromUser){
  S.vcode = v.code; S.village = v.name; S.vq = ""; S.vfree = false;
  if (fromUser && S.lat != null) repo.geoFeedback(S.lat, S.lng, v.code, "search"); // anonymous: rounded position + village only
}
function locationBlock(){
  if (!geoNeeded()) return "";
  geoInit();
  const g = S.geo;
  if (g.off) return `${fstate("village") !== "off" ? field("village", flabel("village","homeVillage"), S.village) : ""}
      ${fstate("district") !== "off" ? field("district", flabel("district","district"), S.district) : ""}`;
  const sel = (id, label, items, val, ph, err) => `<div class="field ${err ? "err" : ""}"><label for="${id}">${esc(label)}</label><select id="${id}" data-geo="${id}" ${items.length ? "" : "disabled"}><option value="">${esc(items.length ? ph : t("locLoading"))}</option>${items.map(u => `<option value="${u.code}" ${u.code === val ? "selected" : ""}>${esc(u.name)}${u.open === false && S.role === "partner" ? " — " + esc(t("locClosedTag")) : ""}</option>`).join("")}</select>${err ? `<div class="errtxt">${esc(err)}</div>` : ""}</div>`;
  let village;
  if (S.vfree) {
    village = `${field("village", t("locOwnName"), S.village)}<button class="link" data-act="vList">${esc(t("locBackToList"))}</button>`;
  } else if (S.vcode) {
    const v = g.villages.find(x => x.code === S.vcode);
    village = `<div class="field"><label>${esc(t("locVillage"))}</label><div class="card row" style="justify-content:space-between;align-items:center"><div><b>${esc(S.village)}</b>${v && v.block ? `<div class="xs muted">${esc(v.block)}</div>` : ""}</div><button class="btn ghost sm" data-act="vChange">${esc(t("locChange"))}</button></div></div>`;
  } else if (g.tc) {
    const hits = G.findVillages(g.villages, S.vq, 10);
    village = `<div class="field ${S.err.village ? "err" : ""}"><label for="vq">${esc(t("locVillage"))}</label>
      <input id="vq" value="${esc(S.vq)}" placeholder="${esc(t("locSearch"))}" autocomplete="off">
      ${S.err.village ? `<div class="errtxt">${esc(S.err.village)}</div>` : ""}
      ${S.vq.trim() ? `<div class="stack" style="gap:6px;margin-top:8px">${hits.length ? hits.map(h => `<button class="pill" style="text-align:left;border-radius:12px;padding:10px 14px" data-vpick="${h.code}">${esc(h.name)}${h.block ? ` <span class="xs muted">· ${esc(h.block)}</span>` : ""}</button>`).join("") : `<p class="xs muted">${esc(t("locNone"))}</p>`}</div>` : ""}
      <button class="link" style="margin-top:8px" data-act="vFree">${esc(t("locNotListed"))}</button></div>`;
  } else {
    village = "";
  }
  return `<div class="card stack" style="gap:12px">
      <div><button class="btn ghost sm locbtn${g.busy ? " busy" : ""}" data-act="useLoc" ${g.busy ? "disabled" : ""}>${g.busy ? `<span class="spin" aria-hidden="true"></span>${esc(t("locFinding"))}` : esc(t("locUse"))}</button><p class="xs muted" style="margin-top:8px">${esc(g.busy ? t("locCredit") : (g.msg || t("locCredit")))}</p></div>
      ${sel("geoState", t("locState"), g.states, g.sc, t("locPickState"), S.err.state)}
      ${g.sc ? sel("geoDistrict", t("locDistrict"), g.districts, g.dc, t("locPickDistrict"), S.err.district) : ""}
      ${g.dc ? sel("geoTehsil", t("locTehsil"), g.tehsils, g.tc, t("locPickTehsil")) : ""}
      ${geoClosed() ? `<div class="notice warn" role="alert"><b>${esc(closedMsg(geoClosed()))}</b>${esc(t("areaNoSub"))}</div>` : ""}
      ${village}
    </div>`;
}

const views = {
  splash(){ return `<div class="center"><div class="splash-mark">${logo()}</div><div class="splash-name">${APP_NAME}</div><p class="muted">${esc(t("tagline"))}</p></div>`; },

  lang(){
    const L = {
      hi:{ go:"हिंदी में आगे बढ़ें", note:"आप भाषा कभी भी सेटिंग्स में बदल सकते हैं" },
      en:{ go:"Continue in English", note:"You can change your language anytime in Settings" } };
    const act = (v, name, sub, badge, c) => `<button class="lp-card${S.lang === v ? " on" : ""}" data-act="pickLang" data-v="${v}" aria-pressed="${S.lang === v}" style="--c:${c}"><span class="lp-badge">${badge}</span><span class="lp-tick" aria-hidden="true"></span><span class="lp-name">${name}</span><span class="lp-sub">${sub}</span><span class="lp-wm" aria-hidden="true">${badge}</span></button>`;
    const soon = [["বাংলা","Bengali","বা","#0369A1"],["मराठी","Marathi","म","#B45309"],["తెలుగు","Telugu","తె","#BE123C"],["தமிழ்","Tamil","த","#047857"],["ગુજરાતી","Gujarati","ગુ","#7C3AED"],["اردو","Urdu","ا","#0F766E"],["ಕನ್ನಡ","Kannada","ಕ","#C2410C"],["ଓଡ଼ିଆ","Odia","ଓ","#4338CA"],["മലയാളം","Malayalam","മ","#0E7490"],["ਪੰਜਾਬੀ","Punjabi","ਪੰ","#A21CAF"],["অসমীয়া","Assamese","অ","#15803D"],["संस्कृत","Sanskrit","सं","#B45309"],["कोंकणी","Konkani","कों","#0D9488"],["मैथिली","Maithili","मै","#C2410C"],["डोगरी","Dogri","डो","#A16207"],["संथाली","Santali","सं","#0369A1"],["नेपाली","Nepali","ने","#BE123C"],["कश्मीरी","Kashmiri","क","#4338CA"],["सिंधी","Sindhi","सिं","#0E7490"],["मणिपुरी","Manipuri","म","#6D28D9"],["बोडो","Bodo","बो","#047857"]];
    const dis = ([n, e, b, c]) => `<div class="lp-card soon" aria-disabled="true" style="--c:${c}"><span class="lp-badge">${b}</span><span class="lp-tag">Soon</span><span class="lp-name">${n}</span><span class="lp-sub">${e}</span><span class="lp-wm" aria-hidden="true">${b}</span></div>`;
    return `<div class="lp"><div class="lp-in">
      <div class="lp-head"><div class="lp-icon"><i class="lp-ring r1"></i><i class="lp-ring r2"></i>${LANG_ICON}</div>
        <h1>Welcome to Kaamo</h1><p class="lp-s1">शुरू करने के लिए अपनी भाषा चुनें</p><p class="lp-s2">Pick your language to get started</p></div>
      <div class="lp-list" role="group" aria-label="Language">${act("hi", "हिंदी", "Hindi", "हि", "#B45309")}${act("en", "English", "अंग्रेज़ी", "E", "#1D4ED8")}${soon.map(dis).join("")}</div>
      <div class="lp-foot"><button class="lp-go" id="lpGo" data-act="langContinue"><span id="lpGoT">${L[S.lang].go}</span><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><p class="lp-note" id="lpNote">${L[S.lang].note}</p></div></div></div>`;
  },

  profile(){
    const area = geoNeeded() ? locationBlock() : field("area", t("yourArea"), S.area);
    return `<div class="screen">${topbar(true)}${steps(1, S.role === "partner" ? 4 : 2)}<div class="stack" style="margin-top:12px"><div><h2>${esc(t("profTitle"))}</h2><p class="muted small">${esc(t("profSub"))}</p></div>
      ${field("name", t("yourName"), S.name)}${S.tcName && S.tcEmail ? `<p class="xs muted" style="margin:-6px 2px 0">${esc(t("fromTc"))} · ${esc(S.tcEmail)}</p>` : ""}${area}
      <button class="btn" data-act="saveProfile">${esc(t("continue"))}</button></div></div>`;
  },

  intent(){
    return `<div class="screen">${topbar(true)}${steps(2, 2)}<div class="gap24" style="margin-top:20px"><h1>${esc(t("intentTitle"))}</h1><div class="stack">
      <button class="card bigpick" data-act="intent" data-v="customer"><h3>${esc(t("intentCust"))}</h3><p class="muted small">${esc(t("intentCustSub"))}</p></button>
      <button class="card bigpick" data-act="intent" data-v="partner"><h3>${esc(t("intentProv"))}</h3><p class="muted small">${esc(t("intentProvSub"))}</p></button></div>
      <div class="notice">${esc(t("directoryOnly"))}</div></div></div>`;
  },

  role(){
    return `<div class="screen">${topbar(false)}
      <div class="gap24" style="margin-top:20px"><h1>${esc(t("chooseRole"))}</h1>
      <div class="stack">
        <button class="card" data-role="customer"><h3>${esc(t("roleCustomer"))}</h3><p class="muted small">${esc(t("roleCustomerSub"))}</p></button>
        <button class="card" data-role="partner"><h3>${esc(t("rolePartner"))}</h3><p class="muted small">${esc(t("rolePartnerSub"))}</p></button>
      </div>
      <button class="link" data-act="signInExisting">${esc(t("haveAccount"))}</button>
      <div class="notice">${esc(t("directoryOnly"))}</div></div></div>`;
  },

  auth(){
    const stage = S.otpStage;
    const em = S.authMode === "email" && S.role !== "partner";
    return `<div class="screen">${topbar(true)}
      <div class="stack" style="margin-top:12px">${S.invite ? `<div class="notice"><b>${esc(t("inviteBanner"))}</b>${S.invite.name ? esc(S.invite.name) : ""}</div>` : ""}<h2>${esc(stage ? (em ? t("enterCode") : t("enterOtp")) : (em ? t("email") : t("mobile")))}</h2>
      ${stage ? `<p class="muted small">${em ? esc(t("codeSentTo")) + esc(S.email) : esc(t("otpSent")) + esc(S.mobile)}</p>
        <div class="field ${S.err.otp ? "err" : ""}"><input id="otp" value="${esc(S.otpVal || "")}" inputmode="numeric" maxlength="6" autocomplete="one-time-code" aria-label="OTP" style="letter-spacing:8px;text-align:center;font-size:22px">${S.err.otp ? `<div class="errtxt">${esc(S.err.otp)}</div>` : ""}</div>
        ${DEMO ? `<p class="xs muted">${esc(t("demoNote"))}</p>` : ""}
        <button class="btn" data-act="verify" ${S.otpBusy ? "disabled" : ""}>${esc(S.otpBusy ? t("verifying") : t("verify"))}</button>
        <div style="display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap"><button class="link mut" data-act="changeNum">${esc(t("resend"))}</button><span class="mut" aria-hidden="true">·</span><button class="link mut" data-act="resendOtp" id="resendBtn" ${otpWait() ? "disabled" : ""}>${otpWait() ? esc(t("resendIn")) + " " + otpWait() + "s" : esc(t("resendNow"))}</button></div>`
      : em ? `<div class="field ${S.err.email ? "err" : ""}"><label for="email">${esc(t("email"))}</label><input id="email" type="email" value="${esc(S.email)}" inputmode="email" autocomplete="email" maxlength="120">${S.err.email ? `<div class="errtxt">${esc(S.err.email)}</div>` : ""}</div>
        <label class="check"><input type="checkbox" id="terms" ${S.termsOk ? "checked" : ""}><span>${esc(t("agreeTerms"))}</span></label>
        ${S.err.terms ? `<div class="errtxt">${esc(S.err.terms)}</div>` : ""}
        <p class="xs">${legalLinks()}</p>
        <button class="btn" data-act="sendOtp" ${S.otpBusy ? "disabled" : ""}>${esc(t("sendCode"))}</button>
        <button class="link mut" data-act="authSwitch">${esc(t("usePhone"))}</button>
        <div class="notice">${esc(t("directoryOnly"))}</div>`
      : `<div class="field ${S.err.mobile ? "err" : ""}"><label for="mobile">${esc(t("mobile"))}</label><div class="prefix"><span>+91</span><input id="mobile" value="${esc(S.mobile)}" inputmode="numeric" maxlength="10" autocomplete="tel-national"></div>${S.err.mobile ? `<div class="errtxt">${esc(S.err.mobile)}</div>` : ""}</div>
        <label class="check"><input type="checkbox" id="terms" ${S.termsOk ? "checked" : ""}><span>${esc(t("agreeTerms"))}</span></label>
        ${S.err.terms ? `<div class="errtxt">${esc(S.err.terms)}</div>` : ""}
        <p class="xs">${legalLinks()}</p>
        <button class="btn" data-act="sendOtp" ${S.otpBusy ? "disabled" : ""}>${esc(t("sendOtp"))}</button>
        ${tcAvailable() ? `<p class="tcor">${esc(t("tcOr2"))}</p><button class="tcbtn sec" data-act="truecaller" ${S.otpBusy ? "disabled" : ""}><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg><span>${esc(t("tcBtn"))}</span></button>` : ""}
        <div class="notice">${esc(t("directoryOnly"))}</div>`}
      </div></div>`;
  },

  customer(){
    return `<div class="screen">${topbar(true)}<div class="stack" style="margin-top:12px"><h2>${esc(t("yourName"))}</h2>
      ${field("name", t("yourName"), S.name)}${field("area", t("yourArea"), S.area)}
      <div class="field ${S.err.cmobile ? "err" : ""}"><label for="cmobile">${esc(t("custMobile"))}</label><div class="prefix"><span>+91</span><input id="cmobile" value="${esc(S.cmobile)}" inputmode="numeric" maxlength="10" autocomplete="tel-national"></div><p class="xs muted">${esc(t("custMobileNote"))}</p>${S.err.cmobile ? `<div class="errtxt">${esc(S.err.cmobile)}</div>` : ""}</div>
      <button class="btn" data-act="saveCustomer">${esc(t("finish"))}</button></div></div>`;
  },

  partner(){
    const c = catBy(S.cat) || cats()[0];
    const cfs = customFor(S.cat);
    const cfHtml = cf => {
      const id = "cf_" + cf.id, v = S.extra[cf.id] ?? "", lab = cfLabel(cf);
      let inner;
      if (cf.type === "select") inner = `<select id="${id}" data-cf="${cf.id}"><option value="">${esc(t("pickOne"))}</option>${(cf.options||[]).map(o => `<option value="${esc(o.en)}" ${v===o.en?"selected":""}>${esc(S.lang==="hi"?o.hi:o.en)}</option>`).join("")}</select>`;
      else if (cf.type === "yesno") inner = `<select id="${id}" data-cf="${cf.id}"><option value="">${esc(t("pickOne"))}</option><option value="true" ${v==="true"?"selected":""}>${esc(t("yes"))}</option><option value="false" ${v==="false"?"selected":""}>${esc(t("no"))}</option></select>`;
      else inner = `<input id="${id}" data-cf="${cf.id}" value="${esc(v)}" ${cf.type==="number"?'inputmode="decimal"':""} maxlength="200" autocomplete="off">`;
      return `<div class="field ${S.err[id] ? "err" : ""}"><label for="${id}">${esc(lab)}</label>${inner}${S.err[id] ? `<div class="errtxt">${esc(S.err[id])}</div>` : ""}</div>`;
    };
    const list = pSteps(); if (S.pstep >= list.length) S.pstep = list.length - 1;
    const key = list[S.pstep], last = S.pstep === list.length - 1;
    const titles = { name:["pName","pNameSub"], work:["pWork","pWorkSub"], place:["pPlace","pPlaceSub"], more:["pMore","pMoreSub"] }[key];
    const body = {
      name: () => field("name", t("yourName"), S.name),
      work: () => {
        const row = (code, sub) => { const cc = catBy(code) || {}; const on = S.catSet && code === S.cat && (!sub || S.subs.includes(sub));
          const sbl = sub ? ((cc.subs || []).find(x => x.en === sub) || {}) : null;
          const label = sbl ? catName(cc) + " › " + (S.lang === "hi" ? sbl.hi || sbl.en : sbl.en) : catName(cc);
          return `<button class="workrow ${on ? "on" : ""}" data-pick="${esc(code)}" ${sub ? `data-psub="${esc(sub)}"` : ""}>${catImg(code, 40)}<span>${esc(label)}</span><i aria-hidden="true">›</i></button>`; };
        let top;
        if (S.catSet) top = `<div class="card row" style="justify-content:space-between;align-items:center"><div class="row" style="gap:12px;align-items:center">${catImg(S.cat, 44)}<div><div class="xs muted">${esc(t("wChosen"))}</div><b>${esc(catName(c))}</b></div></div><button class="btn ghost sm" data-act="workChange">${esc(t("wChange"))}</button></div>`;
        else {
          const q = S.wq.trim(), found = q ? workMatches(q) : null;
          top = `<div class="field ${S.err.work ? "err" : ""}"><input id="wq" type="search" value="${esc(S.wq)}" placeholder="${esc(t("wSearch"))}" autocomplete="off" aria-label="${esc(t("wPick"))}" style="font-size:17px">${S.err.work ? `<div class="errtxt">${esc(S.err.work)}</div>` : ""}</div>
            ${q ? `<div class="worklist">${found.length ? found.map(f => row(f.code, f.sub)).join("") : `<p class="muted small">${esc(t("wNone"))}</p>`}</div>`
                : `<p class="xs muted">${esc(t("wMore"))}</p><div class="xs muted" style="margin-top:2px"><b>${esc(t("wAll"))}</b></div>${browseList(row)}`}`;
        }
        return top + `
      ${S.catSet && (c.subs||[]).length ? `<div><label class="small muted">${esc(t("subs"))}</label>${c.subs.map(sb => `<label class="check"><input type="checkbox" data-sub="${esc(sb.en)}" ${S.subs.includes(sb.en) ? "checked" : ""}><span>${esc(S.lang==="hi"?sb.hi:sb.en)}</span></label>`).join("")}</div>` : ""}
      ${S.catSet ? `<div class="field"><label for="svc">${esc(t("svc"))}</label><textarea id="svc" rows="2" maxlength="300" placeholder="${esc(t("svcPh"))}" style="width:100%;border:1px solid var(--border);border-radius:14px;padding:12px;font:inherit;font-size:16px">${esc(S.svc)}</textarea></div>
        ${svcChips().length ? `<div class="tags" style="margin:-4px 0 12px">${svcChips().map((x,i) => `<button class="tag" type="button" data-act="addChip" data-chip="${i}" style="cursor:pointer;min-height:40px">+ ${esc(x)}</button>`).join("")}</div>` : ""}
        <div class="field"><label for="xcatSel">${esc(t("xcat"))}</label><div class="row"><select id="xcatSel" style="flex:1"><option value="">${esc(t("pickOne"))}</option>${cats().filter(x => x.code !== S.cat && !S.xcats.includes(x.code)).map(x => `<option value="${esc(x.code)}">${esc(catName(x))}</option>`).join("")}</select><button class="btn sm" data-act="addXcat">${esc(t("xcatAdd"))}</button></div>
        <div class="tags" style="margin-top:10px">${S.xcats.map((x,i) => `<span class="tag">${esc(catName(catBy(x) || {label_en:x, label_hi:x}))}<button data-rmx="${i}" aria-label="remove">×</button></span>`).join("")}</div></div>` : ""}
      ${S.catSet && c.cev ? `<div><label class="small muted">${esc(t("cevUse"))}</label>
        <label class="check"><input type="radio" name="cev" value="on_site" ${S.cev==="on_site"?"checked":""}><span>${esc(t("cevOn"))}</span></label>
        <label class="check"><input type="radio" name="cev" value="low_bed_transport" ${S.cev==="low_bed_transport"?"checked":""}><span>${esc(t("cevLow"))}</span></label></div>` : ""}`;
      },
      place: () => `${S.profileDone ? "" : locationBlock()}
      ${fstate("areas") !== "off" ? `<div class="field ${S.err.areas ? "err" : ""}"><label for="areaIn">${esc(flabel("areas","serviceAreas"))}</label>
        <div class="row"><input id="areaIn" placeholder="${esc(t("areaPh"))}" style="flex:1;border:1px solid var(--border);border-radius:14px;padding:14px;font:inherit;font-size:16px"><button class="btn sm" data-act="addArea">${esc(t("addArea"))}</button></div>
        ${S.err.areas ? `<div class="errtxt">${esc(S.err.areas)}</div>` : ""}
        <div class="tags" style="margin-top:10px">${S.areas.map((a,i) => `<span class="tag">${esc(a)}<button data-rm="${i}" aria-label="remove">×</button></span>`).join("")}</div></div>` : ""}
      ${fstate("gps") !== "off" ? `<div class="card ${S.err.gps ? "err" : ""}"><button class="btn ghost sm" data-act="gps">${esc(flabel("gps","useGps"))}</button><p class="xs muted" style="margin-top:8px">${esc(S.err.gps || S.gpsMsg || t("gpsNote"))}</p></div>` : ""}`,
      more: () => `${fstate("rate") !== "off" ? field("rate", flabel("rate","rate"), S.rate, {ph:t("ratePh")}) : ""}
      ${cfs.map(cfHtml).join("")}`,
    }[key]();
    return `<div class="screen">${topbar(true)}${steps(S.pstep + 1, list.length + 2)}<div class="stack">
      <div><p class="xs muted">${S.editing ? esc(t("editTitle")) + " · " : ""}${esc(t("stepOf").replace("{a}", S.pstep + 1).replace("{b}", list.length + 2))}</p><h2>${esc(t(titles[0]))}</h2><p class="muted small">${esc(t(titles[1]))}</p></div>
      ${S.invite && S.pstep === 0 ? `<div class="notice"><b>${esc(t("inviteBanner"))}</b></div>` : ""}
      ${body}
      <button class="btn" data-act="partnerNext">${esc(last ? t("continue") : t("next"))}</button></div></div>`;
  },

  declaration(){
    const c = catBy(S.cat);
    return `<div class="screen">${topbar(true)}${steps(pSteps().length + 1, pSteps().length + 2)}<div class="stack"><h2>${esc(t("declTitle"))}</h2>
      <div class="field"><label>${esc(t("noticeLang"))}</label><div class="seg"><button data-nl="en" class="${S.noticeLang==="en"?"on":""}">English</button><button data-nl="hi" class="${S.noticeLang==="hi"?"on":""}">हिन्दी</button></div></div>
      ${c.vehicle ? `<h3>${esc(t("docs"))}</h3>${field("rc", flabel("rc","rc"), S.rc)}${field("insurance", flabel("insurance","insurance"), S.insurance, {ph:"DD/MM/YYYY", mode:"numeric", max:10})}${c.fitness ? field("fitnessDate", flabel("fitness","fitness"), S.fitnessDate, {ph:"DD/MM/YYYY", mode:"numeric", max:10}) : ""}` : ""}
      <div class="card gap8">${declFor(S.cat, S.noticeLang).map(l => `<p class="small">• ${esc(l)}</p>`).join("")}</div>
      <label class="check"><input type="checkbox" id="declOk" ${S.declOk ? "checked" : ""}><span>${esc(t("declAgree"))}</span></label>
      ${S.err.decl ? `<div class="errtxt">${esc(S.err.decl)}</div>` : ""}
      ${flagged([...S.subs, ...S.areas, S.rate, S.svc].join(" ")) ? `<div class="errtxt">${esc(t("flagged"))}</div>` : ""}
      <button class="btn" data-act="declNext">${esc(t("continue"))}</button></div></div>`;
  },

  policy(){
    const st = S.policy || {}; const sum = S.lang === "hi" ? st.summary_hi : st.summary_en;
    return `<div class="screen">${topbar(false)}<div class="stack" style="margin-top:12px"><h2>${esc(t("policyTitle"))}</h2>
      <p class="muted">${esc(t(st.reason === "annual" ? "policyAnnual" : "policyNew"))}</p>
      ${sum ? `<div class="notice"><b>${esc(t("policyWhat"))}</b>${esc(sum)}</div>` : ""}
      <p class="small">${legalLinks()}</p>
      <label class="check"><input type="checkbox" id="polOk" ${S.policyOk ? "checked" : ""}><span>${esc(t("policyAgree"))}</span></label>
      ${S.err.pol ? `<div class="errtxt">${esc(S.err.pol)}</div>` : ""}
      <button class="btn" data-act="policyAccept">${esc(t("policyAccept"))}</button></div></div>`;
  },

  consent(){
    return `<div class="screen">${topbar(true)}${steps(pSteps().length + 2, pSteps().length + 2)}<div class="stack"><h2>${esc(t("phoneTitle"))}</h2><p class="muted">${esc(t("phoneLead"))}</p>
      <div class="card"><div class="spread"><span>${esc(t("phoneToggle"))}</span><label class="switch"><input type="checkbox" id="phonePub" ${S.phonePublic ? "checked" : ""}><i></i></label></div></div>
      <div class="notice small">${esc(DECL[S.noticeLang].phone)}</div>
      <button class="btn" data-act="partnerFinish">${esc(t("phoneConsent"))}</button></div></div>`;
  },

  pending(){
    return `<div class="screen">${topbar(false)}<div class="stack" style="text-align:center;padding-top:24px"><div style="color:#0D9488;line-height:0" aria-hidden="true"><svg width="54" height="54" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg></div><h2>${esc(t("pendTitle"))}</h2><p class="muted">${esc(t("pendBody"))}</p><button class="btn" data-act="pendOk">${esc(t("pendOk"))}</button></div></div>`;
  },

  directory(){
    const f = S.filter;
    const qs = S.q.trim();
    const srv = qs && S.sr && S.sr.q === qs && S.sr.cat === f ? S.sr : null;
    let rows = srv ? srv.rows : S.partners.filter(p => (f === "all" || p.service_category === f));
    if (!srv && qs) { const q = qs.toLowerCase(); rows = rows.filter(p => [p.full_name, p.village, p.district, ...(p.sub_categories || []), (catBy(p.service_category) || {}).label_en, (catBy(p.service_category) || {}).label_hi].join(" ").toLowerCase().includes(q)); }
    if (!srv && S.userLoc) rows = rows.slice().sort((a,b) => (a.distance_km ?? 1e9) - (b.distance_km ?? 1e9));
    const cardOf = p => {
      const c = catBy(p.service_category) || {label_en:p.service_category, label_hi:p.service_category};
      return `<div class="card dir-card">
        <div class="spread"><div class="grow"><div class="name">${esc(p.full_name)}</div><div class="meta">${esc(catName(c))}${p.sub_categories && p.sub_categories.length ? " · " + esc(p.sub_categories.map(x => subLabel(p.service_category, x)).join(", ")) : ""}${p.extra_categories && p.extra_categories.length ? " · " + esc(p.extra_categories.map(x => catName(catBy(x) || {label_en:x, label_hi:x})).join(", ")) : ""}</div>${p.services_text ? `<div class="meta">${esc(p.services_text)}</div>` : ""}</div>${p.distance_km != null ? `<span class="chip ok">${p.distance_km} ${esc(t("away"))}</span>` : ""}</div>
        <div class="meta">${esc([p.village, p.district].filter(Boolean).join(", "))}${p.indicative_rate ? " · " + esc(p.indicative_rate) : ""}</div>
        ${extrasHtml(p)}
        <div class="row"><button class="btn sm grow" data-call="${esc(p.id)}">${esc(t("call"))}</button><button class="btn ghost sm" data-report="${esc(p.id)}">${esc(t("report"))}</button></div></div>`;
    };
    let cards;
    let srvHead = "";
    if (srv) {
      const ex = rows.filter(p => p.is_exact), rel = rows.filter(p => !p.is_exact);
      const kms = ex.map(p => p.distance_km).filter(x => x != null);
      srvHead = `<div class="card" style="padding:12px 14px"><div class="xs muted">${esc(t("searchedFor"))}</div><b>${esc(qs)}</b> — ${esc(t("peopleNear").replace("{n}", srv.exact))}${kms.length ? " (" + esc(t("withinKm").replace("{k}", Math.max(...kms))) + ")" : ""}</div>`;
      cards = (ex.length ? `<h3>${esc(t("exactHead"))}</h3>` + ex.map(cardOf).join("") : `<div class="card" style="text-align:center"><b>${esc(t("zeroTitle"))}</b><p class="small muted" style="margin:6px 0 0">${esc(t("zeroBody"))}</p></div>`)
        + (rel.length ? `<h3>${esc(t("relatedHead"))}</h3><p class="xs muted">${esc(t("relatedSub"))}</p>` + rel.map(cardOf).join("") : "");
    } else cards = rows.map(cardOf).join("");
    return `<div class="screen">${topbar(false, `<button class="link" data-act="account">${esc(t("account"))}</button>`)}
      <div class="stack">${noticeHtml()}${{pending:"bPending", rejected:"bRejected", suspended:"bSuspended", paused:"bPaused"}[S.myStatus] ? `<div class="notice small">${esc(t({pending:"bPending", rejected:"bRejected", suspended:"bSuspended", paused:"bPaused"}[S.myStatus]))}</div>` : ""}<h1>${esc(t("ask"))}</h1>
      <div class="field"><input id="q" type="search" value="${esc(S.q)}" placeholder="${esc(t("search"))}" aria-label="search"></div>
      <div class="pills"><button class="pill ${f==="all"?"on":""}" data-filter="all">${esc(t("all"))}</button>${cats().map(c => `<button class="pill ${f===c.code?"on":""}" data-filter="${c.code}">${esc(catName(c))}</button>`).join("")}</div>
      ${S.userLoc ? `<div class="card" style="padding:12px 14px;border-color:#0D9488;background:#F0FDFA"><div class="spread" style="align-items:flex-start;gap:10px"><div><div class="xs muted row" style="gap:4px;align-items:center"><svg class="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg><span>${esc(t("liveNear"))}</span></div><b>${esc(S.locLabel || t("liveNoName"))}</b><div class="xs muted" style="margin-top:2px">${esc(t("liveOn"))} · ${esc(t("liveHint"))}</div></div><div class="stack" style="gap:4px;align-items:flex-end"><button class="link" data-act="live">${esc(t("live").replace(/^.*$/, S.lang === "hi" ? "फिर से लें" : "Refresh"))}</button><button class="link mut" data-act="liveStop">${esc(t("liveStop"))}</button></div></div></div>`
        : `<div class="row wrap"><button class="btn ghost sm" data-act="live"><svg class="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg> ${esc(t("live"))}</button>${S.locMsg ? `<span class="xs muted">${esc(S.locMsg)}</span>` : ""}</div>`}
      <div class="notice xs">${esc(t("directoryOnly"))}</div>
      ${srvHead}<div class="list" aria-live="polite" aria-busy="${S.loading || S.srBusy ? "true" : "false"}">${S.loading || (S.srBusy && !srv) ? `<div class="skel" role="status" aria-label="${esc(t("loading"))}"><i></i><i></i><i></i></div>` : S.listErr ? `<div class="card" style="text-align:center"><p>${esc(t("loadFail"))}</p><button class="btn sm" data-act="retry">${esc(t("retry"))}</button></div>` : cards || `<div class="card" style="text-align:center"><p class="empty" style="margin:0 0 6px">${S.q.trim() ? esc(t("noResultsFor")) + " <b>“" + esc(S.q.trim()) + "”</b>" : esc(t("noResults"))}</p>${S.q.trim() || f !== "all" ? `<button class="btn ghost sm" data-act="clearFilters">${esc(t("clearFilters"))}</button>` : ""}</div>`}</div></div>`;
  },

  account(){
    const isPartner = S.role === "partner";
    const a = S.acct || {}, ph = String(a.phone || "").replace(/\D/g, "").slice(-10);
    const stKey = { pending:"stPending", active:"stActive", suspended:"stSuspended", paused:"stPaused", rejected:"stRejected" }[S.myStatus];
    const prof = S.acctLoading && !S.acct ? `<div class="card"><p class="muted small" style="margin:0">${esc(t("loading"))}</p></div>` : `<div class="card gap8"><div class="spread"><h3 style="margin:0">${esc(t("myProfile"))}</h3><button class="link" data-act="editProfile">${esc(t("editProfile"))}</button></div>
      <div class="small"><b>${esc(a.name || t("notSet"))}</b></div>
      <div class="small muted">${ph ? "+91 " + esc(ph.slice(0, 5) + " " + ph.slice(5)) : esc(S.mobile ? "+91 " + S.mobile : "")}</div>
      ${a.email ? `<div class="small muted">${esc(a.email)}</div>` : ""}</div>`;
    return `<div class="screen">${topbar(true)}<div class="stack"><h2>${esc(t("account"))}</h2>
      ${api.signedIn || DEMO ? prof : ""}
      <div class="card"><div class="spread"><span>${esc(t("language"))}</span>${langSeg()}</div></div>
      ${isPartner && stKey ? `<div class="card"><div class="spread"><span>${esc(t("listingStatus"))}</span><span class="tag">${esc(t(stKey))}</span></div></div>` : ""}
      ${isPartner ? `<button class="btn" data-act="editListing">${esc(t("editListing"))}</button>
      ${S.myStatus === "active" || S.myStatus === "paused" ? `<button class="btn ghost" data-act="togglePause">${esc(t(S.myStatus === "paused" ? "resumeListing" : "pauseListing"))}</button><p class="xs muted">${esc(t("pauseNote"))}</p>` : ""}
      <div class="card"><div class="spread"><span>${esc(t("yourPhone"))}</span><label class="switch"><input type="checkbox" id="phoneAcc" ${S.phonePublic ? "checked" : ""}><i></i></label></div>${S.lastChange ? `<p class="xs muted" style="margin-top:8px">${esc(t("lastChange"))}${esc(new Date(S.lastChange).toLocaleString())}</p>` : ""}</div>
      <button class="btn danger" data-act="remove">${esc(t("removeListing"))}</button>` : ""}
      <div class="card gap8"><h3>${esc(t("help"))}</h3><p class="small">${esc(t("directoryOnly"))}</p>
        <p class="small"><b>${esc(t("grievance"))}:</b> <a href="mailto:${GRIEVANCE_EMAIL}">${GRIEVANCE_EMAIL}</a></p><p class="xs muted">${esc(t("grievanceSla"))}</p><p class="xs">${legalLinks()}</p></div>
      <button class="btn ghost" data-act="signOut">${esc(t("signOut"))}</button>
      <button class="btn danger" data-act="deleteAccount">${esc(t("deleteAcc"))}</button><p class="xs muted">${esc(t("deleteNote"))}</p></div></div>`;
  },
};

/* ---------------- sheets ---------------- */
function openSheet(html){
  const root = $("#sheet-root");
  root.innerHTML = `<div class="scrim" data-close="1"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
}
const closeSheet = () => { $("#sheet-root").innerHTML = ""; };

function precallSheet(p){
  openSheet(`<div class="stack"><h2>${esc(t("precallTitle"))}</h2><p>${esc(t("precall"))}</p>
    <label class="check"><input type="checkbox" id="pcOk"><span>${esc(t("precallCheck"))}</span></label>
    <button class="btn" id="pcGo" disabled aria-describedby="pcHint">${esc(t("callNow"))}</button><p class="xs muted" id="pcHint">${esc(t("tickToCall"))}</p><button class="btn ghost" data-close="1">${esc(t("cancel"))}</button></div>`);
  const cb = $("#pcOk"), go_ = $("#pcGo");
  cb.onchange = () => { go_.disabled = !cb.checked; const h = $("#pcHint"); if (h) h.hidden = cb.checked; };
  go_.onclick = async () => {
    go_.disabled = true;
    const r = await repo.reveal(p.id);
    if (r.status === "ok") {
      openSheet(`<div class="stack" style="text-align:center"><p class="muted">${esc(p.full_name)}</p><div class="bignum">${esc(r.phone)}</div>
        <a class="btn" href="tel:${esc(String(r.phone).replace(/[^+\d]/g, ""))}">${esc(t("callNow"))}</a><button class="btn ghost" data-close="1">${esc(t("cancel"))}</button></div>`);
    } else {
      closeSheet();
      toast(r.status === "rate_limited" ? t("rateLimited") : r.status === "not_signed_in" ? t("signIn") : r.status === "network" ? t("netErr") : t("unavailable"));
      if (r.status === "not_signed_in") go("role");
    }
  };
}

function reportSheet(p){
  const reasons = ["stolen_or_illegal","fake","unsafe_use","wrong_info","other"];
  openSheet(`<div class="stack"><div class="spread"><h2 style="margin:0">${esc(t("reportTitle"))}</h2><button class="link" data-close="1" aria-label="${esc(t("closeLbl"))}" style="font-size:28px;line-height:1;padding:4px 10px">×</button></div><p class="muted small">${esc(p.full_name)}</p>
    ${reasons.map(r => `<label class="check"><input type="radio" name="rr" value="${r}"><span>${esc(t("r_" + r))}</span></label>`).join("")}
    <div class="field"><label for="rd">${esc(t("details"))}</label><textarea id="rd" rows="3" maxlength="1000"></textarea></div>
    <button class="btn" id="rsub" disabled>${esc(t("submit"))}</button><button class="btn ghost" data-close="1">${esc(t("cancel"))}</button></div>`);
  // Nothing is pre-selected: a report names a serious reason, so the reporter must pick one on purpose.
  document.querySelectorAll('input[name="rr"]').forEach(r => { r.onchange = () => { $("#rsub").disabled = false; }; });
  $("#rsub").onclick = async () => {
    const checked = document.querySelector('input[name="rr"]:checked');
    if (!checked) return;
    const reason = checked.value;
    const ok = await repo.report(p.id, reason, $("#rd").value.trim());
    closeSheet(); toast(ok ? t("reported") : (api.signedIn || DEMO ? t("fail") : t("signIn")));
  };
}

/* ---------------- actions ---------------- */
// One-tap suggestions for the "other work" box (no typing, no AI). Tapping adds the words to the text.
const SVC_CHIPS = {
  tractor:  ["मक्का थ्रेशर", "गेहूं थ्रेशर", "मूंगफली थ्रेशर", "सरसों थ्रेशर", "जुताई", "रोटावेटर", "ट्रॉली", "पानी का टैंकर", "बुवाई"],
  jcb:      ["नींव की खुदाई", "नाली / खेत की खुदाई", "मिट्टी भराई", "रास्ता बनाना", "तालाब खुदाई", "पोकलेन"],
  plumber:  ["नल मरम्मत", "पाइप लीकेज", "बाथरूम फिटिंग", "टंकी साफ़", "RO सर्विस", "मोटर पंप लगाना"],
  electrician: ["घर की वायरिंग", "पंखा / लाइट", "इन्वर्टर", "मोटर रिवाइंडिंग", "ट्यूबवेल कनेक्शन", "सोलर"],
  borewell: ["नया बोरवेल", "बोरवेल फ्लशिंग", "मोटर / पंप मरम्मत", "हैंडपंप", "ट्यूबवेल"],
  construction: ["राजमिस्त्री", "मज़दूर", "छत ढलाई", "प्लास्टर", "पुताई", "टाइल्स"],
  transport: ["ट्रक", "ट्रेलर", "माल ढुलाई", "हाइड्रा / क्रेन", "मिट्टी / रेत ढुलाई"],
  welder:   ["गेट / ग्रिल", "शेड", "ट्रॉली मरम्मत", "थ्रेशर मरम्मत"],
  farm_labour: ["कटाई", "बुवाई", "निराई", "मक्का तुड़ाई", "भराई / लदाई"],
  tractor_mechanic: ["ट्रैक्टर सर्विस", "हाइड्रोलिक", "इंजन काम", "टायर / पंचर"],
  ac_repair: ["AC", "कूलर", "फ्रिज", "वॉशिंग मशीन"],
};
function svcChips(){ return (SVC_CHIPS[S.cat] || []).filter(x => !S.svc.includes(x)); }
async function runSearch(){
  const q = S.q.trim(), cat = S.filter; if (!q) return;
  S.srBusy = true; render();
  const r = await repo.search(q, cat);
  if (S.q.trim() !== q || S.filter !== cat) return;      // user kept typing: newer search will render
  S.srBusy = false; S.sr = r ? { q, cat, ...r } : null; render();
}
async function loadPartners(){
  S.loading = true; render();
  const rows = await repo.list();
  S.listErr = rows === null; if (rows !== null || !S.partners) S.partners = rows || [];
  S.loading = false; render();
}

async function afterLogin(){
  S.otpStage = false;
  await loadCfg();
  const acc = S.invite ? null : await repo.account();
  // my_account() always returns an object, so "registered" means it has a role (a profile row exists)
  if (acc && acc.role) { // already registered: welcome back, straight in, nothing to fill again
    S.role = acc.role; store.set("kaamo.role", S.role); S.profileDone = true;
    if (acc.name) S.name = acc.name;
    toast(t("welcomeBack") + (acc.name ? ", " + String(acc.name).split(" ")[0] : "") + "!");
    // provider who never finished the listing form: carry on with it (ever_listed is false only if no listing row exists at all)
    if (acc.role === "partner" && acc.ever_listed === false && !(BR && ONB)) return gate(() => go("partner"));
    return gate(() => enterDirectory());
  }
  gate(() => go("profile"));  // new person: name and place once, then "what do you want to do?"
}

// Truecaller in a normal Android browser: open Truecaller's sheet by deep link, then ask our server for the result.
async function tcWeb(){
  const fail = d => { S.otpBusy = false; toast(t("tcFail") + (d ? " [" + d + "]" : "")); render(); };
  const rnd = new Uint8Array(24); crypto.getRandomValues(rnd);
  const id = Array.from(rnd, b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
  const base = location.origin + location.pathname.replace(/[^/]*$/, "");
  const q = new URLSearchParams({ type:"btmsheet", requestNonce:id, partnerKey:CFG.tcWebKey, partnerName:"Kaamo", lang:S.lang === "hi" ? "hi" : "en",
    privacyUrl:base + "privacy.html", termsUrl:base + "terms.html", loginPrefix:"getstarted", ctaPrefix:"continue", btnShape:"rounded", skipOption:"useanothernumber", ttl:"60000" });
  window.location = "truecallersdk://truesdk/web_verify?" + q.toString();
  await new Promise(r => setTimeout(r, 900));
  if (!BR && document.hasFocus()) return fail("no Truecaller app");   // app not installed: carry on with OTP
  const call = body => fetch(CFG.url + "/functions/v1/truecaller-web", { method:"POST", headers:{ "apikey":CFG.anonKey, "Content-Type":"application/json" }, body:JSON.stringify(body) }).then(r => r.json()).catch(() => null);
  for (let i = 0; i < 25; i++) {            // about 75 seconds
    await new Promise(r => setTimeout(r, 3000));
    const j = await call({ poll:id });
    if (!j) continue;
    if (j.status === "rejected") { S.otpBusy = false; return render(); }
    if (j.status === "error") return fail("server");
    if (j.status === "ready") {
      if (!api.save(j)) return fail("session");
      S.mobile = j.mobile || S.mobile; S.otpBusy = false;
      S.tcName = j.name || ""; S.tcEmail = j.email || ""; if (S.tcName) S.name = S.tcName;
      return afterLogin();
    }
  }
  fail("timeout");
}

async function loadCfg(){ try { CFG_LIVE = await repo.config() || DEFAULT_CFG; } catch(e){ CFG_LIVE = DEFAULT_CFG; } if (!cats().find(c => c.code === S.cat)) S.cat = (cats()[0] || {}).code; }

// Policy gate: a new user who ticked the box on the sign-in screen is recorded silently.
// Returning users see the "terms changed" screen when the version changed or a year has passed.
async function gate(next){
  let st = null; try { st = await repo.policy(); } catch(e){}
  if (st && st.needs_accept) {
    if (!st.accepted_version) { await repo.consent("TermsAndPrivacy", "Granted", st.current_version); }
    else { S.policy = st; S.afterPolicy = next; S.policyOk = false; return go("policy"); }
  }
  next();
}

const noticeHtml = () => { const n = S.notice; if (!n) return ""; const m = (S.lang === "hi" ? (n.hi || n.en) : (n.en || n.hi)) || ""; return m ? `<div class="notice small ${n.level === "warn" ? "warn" : ""}" role="status">${esc(m)}</div>` : ""; };
async function enterDirectory(){
  if (BR && ONB) { bridge("setRole", S.role || "customer"); return bridge("done", !!S.phonePublic); } // hand back to the app
  if (S.preCat && catBy(S.preCat)) S.filter = S.preCat; // arrived from a landing-page job link
  S.preCat = null;
  go("directory");
  loadPartners();
  repo.notice().then(n => { S.notice = n; if (S.screen === "directory") render(); });
  S.myStatus = null;
  if (api.signedIn && !DEMO && S.role === "partner") repo.myPartner().then(r => {
    S.myStatus = r && r.data ? r.data.status : null; if (S.screen === "directory") render();
    statusNotice(S.myStatus);
  });
}

// Tell a provider once when the admin approved, rejected or suspended the listing (in-app message, no push).
function statusNotice(now){
  if (!now || now === "removed") return;
  let before = null; try { before = store.get("kaamo.lastStatus"); } catch(e){}
  store.set("kaamo.lastStatus", now);
  if (!before || before === now || !["active","rejected","suspended"].includes(now)) return;
  const k = { active:["nAppr","nApprB"], rejected:["nRej","nRejB"], suspended:["nSusp","nSuspB"] }[now];
  openSheet(`<div class="stack"><h2>${esc(t(k[0]))}</h2><p>${esc(t(k[1]))}</p><button class="btn" data-close="1">${esc(t("ok"))}</button></div>`);
}

const otpWait = () => Math.max(0, 30 - Math.floor((Date.now() - (S.otpAt || 0)) / 1000));
function startOtpTimer(){
  clearInterval(startOtpTimer.i);
  startOtpTimer.i = setInterval(() => {
    const b = document.getElementById("resendBtn"), w = otpWait();
    if (!b || !w) { clearInterval(startOtpTimer.i); if (b) render(); return; }
    b.textContent = t("resendIn") + " " + w + "s";
  }, 1000);
}
const SAVE_ACTS = new Set(["partnerFinish","saveCustomer","saveProfile","saveMyProfile","deleteConfirm","togglePause","remove","sendOtp","verify","policyAccept"]);
const actions = {
  back(){
    if (S.screen === "partner" && S.pstep > 0) { syncPartner(); S.pstep--; S.err = {}; return render(); }
    if (S.screen === "partner" && S.editing && !BR) { S.editing = false; return go("account"); }
    if (BR && !ONB && (S.screen === "partner" || S.screen === "policy")) return bridge("close");
    const prev = { policy:"auth", auth:"lang", profile:"auth", intent:"profile", customer:"auth", partner:S.profileDone && !S.invite && !S.role_given ? "intent" : "auth", declaration:"partner", consent:"declaration", account:"directory" }[S.screen];
    if (S.screen === "auth" && S.otpStage) { S.otpStage = false; return render(); }
    go(prev || "lang");
  },
  authSwitch(){ S.authMode = S.authMode === "email" ? "phone" : "email"; S.err = {}; render(); },
  async sendOtp(){
    const em = S.authMode === "email" && S.role !== "partner";
    if (em) S.email = ($("#email").value || "").trim().toLowerCase(); else S.mobile = ($("#mobile").value || "").replace(/\D/g, "");
    S.termsOk = $("#terms").checked; S.err = {};
    if (em ? !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(S.email) : !validMobile(S.mobile)) S.err[em ? "email" : "mobile"] = t(em ? "emailBad" : "mobileBad");
    if (!S.termsOk) S.err.terms = t("tick");
    if (S.err.mobile || S.err.email || S.err.terms) return render();
    S.otpBusy = true; render();
    const ok = await repo.sendOtp(S.mobile, em ? S.email : null);
    S.otpBusy = false;
    if (ok) { S.otpStage = true; S.err = {}; S.otpAt = Date.now(); startOtpTimer(); } else S.err[em ? "email" : "mobile"] = t("otpFail");
    render();
  },
  changeNum(){ S.otpStage = false; S.otpVal = ""; render(); },
  async resendOtp(){
    if (otpWait() || S.otpBusy) return;
    const em = S.authMode === "email" && S.role !== "partner";
    S.otpBusy = true;
    const ok = await repo.sendOtp(S.mobile, em ? S.email : null);
    S.otpBusy = false; S.otpAt = Date.now(); startOtpTimer();
    S.err.otp = ok ? "" : t("otpFail"); render();
  },
  async verify(){
    const code = ($("#otp").value || "").trim();
    S.otpVal = code;   // keep what was typed while the screen redraws
    S.otpBusy = true; render();
    const ok = await repo.verifyOtp(S.mobile, code, S.authMode === "email" && S.role !== "partner" ? S.email : null);
    S.otpBusy = false;
    if (!ok) { S.err.otp = t("otpBad"); return render(); }
    S.otpVal = "";
    afterLogin();
  },
  truecaller(){
    S.termsOk = $("#terms") ? $("#terms").checked : S.termsOk; S.err = {};
    if (!S.termsOk) { S.err.terms = t("tick"); return render(); }
    S.mobile = ($("#mobile") ? $("#mobile").value : S.mobile).replace(/\D/g, "");
    S.otpBusy = true; render();
    tcWeb();   // same Truecaller web flow in the browser and inside the app
  },
  async policyAccept(){
    if (!$("#polOk").checked) { S.err.pol = t("tick"); S.policyOk = false; return render(); }
    await repo.consent("TermsAndPrivacy", "Granted", S.policy.current_version);
    const next = S.afterPolicy; S.afterPolicy = null; S.policyOk = false; if (next) next();
  },
  async saveCustomer(){
    S.name = ($("#name").value || ""); S.area = ($("#area").value || "");
    S.cmobile = ($("#cmobile").value || "").replace(/\D/g, "");
    if (!S.name.trim()) { S.err.name = t("required"); return render(); }
    if (S.cmobile && !validMobile(S.cmobile)) { S.err.cmobile = t("mobileBad"); return render(); }
    if (!(await repo.saveCustomer())) return toast(t("fail"));
    enterDirectory();
  },
  addChip(el){
    syncPartner(); const x = svcChips()[+el.dataset.chip];
    if (x) S.svc = (S.svc.trim() ? S.svc.trim().replace(/[,،]\s*$/, "") + ", " : "") + x;
    if (S.svc.length > 300) S.svc = S.svc.slice(0, 300);
    render();
  },
  addXcat(){
    syncPartner(); const v = ($("#xcatSel") || {}).value;
    if (v && !S.xcats.includes(v) && S.xcats.length < 8) S.xcats.push(v);
    render();
  },
  addArea(){
    const v = ($("#areaIn").value || "").trim(); syncPartner();
    if (v) { if (flagged(v)) { S.err.areas = t("flagged"); return render(); } S.areas.push(v); S.err = {}; }
    render();
  },
  async gps(){
    syncPartner();
    try {
      const p = await getPosition(); S.lat = round2(p.lat); S.lng = round2(p.lng); S.gpsMsg = t("gpsSet");
    } catch(e){ S.gpsMsg = t("gpsFail"); }
    render();
  },
  async useLoc(){
    syncPartner();
    const g = S.geo; g.busy = true; g.msg = t("locFinding"); render();
    let pos;
    try { pos = await getPosition(); } catch(e){ g.busy = false; g.msg = t("gpsFail"); return render(); }
    S.lat = round2(pos.lat); S.lng = round2(pos.lng); S.gpsMsg = t("gpsSet");
    const rv = await repo.geoReverse(pos.lat, pos.lng);
    let filled = 0;
    if (rv) {
      const st = G.pick(g.states, [rv.state]);
      if (st) { await geoSet("state", st.code); filled++;
        const di = G.pick(g.districts, [rv.district, rv.county], true);
        if (di) { await geoSet("district", di.code); filled++;
          const te = G.pick(g.tehsils, [rv.county, rv.town, rv.district, rv.suburb, rv.village]);
          if (te) { await geoSet("tehsil", te.code); filled++;
            const vi = G.pick(g.villages, [rv.village, rv.suburb]);
            if (vi) { pickVillage(vi, false); filled++; }
          }
        }
      }
    }
    g.busy = false;
    g.msg = geoClosed() ? closedMsg(geoClosed()) : filled >= 4 ? t("locDone") : filled > 0 ? t("locPart") : t("locFail");
    render();
  },
  vChange(){ S.vcode = null; S.village = ""; S.vq = ""; render(); },
  vFree(){ S.vfree = true; S.vcode = null; S.village = ""; render(); },
  vList(){ S.vfree = false; S.village = ""; render(); },
  partnerBack(){ syncPartner(); if (S.pstep > 0) { S.pstep--; S.err = {}; render(); } },
  partnerNext(){
    syncPartner(); S.err = {};
    const list = pSteps(), key = list[S.pstep], last = S.pstep >= list.length - 1;
    if (key === "name" && !S.name.trim()) S.err.name = t("required");
    if (key === "work" && !S.catSet) S.err.work = t("required");
    if (key === "place") {
      if (!S.profileDone && geoNeeded() && !S.geo.off && !S.geo.sc) S.err.state = t("required");
      if (!S.profileDone && geoClosed()) S.err.closed = closedMsg(geoClosed());
      if (!S.profileDone && fstate("village") === "required" && !(S.vcode || S.village.trim())) S.err.village = t("required");
      if (!S.profileDone && fstate("district") === "required" && !S.district.trim()) S.err.district = t("required");
      if (fstate("areas") === "required" && !S.areas.length) S.err.areas = t("required");
      if (fstate("gps") === "required" && S.lat == null) S.err.gps = t("gpsFail");
    }
    if (key === "more") {
      if (fstate("rate") === "required" && !S.rate.trim()) S.err.rate = t("required");
      customFor(S.cat).forEach(cf => {
        const v = (S.extra[cf.id] ?? "").toString().trim();
        if (cf.required && !v) S.err["cf_" + cf.id] = t("required");
        else if (v && cf.type === "number" && !/^-?\d{1,12}(\.\d{1,4})?$/.test(v)) S.err["cf_" + cf.id] = t("required");
        else if (v && cf.type === "text" && flagged(v)) S.err["cf_" + cf.id] = t("flagged");
      });
    }
    if (flagged([...S.subs, ...S.areas, S.rate, S.village, S.svc].join(" "))) S.err[key === "place" ? "areas" : key === "more" ? "rate" : "name"] = t("flagged");
    if (Object.keys(S.err).length) return render();
    if (!last) { S.pstep++; return render(); }
    go("declaration");
  },
  declNext(){
    syncDecl(); S.err = {};
    const c = catBy(S.cat);
    if (c.vehicle) {
      if (!S.rc.trim()) S.err.rc = t("required");
      if (!futureDate(S.insurance)) S.err.insurance = t("dateBad");
      if (c.fitness && !futureDate(S.fitnessDate)) S.err.fitnessDate = t("dateBad");
    }
    if (!S.declOk) S.err.decl = t("tick");
    if (Object.keys(S.err).length) return render();
    repo.consent("PartnerDeclaration", "Granted", VER);
    go("consent");
  },
  async partnerFinish(){
    S.phonePublic = $("#phonePub").checked;
    const sv = await repo.savePartner();
    if (!sv.ok) {
      const m = sv.err || "";
      return toast(/invite_invalid/.test(m) ? t("inviteInvalid") : /invite_mobile/.test(m) ? t("inviteMobile") : /invite_required/.test(m) ? t("inviteRequired") : /prohibited/.test(m) ? t("flagged") : /area_closed/.test(m) ? t("areaClosed") : t("fail"));
    }
    if (S.phonePublic) { S.lastChange = new Date().toISOString(); await repo.consent("PublicDirectoryPhone", "Granted", VER); }
    S.pstep = 0;
    if (S.editing) { S.editing = false; toast(t("editSaved")); }
    if (BR && !ONB) return bridge("done", S.phonePublic);
    if (!DEMO) { const mp = await repo.myPartner(); if (mp && mp.data && mp.data.status === "pending") return go("pending"); }
    enterDirectory();
  },
  retry(){ loadPartners(); },
  clearFilters(){ S.q = ""; S.filter = "all"; S.sr = null; render(); },
  pickLang(el){   // select in place: nothing is re-rendered, so nothing moves
    S.lang = el.dataset.v; document.documentElement.lang = S.lang;
    document.querySelectorAll('.lp-card[data-act="pickLang"]').forEach(c => { const on = c.dataset.v === S.lang; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
    const hi = S.lang === "hi", g = document.getElementById("lpGoT"), n = document.getElementById("lpNote");
    if (g) g.textContent = hi ? "हिंदी में आगे बढ़ें" : "Continue in English";
    if (n) n.textContent = hi ? "आप भाषा कभी भी सेटिंग्स में बदल सकते हैं" : "You can change your language anytime in Settings";
  },
  langContinue(){ bridge("setLanguage", S.lang); store.set("kaamo.lang", S.lang); store.set("kaamo.langSet", "1"); go("auth"); },
  async saveProfile(){
    S.name = ($("#name") ? $("#name").value : S.tcName || S.name || "").trim(); syncPartner();
    if (!geoNeeded()) S.area = ($("#area").value || "").trim();
    S.err = {};
    if (!S.name) S.err.name = t("required");
    if (geoNeeded() && !S.geo.off && !S.geo.sc) S.err.state = t("required");
    if (geoClosed()) S.err.closed = closedMsg(geoClosed());
    const place = geoNeeded() ? [S.village, S.district].filter(x => x && x.trim()).join(", ") : S.area;
    if (!place) S.err[geoNeeded() ? "village" : "area"] = t("required");
    if (flagged(place + " " + S.name)) S.err.name = t("flagged");
    if (Object.keys(S.err).length) return render();
    S.area = place; S.cmobile = "";
    if (!(await repo.saveCustomer())) return toast(t("fail"));
    if (S.tcEmail) repo.updateProfile(null, S.tcEmail);   // e-mail from Truecaller, saved for legal notices
    S.profileDone = true; S.pstep = 0;
    if (S.role === "partner") return go("partner");   // invite link or landing-page link: already known to be a provider
    if (S.role === "customer") { store.set("kaamo.role", "customer"); return enterDirectory(); }
    go("intent");
  },
  intent(el){
    S.role = el.dataset.v; store.set("kaamo.role", S.role);
    if (S.role === "partner") return go("partner");
    enterDirectory();
  },
  pendOk(){ enterDirectory(); },
  async live(){
    try {
      S.locMsg = t("liveFinding"); render();
      const p = await getPosition(); S.userLoc = { lat:p.lat, lng:p.lng }; S.locMsg = t("liveOn"); S.locLabel = "";
      repo.geoReverse(p.lat, p.lng).then(a => {
        if (!a) return;
        const label = [a.village || a.suburb || a.town, a.county && a.county !== a.town ? a.county : null, a.district, a.state].filter((x, i, arr) => x && arr.indexOf(x) === i).slice(0, 3).join(", ");
        if (label && S.userLoc) { S.locLabel = label; if (S.screen === "directory") render(); }
      });
      await loadPartners();
    } catch(e){ S.locMsg = t("liveFail"); render(); }
  },
  wopen(el){ S.wopen = S.wopen === el.dataset.g ? "" : el.dataset.g; render(); },
  workChange(){ syncPartner(); S.catSet = false; S.wq = ""; S.err = {}; render(); },
  liveStop(){ S.userLoc = null; S.locLabel = ""; S.locMsg = ""; loadPartners(); },
  async account(){
    S.acctLoading = true; go("account");
    if (api.signedIn && !DEMO && S.role === "partner") repo.myPartner().then(r => { if (r && r.data) { S.myStatus = r.data.status; if (S.screen === "account") render(); } });
    const a = await repo.account();
    S.acctLoading = false; if (a) S.acct = a;
    if (S.screen === "account") render();
  },
  editProfile(){
    const a = S.acct || {};
    openSheet(`<div class="stack"><h3>${esc(t("editProfile"))}</h3>${field("pfName", t("yourName"), a.name || "", { max:80 })}${field("pfEmail", t("emailLbl"), a.email || "", { max:254, ph:"name@example.com" })}
      <button class="btn" data-act="saveMyProfile">${esc(t("saveBtn"))}</button><button class="btn ghost" data-close="1">${esc(t("cancel"))}</button></div>`);
  },
  async saveMyProfile(){
    const name = ($("#pfName").value || "").trim(), email = ($("#pfEmail").value || "").trim().toLowerCase();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast(t("badEmail"));
    if (!(await repo.updateProfile(name || null, email || null))) return toast(t("fail"));
    S.acct = { ...(S.acct || {}), name: name || (S.acct || {}).name, email: email || (S.acct || {}).email };
    closeSheet(); render(); toast(t("saved") || "OK");
  },
  async editListing(){
    const r = await repo.myPartner();
    if (!r) return toast(t("editFail"));
    const d = r.data;
    if (!d || !d.category) return toast(t("editNone"));
    const dmy = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ""); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; };
    Object.assign(S, { editing:true, catSet:true, wq:"", pstep:0, err:{}, name:d.full_name || "", cat:d.category, subs:d.sub_categories || [], areas:d.service_areas || [],
      cev:d.cev_use || "on_site", rate:d.indicative_rate || "", rc:d.rc_number || "", insurance:dmy(d.insurance_until), fitnessDate:dmy(d.fitness_until),
      village:d.village || "", district:d.district || "", tehsil:d.tehsil || "", stateName:d.state || "", vcode:d.village_code || null, vq:"", vfree:!d.village_code && !!d.village,
      xcats:[], svc:"", lat:d.latitude, lng:d.longitude, extra:d.extra || {}, phonePublic:!!d.phone_public, noticeLang:d.notice_language || S.noticeLang, noticeTouched:!!d.notice_language, declOk:false });
    if (!DEMO) { const si = await api.rpc("get_my_search_info", {}); if (si.ok && si.json) { S.xcats = si.json.extra_categories || []; S.svc = si.json.services_text || ""; } }
    const g = S.geo;
    if (d.state_code && !DEMO) {
      g.sc = d.state_code; g.dc = d.district_code || 0; g.tc = d.tehsil_code || 0;
      g.districts = (await repo.geoUnits("D", g.sc)) || [];
      g.tehsils = g.dc ? (await repo.geoUnits("T", g.dc)) || [] : [];
      g.villages = g.tc ? (await repo.geoVillages(g.tc)) || [] : [];
    }
    go("partner");
  },
  async remove(){
    if (!confirm(t("removeAsk"))) return;
    if (!(await repo.remove())) return toast(t("fail"));
    S.phonePublic = false; S.lastChange = new Date().toISOString();
    repo.consent("PublicDirectoryPhone", "Withdrawn", VER);
    toast(t("removed")); go("directory"); loadPartners();
  },
  signInExisting(){ S.role = null; S.otpStage = false; S.err = {}; go("auth"); },
  deleteAccount(){   // an in-app confirmation sheet (the browser's confirm() is blocked or auto-dismissed in some WebViews)
    openSheet(`<div class="stack"><h2>${esc(t("deleteAcc"))}</h2><p>${esc(t("deleteAsk"))}</p>
      <button class="btn danger" data-act="deleteConfirm">${esc(t("deleteAcc"))}</button><button class="btn ghost" data-close="1">${esc(t("cancel"))}</button></div>`);
  },
  async deleteConfirm(){
    closeSheet();
    if (!(await repo.deleteAccount())) return toast(t("deleteFail"));
    api.clear(); store.del("kaamo.role"); S.role = null; S.partners = []; S.name = ""; S.phonePublic = false;
    toast(t("deleted")); go("role");
  },
  async togglePause(){
    const pause = S.myStatus !== "paused";
    if (!(await repo.setPaused(pause))) return toast(t("pauseFail"));
    S.myStatus = pause ? "paused" : "active"; toast(t(pause ? "pausedOk" : "resumedOk")); render();
  },
  signOut(){ api.clear(); store.del("kaamo.role"); S.role = null; S.partners = []; go("role"); },
};

function syncPartner(){
  const v = id => { const e = document.getElementById(id); return e ? e.value : null; };
  const set = (k, id) => { const x = v(id); if (x !== null) S[k] = x; };
  set("name","name"); set("village","village"); set("district","district"); set("rate","rate"); set("svc","svc");
  document.querySelectorAll("[data-cf]").forEach(e => { S.extra[e.dataset.cf] = e.value; });
}
function syncDecl(){
  const v = id => { const e = document.getElementById(id); return e ? e.value.trim() : null; };
  const r = v("rc"); if (r !== null) S.rc = r;
  const i = v("insurance"); if (i !== null) S.insurance = i;
  const f = v("fitnessDate"); if (f !== null) S.fitnessDate = f;
  const d = document.getElementById("declOk"); if (d) S.declOk = d.checked;
}

/* ---------------- render + events ---------------- */
function render(){
  const keep = document.activeElement && document.activeElement.id;
  const caret = keep && document.activeElement.selectionStart;
  $("#app").innerHTML = views[S.screen]();
  document.title = APP_NAME;
  if (keep) { const e = document.getElementById(keep); if (e) { e.focus(); try { if (caret != null) e.setSelectionRange(caret, caret); } catch(_){} } }
}

document.addEventListener("click", e => {
  const el = e.target.closest("[data-lang],[data-act],[data-role],[data-cat],[data-pick],[data-rm],[data-rmx],[data-filter],[data-call],[data-report],[data-nl],[data-close],[data-vpick]");
  if (!el) return;
  if (el.dataset.vpick) { const v = S.geo.villages.find(x => x.code === +el.dataset.vpick); if (v) { syncPartner(); pickVillage(v, true); render(); } return; }
  if (el.dataset.close && (el.classList.contains("scrim") ? e.target === el : true)) { if (el.dataset.close) return closeSheet(); }
  if (el.dataset.lang) return setLang(el.dataset.lang);
  if (el.dataset.act) {
    const fn = actions[el.dataset.act]; if (!fn) return;
    if (!SAVE_ACTS.has(el.dataset.act)) return fn(el);
    if (S.actBusy) return;            // ignore repeated taps while one save is running
    S.actBusy = true;
    const label = el.textContent; if (!/^(sendOtp|verify)$/.test(el.dataset.act)) { el.disabled = true; el.textContent = t("saving"); }
    el.setAttribute("aria-busy", "true");
    return Promise.resolve(fn(el)).finally(() => { S.actBusy = false; if (el.isConnected) { el.disabled = false; el.textContent = label; el.removeAttribute("aria-busy"); } });
  }
  if (el.dataset.role) {
    S.role = el.dataset.role; S.otpStage = false;
    if (api.signedIn && !DEMO) { store.set("kaamo.role", S.role); return gate(() => go(S.role === "partner" ? "partner" : "customer")); }
    return go("auth");
  }
  if (el.dataset.pick) { syncPartner(); S.cat = el.dataset.pick; S.subs = el.dataset.psub ? [el.dataset.psub] : []; S.catSet = true; S.wq = ""; S.err = {}; return render(); }
  if (el.dataset.cat) { syncPartner(); S.cat = el.dataset.cat; S.subs = []; S.err = {}; return render(); }
  if (el.dataset.rm) { syncPartner(); S.areas.splice(+el.dataset.rm, 1); return render(); }
  if (el.dataset.rmx) { syncPartner(); S.xcats.splice(+el.dataset.rmx, 1); return render(); }
  if (el.dataset.filter) { S.filter = el.dataset.filter; if (S.q.trim()) runSearch(); return render(); }
  if (el.dataset.nl) { syncDecl(); S.noticeLang = el.dataset.nl; S.noticeTouched = true; return render(); }
  const p = S.partners.find(x => x.id === (el.dataset.call || el.dataset.report));
  if (p && el.dataset.call) return precallSheet(p);
  if (p && el.dataset.report) return reportSheet(p);
});

document.addEventListener("change", async e => {
  const el = e.target;
  clearFieldErr(el);
  if (el.dataset && el.dataset.sub) { syncPartner(); const s = el.dataset.sub; S.subs = el.checked ? [...S.subs, s] : S.subs.filter(x => x !== s); return; }
  if (el.dataset && el.dataset.geo) {
    syncPartner();
    const level = { geoState:"state", geoDistrict:"district", geoTehsil:"tehsil" }[el.dataset.geo];
    await geoSet(level, +el.value || 0); S.err = {}; return render();
  }
  if (el.name === "cev") { S.cev = el.value; return; }
  if (el.dataset && el.dataset.cf) { S.extra[el.dataset.cf] = el.value; return; }
  if (el.id === "phoneAcc") {
    const v = el.checked;
    if (await repo.setPhone(v)) { S.phonePublic = v; S.lastChange = new Date().toISOString(); repo.consent("PublicDirectoryPhone", v ? "Granted" : "Withdrawn", VER); toast(t("saved")); render(); }
    else { el.checked = !v; toast(t("fail")); }
  }
});

// Dates: numeric keyboard has no "/", so add it automatically (DD/MM/YYYY).
const fmtDate = v => { const d = v.replace(/\D/g, "").slice(0, 8); return d.length > 4 ? d.slice(0,2) + "/" + d.slice(2,4) + "/" + d.slice(4) : d.length > 2 ? d.slice(0,2) + "/" + d.slice(2) : d; };
// A red error disappears as soon as the user starts fixing that field (no re-render, so the keyboard stays open).
const ERR_KEY = { geoState:"state", geoDistrict:"district", vq:"village" };
const clearFieldErr = el => {
  const key = ERR_KEY[el.id] || el.id;
  if (!key || !S.err[key]) return;
  delete S.err[key];
  const f = el.closest(".field, .card");
  if (f) { f.classList.remove("err"); const m = f.querySelector(".errtxt"); if (m) m.remove(); }
};
document.addEventListener("input", e => {
  clearFieldErr(e.target);
  if (e.target.id === "insurance" || e.target.id === "fitnessDate") { const f = fmtDate(e.target.value); if (f !== e.target.value) e.target.value = f; }
  if (e.target.id === "q") { S.q = e.target.value; clearTimeout(S.srTimer); if (!S.q.trim()) { S.sr = null; S.srBusy = false; } else S.srTimer = setTimeout(runSearch, 400); render(); }
  if (e.target.id === "vq") { S.vq = e.target.value; render(); }
  if (e.target.id === "wq") { S.wq = e.target.value; render(); }
});

// Hardware back button in the app: returns true when the page handled it, false to let the app leave.
window.kaamoBack = () => {
  if (BR && S.screen === "partner" && S.pstep > 0) { actions.back(); return true; }
  if (!BR || (!ONB && ["partner","policy","splash"].includes(S.screen)) || ["lang","splash"].includes(S.screen)) return false;
  actions.back(); return true;
};

/* ---------------- boot ---------------- */
api.load();
document.documentElement.lang = S.lang;
render();
(async () => {
  const code = (new URLSearchParams(location.search).get("invite") || "").trim();
  if (code) {
    const inv = await repo.getInvite(code);
    if (inv && inv.status === "ok") {
      S.invite = { code, name:inv.name || "" }; S.role = "partner"; if (inv.name) S.name = inv.name;
      await loadCfg(); if (inv.category && cats().find(c => c.code === inv.category)) S.cat = inv.category;
    } else toast(t("inviteInvalid"));
  }
  if (BR && !ONB) { // inside the Android app: straight to the form, no splash, role or sign-in screens
    S.role = "partner";
    if (!api.signedIn && !DEMO) return bridge("close");
    await loadCfg();
    if (QS.get("edit") === "1") return gate(() => actions.editListing());
    return gate(() => go("partner"));
  }
  // Landing-page links: ?role=customer|partner and ?cat=<category code>
  const qRole = QS.get("role"); const roleGiven = qRole === "customer" || qRole === "partner";
  if (roleGiven && !S.invite) { S.role = qRole; store.set("kaamo.role", qRole); }
  const qCat = (QS.get("cat") || "").trim(); if (/^[a-z0-9_]{2,30}$/.test(qCat)) S.preCat = qCat;
  await new Promise(r => setTimeout(r, 1000));
  if (api.signedIn && !DEMO) {
    const acc = await repo.account();
    if (acc && acc.role && !S.invite && (!S.role || acc.role === "partner" || acc.role === S.role)) { S.role = acc.role; store.set("kaamo.role", S.role); }
    if (S.role) {
      await loadCfg();
      const needForm = S.invite || (roleGiven && S.role === "partner" && !(acc && acc.has_listing)) || (acc && acc.role === "partner" && acc.ever_listed === false && S.role === "partner");
      return gate(() => needForm ? go("partner") : enterDirectory());
    }
  }
  go(S.invite || roleGiven || (store.get("kaamo.langSet") || (BR && QS.get("langSet"))) ? "auth" : "lang");
})();
})();
