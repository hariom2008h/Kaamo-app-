(() => {
"use strict";
const CFGX = window.KAAMO_CONFIG || {};
// Demo mode only when Supabase is not configured, or when testing on this computer. On the live site ?demo does nothing.
const LOCAL = ["localhost","127.0.0.1"].includes(location.hostname);
const DEMO = !CFGX.url || !CFGX.anonKey || (LOCAL && /[?&]demo\b/.test(location.search));
const BUILTIN = ["plumber","electrician","construction","borewell","jcb","tractor","transport"];
const LOCK_VEHICLE = ["borewell","jcb","tractor","transport"], LOCK_FIT = ["borewell","jcb","transport"];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k,v){ try { localStorage.setItem(k,v); } catch(e){} }, del(k){ try { localStorage.removeItem(k); } catch(e){} } };
const clone = o => JSON.parse(JSON.stringify(o));
function toast(m){ const el = $("#toast"); el.textContent = m; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 3500); }

/* ---------- backend ---------- */
const sess = { s:null, load(){ try { this.s = JSON.parse(store.get("kaamo.session") || "null"); } catch(e){ this.s = null; } },
  save(j){ if (!j || !j.access_token) return false; this.s = { access_token:j.access_token, refresh_token:j.refresh_token }; store.set("kaamo.session", JSON.stringify(this.s)); return true; },
  clear(){ this.s = null; store.del("kaamo.session"); } };
async function raw(path, body, bearer){
  try {
    const r = await fetch(CFGX.url + path, { method:"POST", headers:{ apikey:CFGX.anonKey, "Content-Type":"application/json", Authorization:"Bearer " + (bearer || CFGX.anonKey) }, body:JSON.stringify(body || {}) });
    const t = await r.text(); let json = null; try { json = t ? JSON.parse(t) : null; } catch(e){}
    return { ok:r.ok, code:r.status, json };
  } catch(e){ return { ok:false, code:-1, json:null }; }
}
async function rpc(fn, args){
  if (!sess.s) return { ok:false, code:401, json:null };
  let r = await raw("/rest/v1/rpc/" + fn, args, sess.s.access_token);
  if (r.code === 401 && sess.s.refresh_token) {
    const t = await raw("/auth/v1/token?grant_type=refresh_token", { refresh_token:sess.s.refresh_token });
    if (t.ok && sess.save(t.json)) r = await raw("/rest/v1/rpc/" + fn, args, sess.s.access_token);
  }
  if (r.code === 401) sess.clear();
  return r;
}
const demoInv = () => { try { return JSON.parse(store.get("kaamo.demo.invites") || "[]"); } catch(e){ return []; } };
const B = DEMO ? {
  async sendOtp(){ return true; },
  async verify(m, code){ if (!/^\d{6}$/.test(code)) return false; sess.s = { access_token:"demo" }; return true; },
  async isAdmin(){ return true; },
  async getCfg(){ try { const o = JSON.parse(store.get("kaamo.demo.cfg") || "null"); if (o) return { version:1, config:o }; } catch(e){} return { version:1, config:clone(window.KAAMO_DEFAULT_CFG) }; },
  async saveCfg(c){ store.set("kaamo.demo.cfg", JSON.stringify(c)); return { ok:true, json:1 }; },
  async createInvite(name, mobile, category, days, skip){
    const code = Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => b.toString(16).padStart(2,"0")).join("").toUpperCase();
    const l = demoInv(); l.unshift({ id:code, code, name, mobile, category, status:"active", skip_review:!!skip, expires_at:new Date(Date.now()+days*864e5).toISOString(), created_at:new Date().toISOString() });
    store.set("kaamo.demo.invites", JSON.stringify(l)); return { ok:true, json:{ code } };
  },
  async listInvites(){ return { ok:true, json:demoInv() }; },
  async stats(){ return { ok:true, json:{ providers:{ total:12, active:11, pending:2, suspended:1, removed:0, new7:3, new30:9, demo:12 }, customers:24, reveals:{ total:58, d7:17 }, reports_open:2, invites_active:1, deletions:0,
      by_category:[{category:"plumber",n:4},{category:"electrician",n:3},{category:"jcb",n:2},{category:"tractor",n:2}], by_district:[{district:"Bhopal",n:6},{district:"Indore",n:3},{district:"Sehore",n:2}] } }; },
  async listPartners(q, st){ const all = [["Ramesh Verma","plumber","Bhopal","9800000001","active"],["Sunil Patel","electrician","Indore","9800000002","active"],["Mohan Lal","jcb","Sehore","9800000003","suspended"],["Geeta Devi","plumber","Bhopal","9800000004","pending"]]
      .map((x, i) => ({ id:"d" + i, full_name:x[0], category:x[1], district:x[2], village:"", phone:x[3], status:x[4], is_demo:true, created_at:new Date(Date.now() - i * 864e5 * 3).toISOString() }));
    return { ok:true, json:all.filter(p => (!st || p.status === st) && (!q || (p.full_name + p.district + p.phone).toLowerCase().includes(q.toLowerCase()))) }; },
  async setPartnerStatus(){ return { ok:true }; },
  async listMisses(){ return { ok:true, json:[{ q:"मकई थ्रेशर", hits:3, suggestions:[{ word:"मकायि", near:"मक्कि", group:"maize" }] }] }; },
  async addSynonym(){ return { ok:true }; }, async dismissMiss(){ return { ok:true }; },
  async listReports(){ return { ok:true, json:[{ id:"r1", partner_name:"Mohan Lal", category:"jcb", reason:"wrong_info", details:"Phone number is switched off.", status:"open", created_at:new Date().toISOString() }] }; },
  async setReportStatus(){ return { ok:true }; },
  async revoke(id){ const l = demoInv(); l.forEach(i => { if (i.id === id) i.status = "revoked"; }); store.set("kaamo.demo.invites", JSON.stringify(l)); return { ok:true }; },
  async areaTree(kind){ const n = { S:["Madhya Pradesh","Rajasthan"], D:["Bhopal","Indore","Sehore"], T:["Huzur","Berasia","Phanda"] }[kind]; return { ok:true, json:n.map((x, i) => ({ code:i + 1, name:x, kind, rule:i === 1 ? false : null, effective:i !== 1, providers:i })) }; },
  async setAreaRule(){ return { ok:true }; }, async listAreaRules(){ return { ok:true, json:[{ kind:"D", code:2, name:"Indore", parent_name:"Madhya Pradesh", enabled:false, updated_at:new Date().toISOString() }] }; },
  async getSettings(){ return { ok:true, json:{ areas_default:"open" } }; }, async setSetting(){ return { ok:true }; },
  async listAdmins(){ return { ok:true, json:[{ mobile:"9602702810", note:"Owner", added_at:new Date().toISOString(), is_me:true }] }; }, async addAdmin(){ return { ok:true }; }, async removeAdmin(){ return { ok:true }; },
  async listCustomers(){ return { ok:true, json:[{ id:"c1", full_name:"Prakash Gurjar", mobile:"8824136819", email:"a@b.com", location:"", created_at:new Date().toISOString() }] }; },
} : {
  async sendOtp(m){ return (await raw("/auth/v1/otp", { phone:"+91" + m, create_user:true })).ok; },
  async verify(m, code){ const r = await raw("/auth/v1/verify", { type:"sms", phone:"+91" + m, token:code }); return r.ok && sess.save(r.json); },
  async isAdmin(){ const r = await rpc("is_admin", {}); return r.ok && r.json === true; },
  async getCfg(){ const r = await rpc("get_form_config", {}); return r.ok ? r.json : null; },
  async saveCfg(c){ return rpc("admin_save_form_config", { p_config:c }); },
  async createInvite(name, mobile, category, days, skip){ return rpc("admin_create_invite", { p_name:name, p_mobile:mobile || null, p_category:category || null, p_days:days, p_skip_review:!!skip }); },
  async listInvites(){ return rpc("admin_list_invites", {}); },
  async revoke(id){ return rpc("admin_revoke_invite", { p_id:id }); },
  async stats(){ return rpc("admin_stats", {}); },
  async listPartners(q, st){ return rpc("admin_list_partners", { p_q:q || null, p_status:st || null, p_limit:100 }); },
  async setPartnerStatus(id, st){ return rpc("admin_set_partner_status", { p_id:id, p_status:st }); },
  async listReports(){ return rpc("admin_list_reports", {}); },
  async listMisses(){ return rpc("admin_list_misses", { p_limit:60 }); },
  async addSynonym(term, like){ return rpc("admin_add_synonym", { p_term:term, p_like_term:like || null }); },
  async dismissMiss(q){ return rpc("admin_dismiss_miss", { p_q:q }); },
  async setReportStatus(id, st){ return rpc("admin_set_report_status", { p_id:id, p_status:st }); },
  async areaTree(kind, parent){ return rpc("admin_area_tree", { p_kind:kind, p_parent:parent }); },
  async setAreaRule(kind, code, enabled){ return rpc("admin_set_area_rule", { p_kind:kind, p_code:code, p_enabled:enabled }); },
  async listAreaRules(){ return rpc("admin_list_area_rules", {}); },
  async getSettings(){ return rpc("admin_get_settings", {}); },
  async setSetting(key, value){ return rpc("admin_set_setting", { p_key:key, p_value:value }); },
  async listAdmins(){ return rpc("admin_list_admins", {}); },
  async addAdmin(mobile, note){ return rpc("admin_add_admin", { p_mobile:mobile, p_note:note || null }); },
  async removeAdmin(mobile){ return rpc("admin_remove_admin", { p_mobile:mobile }); },
  async listCustomers(q){ return rpc("admin_list_customers", { p_q:q || null, p_limit:100 }); },
};


/* ---------- language ---------- */
let LANG = (store.get("kaamo.admin.lang") === "en") ? "en" : "hi";
const TX = {
  en: {
    appName:"Kaamo", console:"Admin console", demo:"Demo",
    nHome:"Overview", hHome:"Overview", dHome:"How Kaamo is doing, and what needs your attention.",
    nProviders:"Service providers", hProviders:"Service providers", dProviders:"Everyone who has listed a service. Search, and suspend a listing if something is wrong.",
    nMisses:"Missed searches", hMisses:"Searches with no exact match", dMisses:"What people searched but did not find an exact match for. Add a spelling to an existing word group (you approve every change), or dismiss.", mHits:"times", mAddTo:"Add as same as", mNone:"No missed searches yet.", mAdd:"Add", mDismiss:"Dismiss", mWord:"New word", mLike:"Same meaning as (existing word)", mAdded:"Word added",
    nReports:"Reports", hReports:"Reports from users", dReports:"People report fake, unsafe or wrong listings here. Check each one and close it.",
    gMain:"Dashboard", gPeople:"People", gForm:"Registration form", menu:"Menu", close:"Close",
    hello:"Welcome back", statProv:"Active providers", statNew:"New this week", statCust:"Customers", statReveal:"Calls viewed (7 days)", statTotal:"in total",
    attn:"Needs your attention", attnNone:"Nothing needs attention right now.", attnReports:n => n + " open report" + (n === 1 ? "" : "s") + " to check", attnInvites:n => n + " active invite" + (n === 1 ? "" : "s"),
    byCat:"Providers by category", byDist:"Top districts", quick:"Quick actions", qInvite:"Invite a provider", qCats:"Edit categories", qForm:"Edit the form", qReports:"Check reports",
    noData:"No data yet.", open:"Open",
    search:"Search by name, mobile or place", allStatus:"All", sActive:"Active", sSuspended:"Suspended", sPaused:"Paused by provider", sRemoved:"Removed", thProv:"Provider", thPlace:"Place", thJoined:"Joined",
    suspend:"Suspend", restore:"Restore", suspendAsk:"Suspend this listing?", suspendBody:"It will disappear from search until you restore it.", noProv:"No providers found.", demoTag:"Sample",
    rOpen:"Open", rAck:"Seen", rResolved:"Closed", rAckBtn:"Mark as seen", rResolveBtn:"Close report", rReopen:"Reopen", noReports:"No reports. Good news.",
    rsn:{ stolen_or_illegal:"Stolen or illegal", fake:"Fake listing", unsafe_use:"Unsafe use", wrong_info:"Wrong information", other:"Other" }, listing:"Listing", unknownProv:"Removed provider",
    updated:"Updated.", sPending:"Waiting for approval", sRejected:"Not approved", approve:"Approve", reject:"Reject", callP:"Call", attnPending:n => n + " listing" + (n === 1 ? "" : "s") + " waiting for approval",
    invReview:"When they register", invReviewOn:"I approve it first (recommended)", invReviewOff:"Goes live straight away", invReviewHint:"Use \"straight away\" only for people you already know.", directTag:"Straight away", rejectAsk:"Reject this listing?", rejectBody:"It will not show in search. The person can fix their details and send it again.", approved:"Approved. The listing is live.",
    signIn:"Admin sign in", signInSub:"Sign in with the mobile number that was added as admin.", mobile:"Mobile number", sendOtp:"Send OTP",
    enterOtp:"Enter the OTP", otpSub:"We sent a 6-digit code to +91 ", verify:"Verify and sign in", demoOtp:"Demo mode: any 6 digits work.",
    noAccess:"No access", noAccessSub:"This number has not been given admin access. Ask the owner to add it.", signOut:"Sign out",
    nForm:"Form fields", nCats:"Categories", nCustom:"Custom questions", nPolicy:"Policy updates", nInvites:"Invites",
    hForm:"Form fields", dForm:"Choose what a service provider fills in when they register, and rename the fields in Hindi and English.",
    hCats:"Categories", dCats:"The kinds of work people can list. Hidden categories disappear from the form and the directory.",
    hCustom:"Custom questions", dCustom:"Add your own questions to the registration form, such as years of experience.",
    hPolicy:"Policy updates", dPolicy:"Ask every user to accept the updated Terms and Privacy Policy.",
    hInvites:"Invites", dInvites:"Send a personal link so a service provider can list with a form that is already filled in.",
    formVer:"Form version", unsaved:"You have unsaved changes", save:"Save changes", discard:"Discard", saved:"Saved.", discarded:"Changes discarded.",
    fieldCol:"Field", showCol:"On the form", hiCol:"Hindi name", enCol:"English name", defName:"Default",
    vOff:"Hidden", vOpt:"Optional", vReq:"Required", lawLocked:"Required by law", lawLockedHint:"Vehicle documents cannot be hidden or made optional. You can still rename them.",
    alwaysReq:"Name and mobile number are always required. The declaration and the phone-sharing consent screens cannot be changed.",
    inviteOnly:"Invite only", inviteOnlyHint:"When on, people without an invite link cannot register as a service provider.",
    rules:"Registration rules",
    builtIn:"Built in", hidden:"Hidden", visible:"Visible in the app", visibleHint:"Turn off to hide this category from the form and the directory.",
    catName:"Name", hindi:"Hindi", english:"English", vehicle:"Machine or vehicle", vehicleHint:"Asks for the RC number and insurance date.",
    fitness:"Fitness certificate", fitnessHint:"Also asks for the fitness certificate date. Needs a machine or vehicle.",
    grp:"Group", grpHint:"Work types with the same group are listed together in the registration form (for example: Vehicles & machines, Home repair).", kw:"Search words", kwHint:"Other words people use for this work, separated by commas. Hindi, English or Hinglish, e.g. jcb, जेसीबी, poclain.", kwShort:"Search words (optional)",
    subs:"Sub-categories", subHi:"Hindi", subEn:"English (used as the ID)", noSubs:"No sub-categories yet.", addSub:"Add sub-category", addCat:"Add category", rmCat:"Delete category",
    cannotDelete:"Built-in categories can be hidden but not deleted.",
    catPrompt:"New category", catPromptBody:"Enter the English name. You can add the Hindi name afterwards.", catPh:"For example: Mason",
    cfPrompt:"New question", cfPromptBody:"Enter the question in English. You can add the Hindi version afterwards.", cfPh:"For example: Years of experience",
    nameNeedsLatin:"Use English letters in the name.", catExists:"This category already exists.",
    cfEnabled:"Show on the form", cfRequired:"Required", cfPublic:"Show on directory card", cfPublicHint:"Customers will see the answer, so do not ask for private details such as a phone number.",
    cfOptions:"Choices", cfOptHi:"Hindi", cfOptEn:"English", addOpt:"Add choice", cfWhere:"Which categories", allCats:"All categories",
    tText:"Text", tNumber:"Number", tSelect:"Choice list", tYesno:"Yes / No", newField:"Add question", noCustom:"No custom questions yet. Add one to see it on the form.",
    rmCf:"Delete question", rmCfAsk:"Delete this question?", rmCfBody:"Answers already collected are kept, but the question disappears from the form.",
    rmCatAsk:"Delete this category?", rmCatBody:"People already listed under it will be hidden from the directory.",
    del:"Delete", cancel:"Cancel", ok:"OK", add:"Add",
    polHow:"How it works", polHowBody:"Update the Terms and Privacy pages first, then change the version here. After you save, every user sees a “terms have changed” screen the next time they open the app and must accept it to continue. Even without a change, each user sees it once a year.",
    polVersion:"Current version", polVersionPh:"For example: v1.1_2026", polSumHi:"Summary of changes (Hindi)", polSumEn:"Summary of changes (English)", polSumHint:"Shown to users on the screen. Keep it short and plain.",
    newInvite:"Create an invite", invName:"Name (optional)", invMobile:"Mobile number (optional)", invMobileHint:"If set, only this number can use the invite.",
    noName:"No name", anyMobile:"Any mobile", invCat:"Category (optional)", invCatHint:"Pre-selected in the form.", invDays:"Valid for (days)", create:"Create invite",
    invDone:"Invite created", invWa:"Send on WhatsApp", invCopy:"Copy link", copied:"Link copied.", copyManual:"Copy this link",
    allInvites:"All invites", thName:"Name", thMobile:"Mobile", thCat:"Category", thStatus:"Status", thExpires:"Expires", noInvites:"No invites yet. Create one above.",
    stActive:"Active", stUsed:"Used", stRevoked:"Revoked", stExpired:"Expired", revoke:"Revoke", revokeAsk:"Revoke this invite?", revokeBody:"The link will stop working straight away.",
    waMsg:(n, l) => `Hello${n ? " " + n : ""}, list your service on Kaamo using this link: ${l}`,
    loadFail:"Could not load the settings. Check your internet and try again.", badMobile:"Enter a valid 10-digit mobile number.", otpFail:"Could not send the OTP.", otpWrong:"The OTP is wrong or has expired.", enter6:"Enter the 6-digit OTP.", resendOtp:"Resend OTP", changeNumber:"Change number", verifying:"Verifying…", otpResent:"OTP sent again.", close:"Close", pdTitle:"Provider details",
    unknown:"Something went wrong", tryAgain:"Try again.",
  },
  hi: {
    appName:"Kaamo", console:"एडमिन कंसोल", demo:"डेमो",
    nHome:"ओवरव्यू", hHome:"ओवरव्यू", dHome:"Kaamo कैसा चल रहा है और किस पर आपका ध्यान चाहिए।",
    nProviders:"सेवा देने वाले", hProviders:"सेवा देने वाले", dProviders:"जिन्होंने अपनी सेवा लिस्ट की है। खोजें, और कुछ गलत हो तो लिस्टिंग रोक दें।",
    nMisses:"जो खोजें नहीं मिलीं", hMisses:"जिन खोजों का सही जवाब नहीं मिला", dMisses:"लोगों ने क्या खोजा और ठीक वैसा नहीं मिला। किसी शब्द को पुराने शब्द के बराबर जोड़ें (हर बदलाव आप मंज़ूर करते हैं), या हटा दें।", mHits:"बार", mAddTo:"इसके बराबर जोड़ें", mNone:"अभी कोई छूटी हुई खोज नहीं।", mAdd:"जोड़ें", mDismiss:"हटाएँ", mWord:"नया शब्द", mLike:"किस पुराने शब्द के बराबर", mAdded:"शब्द जुड़ गया",
    nReports:"शिकायतें", hReports:"यूज़र की शिकायतें", dReports:"लोग यहाँ नकली, असुरक्षित या गलत लिस्टिंग की शिकायत करते हैं। हर एक को देखें और बंद करें।",
    gMain:"डैशबोर्ड", gPeople:"लोग", gForm:"रजिस्ट्रेशन फ़ॉर्म", menu:"मेन्यू", close:"बंद करें",
    hello:"वापस स्वागत है", statProv:"सक्रिय सेवा देने वाले", statNew:"इस हफ़्ते नए", statCust:"ग्राहक", statReveal:"देखे गए नंबर (7 दिन)", statTotal:"कुल",
    attn:"आपके ध्यान के लिए", attnNone:"अभी किसी चीज़ पर ध्यान देने की ज़रूरत नहीं।", attnReports:n => n + " शिकायत जाँचनी बाकी", attnInvites:n => n + " चालू इनवाइट",
    byCat:"श्रेणी के हिसाब से", byDist:"सबसे ज़्यादा ज़िले", quick:"जल्दी के काम", qInvite:"किसी को इनवाइट भेजें", qCats:"श्रेणियाँ बदलें", qForm:"फ़ॉर्म बदलें", qReports:"शिकायतें देखें",
    noData:"अभी कोई डेटा नहीं।", open:"खोलें",
    search:"नाम, मोबाइल या जगह से खोजें", allStatus:"सभी", sActive:"चालू", sSuspended:"रोके गए", sPaused:"प्रदाता ने रोका", sRemoved:"हटाए गए", thProv:"सेवा देने वाला", thPlace:"जगह", thJoined:"जुड़े",
    suspend:"रोकें", restore:"वापस चालू करें", suspendAsk:"यह लिस्टिंग रोकें?", suspendBody:"वापस चालू करने तक यह खोज में नहीं दिखेगी।", noProv:"कोई नहीं मिला।", demoTag:"नमूना",
    rOpen:"नई", rAck:"देखी गई", rResolved:"बंद", rAckBtn:"देख ली", rResolveBtn:"शिकायत बंद करें", rReopen:"फिर खोलें", noReports:"कोई शिकायत नहीं। अच्छी बात है।",
    rsn:{ stolen_or_illegal:"चोरी या अवैध", fake:"नकली लिस्टिंग", unsafe_use:"असुरक्षित इस्तेमाल", wrong_info:"गलत जानकारी", other:"अन्य" }, listing:"लिस्टिंग", unknownProv:"हटाया गया",
    updated:"हो गया।", sPending:"मंज़ूरी बाकी", sRejected:"मंज़ूर नहीं", approve:"मंज़ूर करें", reject:"अस्वीकार करें", callP:"फ़ोन करें", attnPending:n => n + " लिस्टिंग की मंज़ूरी बाकी",
    invReview:"रजिस्टर करने पर", invReviewOn:"पहले मैं मंज़ूर करूँगा (सही रहेगा)", invReviewOff:"सीधे चालू हो जाए", invReviewHint:"\"सीधे चालू\" सिर्फ़ उनके लिए रखें जिन्हें आप पहले से जानते हैं।", directTag:"सीधे चालू", rejectAsk:"यह लिस्टिंग अस्वीकार करें?", rejectBody:"यह खोज में नहीं दिखेगी। व्यक्ति अपनी जानकारी सुधारकर फिर भेज सकता है।", approved:"मंज़ूर हो गई। लिस्टिंग चालू है।",
    signIn:"एडमिन लॉगिन", signInSub:"जिस मोबाइल नंबर को एडमिन बनाया गया है, उसी से लॉगिन करें।", mobile:"मोबाइल नंबर", sendOtp:"OTP भेजें",
    enterOtp:"OTP डालें", otpSub:"6 अंकों का कोड +91 ", verify:"जाँचें और लॉगिन करें", demoOtp:"डेमो मोड: कोई भी 6 अंक चलेंगे।",
    noAccess:"पहुँच नहीं है", noAccessSub:"इस नंबर को एडमिन का अधिकार नहीं मिला है। मालिक से जुड़वाएँ।", signOut:"साइन आउट",
    nForm:"फ़ॉर्म के फ़ील्ड", nCats:"श्रेणियाँ", nCustom:"कस्टम सवाल", nPolicy:"पॉलिसी अपडेट", nInvites:"इनवाइट",
    hForm:"फ़ॉर्म के फ़ील्ड", dForm:"रजिस्टर करते समय सेवा देने वाले को क्या भरना है, यह तय करें और फ़ील्ड के नाम हिंदी व अंग्रेज़ी में बदलें।",
    hCats:"श्रेणियाँ", dCats:"लोग किस तरह के काम लिस्ट कर सकते हैं। छिपाई गई श्रेणी फ़ॉर्म और डायरेक्टरी दोनों से हट जाती है।",
    hCustom:"कस्टम सवाल", dCustom:"रजिस्ट्रेशन फ़ॉर्म में अपने सवाल जोड़ें, जैसे अनुभव के साल।",
    hPolicy:"पॉलिसी अपडेट", dPolicy:"हर यूज़र से नई शर्तें और प्राइवेसी पॉलिसी स्वीकार करवाएँ।",
    hInvites:"इनवाइट", dInvites:"सेवा देने वाले को निजी लिंक भेजें, ताकि वह पहले से भरे हुए फ़ॉर्म से लिस्ट हो सके।",
    formVer:"फ़ॉर्म संस्करण", unsaved:"बिना सेव किए बदलाव हैं", save:"बदलाव सेव करें", discard:"रद्द करें", saved:"सेव हो गया।", discarded:"बदलाव रद्द किए।",
    fieldCol:"फ़ील्ड", showCol:"फ़ॉर्म में", hiCol:"हिंदी नाम", enCol:"English नाम", defName:"डिफ़ॉल्ट",
    vOff:"छिपा", vOpt:"वैकल्पिक", vReq:"ज़रूरी", lawLocked:"कानूनन ज़रूरी", lawLockedHint:"वाहन के दस्तावेज़ छिपाए या वैकल्पिक नहीं किए जा सकते। नाम बदल सकते हैं।",
    alwaysReq:"नाम और मोबाइल नंबर हमेशा ज़रूरी रहते हैं। घोषणा और फ़ोन दिखाने की सहमति वाली स्क्रीन बदली नहीं जा सकतीं।",
    inviteOnly:"सिर्फ़ इनवाइट से", inviteOnlyHint:"चालू होने पर बिना इनवाइट लिंक वाले लोग सेवा देने वाले के रूप में रजिस्टर नहीं कर पाएँगे।",
    rules:"रजिस्ट्रेशन के नियम",
    builtIn:"बिल्ट-इन", hidden:"छिपी", visible:"ऐप में दिखे", visibleHint:"बंद करने पर यह श्रेणी फ़ॉर्म और डायरेक्टरी से छिप जाएगी।",
    catName:"नाम", hindi:"हिंदी", english:"English", vehicle:"मशीन या वाहन", vehicleHint:"RC नंबर और बीमा की तारीख माँगता है।",
    fitness:"फिटनेस प्रमाणपत्र", fitnessHint:"फिटनेस की तारीख भी माँगता है। इसके लिए मशीन या वाहन चालू होना चाहिए।",
    grp:"समूह", grpHint:"एक ही समूह वाले काम रजिस्ट्रेशन फ़ॉर्म में साथ दिखते हैं (जैसे: वाहन और मशीन, घर की मरम्मत)।", kw:"खोज के शब्द", kwHint:"इस काम के लिए लोग जो और शब्द बोलते हैं, कॉमा से अलग करके। हिंदी, अंग्रेज़ी या हिंग्लिश, जैसे jcb, जेसीबी, poclain।", kwShort:"खोज के शब्द (वैकल्पिक)",
    subs:"उप-श्रेणियाँ", subHi:"हिंदी", subEn:"English (पहचान के लिए)", noSubs:"अभी कोई उप-श्रेणी नहीं।", addSub:"उप-श्रेणी जोड़ें", addCat:"श्रेणी जोड़ें", rmCat:"श्रेणी हटाएँ",
    cannotDelete:"बिल्ट-इन श्रेणी छिपाई जा सकती है, हटाई नहीं।",
    catPrompt:"नई श्रेणी", catPromptBody:"English में नाम लिखें। हिंदी नाम बाद में जोड़ सकते हैं।", catPh:"जैसे: Mason",
    cfPrompt:"नया सवाल", cfPromptBody:"English में सवाल लिखें। हिंदी बाद में जोड़ सकते हैं।", cfPh:"जैसे: Years of experience",
    nameNeedsLatin:"नाम में English अक्षर होने चाहिए।", catExists:"यह श्रेणी पहले से है।",
    cfEnabled:"फ़ॉर्म में दिखाएँ", cfRequired:"ज़रूरी", cfPublic:"डायरेक्टरी कार्ड पर दिखाएँ", cfPublicHint:"जवाब ग्राहकों को दिखेगा, इसलिए फ़ोन नंबर जैसी निजी जानकारी न माँगें।",
    cfOptions:"विकल्प", cfOptHi:"हिंदी", cfOptEn:"English", addOpt:"विकल्प जोड़ें", cfWhere:"किन श्रेणियों में", allCats:"सभी श्रेणियाँ",
    tText:"टेक्स्ट", tNumber:"नंबर", tSelect:"चुनने वाली सूची", tYesno:"हाँ / नहीं", newField:"सवाल जोड़ें", noCustom:"अभी कोई कस्टम सवाल नहीं। एक जोड़ें, वह फ़ॉर्म में दिखेगा।",
    rmCf:"सवाल हटाएँ", rmCfAsk:"यह सवाल हटाएँ?", rmCfBody:"पहले से मिले जवाब सुरक्षित रहेंगे, पर सवाल फ़ॉर्म से हट जाएगा।",
    rmCatAsk:"यह श्रेणी हटाएँ?", rmCatBody:"इसमें पहले से लिस्ट लोग डायरेक्टरी से छिप जाएँगे।",
    del:"हटाएँ", cancel:"रद्द करें", ok:"ठीक है", add:"जोड़ें",
    polHow:"यह कैसे काम करता है", polHowBody:"पहले टर्म्स और प्राइवेसी पेज अपडेट करें, फिर यहाँ संस्करण बदलें। सेव करने के बाद हर यूज़र को अगली बार ऐप खोलने पर “शर्तें बदली हैं” स्क्रीन दिखेगी और आगे बढ़ने के लिए स्वीकार करना होगा। बदलाव न हो तब भी हर यूज़र को साल में एक बार यह स्क्रीन दिखती है।",
    polVersion:"वर्तमान संस्करण", polVersionPh:"जैसे: v1.1_2026", polSumHi:"बदलाव का सार (हिंदी)", polSumEn:"बदलाव का सार (English)", polSumHint:"यह यूज़र को स्क्रीन पर दिखेगा। छोटा और सरल रखें।",
    newInvite:"नया इनवाइट बनाएँ", invName:"नाम (वैकल्पिक)", invMobile:"मोबाइल नंबर (वैकल्पिक)", invMobileHint:"डालने पर सिर्फ़ इसी नंबर से इनवाइट चलेगा।",
    noName:"बिना नाम", anyMobile:"कोई भी नंबर", invCat:"श्रेणी (वैकल्पिक)", invCatHint:"फ़ॉर्म में पहले से चुनी मिलेगी।", invDays:"कितने दिन चले", create:"इनवाइट बनाएँ",
    invDone:"इनवाइट बन गया", invWa:"WhatsApp पर भेजें", invCopy:"लिंक कॉपी करें", copied:"लिंक कॉपी हो गया।", copyManual:"यह लिंक कॉपी करें",
    allInvites:"सभी इनवाइट", thName:"नाम", thMobile:"मोबाइल", thCat:"श्रेणी", thStatus:"स्थिति", thExpires:"समाप्ति", noInvites:"अभी कोई इनवाइट नहीं। ऊपर से बनाएँ।",
    stActive:"चालू", stUsed:"इस्तेमाल हुआ", stRevoked:"रद्द", stExpired:"समाप्त", revoke:"रद्द करें", revokeAsk:"यह इनवाइट रद्द करें?", revokeBody:"लिंक तुरंत काम करना बंद कर देगा।",
    waMsg:(n, l) => `नमस्ते${n ? " " + n : ""}, Kaamo पर अपनी सेवा लिस्ट करने के लिए यह लिंक खोलें: ${l}`,
    loadFail:"सेटिंग लोड नहीं हो पाई। इंटरनेट जाँचकर फिर कोशिश करें।", badMobile:"सही 10 अंकों का मोबाइल नंबर डालें।", otpFail:"OTP नहीं भेज पाए।", otpWrong:"OTP गलत है या समाप्त हो गया।", enter6:"6 अंकों का OTP डालें।", resendOtp:"OTP दोबारा भेजें", changeNumber:"नंबर बदलें", verifying:"जाँच हो रही है…", otpResent:"OTP दोबारा भेज दिया।", close:"बंद करें", pdTitle:"प्रोवाइडर की जानकारी",
    unknown:"गड़बड़ हुई", tryAgain:"फिर कोशिश करें।",
  },
};
const ERR = {
  en: { not_admin:"You do not have admin access.", bad_code:"A category code must be 2–30 lowercase letters, digits or underscores.", duplicate_code:"A category code is used twice.",
    bad_label:"A name is empty or too long.", bad_sub:"A sub-category name is empty or too long.", too_many_subs:"A category can have at most 30 sub-categories.",
    prohibited_term:"Words like sand, gravel, bricks or soil are not allowed in any name or choice.", no_enabled_category:"Keep at least one category visible.",
    bad_categories:"There must be between 1 and 40 categories.", too_many_custom:"At most 20 custom questions.", bad_field_id:"A question ID must be lowercase letters, digits or underscores.",
    duplicate_field_id:"A question ID is used twice.", bad_field_type:"A question type is not valid.", bad_options:"A choice list needs 2 to 20 choices.",
    bad_field_category:"A question points to a category that does not exist.", bad_policy_version:"The policy version is empty or too long.", bad_mobile:"Enter a valid 10-digit mobile number.",
    bad_category:"The category is not valid.", bad_days:"Days must be between 1 and 90.", bad_config:"The settings are invalid or too large." },
  hi: { not_admin:"आपके पास एडमिन का अधिकार नहीं है।", bad_code:"श्रेणी का कोड 2–30 छोटे अंग्रेज़ी अक्षर, अंक या _ में हो।", duplicate_code:"श्रेणी का कोड दोहराया गया है।",
    bad_label:"नाम खाली है या बहुत लंबा है।", bad_sub:"किसी उप-श्रेणी का नाम खाली है या बहुत लंबा है।", too_many_subs:"एक श्रेणी में अधिकतम 30 उप-श्रेणियाँ हो सकती हैं।",
    prohibited_term:"रेत, बजरी, ईंट, मिट्टी जैसे शब्द किसी नाम या विकल्प में नहीं हो सकते।", no_enabled_category:"कम से कम एक श्रेणी दिखती रहने दें।",
    bad_categories:"श्रेणियाँ 1 से 40 के बीच होनी चाहिए।", too_many_custom:"अधिकतम 20 कस्टम सवाल।", bad_field_id:"सवाल की ID छोटे अंग्रेज़ी अक्षर, अंक या _ में हो।",
    duplicate_field_id:"सवाल की ID दोहराई गई है।", bad_field_type:"सवाल का प्रकार सही नहीं है।", bad_options:"चुनने वाली सूची में 2 से 20 विकल्प चाहिए।",
    bad_field_category:"किसी सवाल में ऐसी श्रेणी चुनी है जो मौजूद नहीं।", bad_policy_version:"पॉलिसी का संस्करण खाली है या बहुत लंबा है।", bad_mobile:"सही 10 अंकों का मोबाइल नंबर डालें।",
    bad_category:"श्रेणी सही नहीं है।", bad_days:"दिन 1 से 90 के बीच हों।", bad_config:"सेटिंग गलत है या बहुत बड़ी है।" },
};
Object.assign(ERR.en, { cannot_remove_self:"You cannot remove your own admin access.", bad_value:"That value is not allowed.", unknown_area:"That place was not found." });
Object.assign(ERR.hi, { cannot_remove_self:"आप अपना खुद का एडमिन अधिकार नहीं हटा सकते।", bad_value:"यह मान सही नहीं है।", unknown_area:"यह जगह नहीं मिली।" });
Object.assign(TX.en, {
  gControl:"Control", nAreas:"Where Kaamo works", hAreas:"Where Kaamo works", dAreas:"Switch Kaamo on or off for a state, district or tehsil. A closed place hides its providers from search and stops new listings there.",
  nSettings:"Search settings", hSettings:"Search settings", dSettings:"Limit how far people can search.",
  nNotice:"Announcement", hNotice:"Announcement", dNotice:"A message shown at the top of the app for everyone, such as maintenance or a new area.",
  nAdmins:"Admins", hAdmins:"Admins", dAdmins:"People who can sign in to this console.", nCustomers:"Customers", hCustomers:"Customers", dCustomers:"People who signed up to find providers.",
  areaDefault:"Places with no rule are", areaOpen:"Open", areaClosed:"Closed", areaDefaultHint:"Choose Closed to open Kaamo only in the places you switch on (good for a pilot).",
  areaRoot:"India", areaInherit:"from above", areaRuleSet:"Set here", areaOpenBtn:"Open", areaCloseBtn:"Close", areaResetBtn:"Reset", areaProv:"providers", areaFilter:"Filter by name", areaNone:"Nothing to show.",
  areaRules:"Rules you have set", areaNoRules:"No rules yet.", areaOpenAsk:"Open this place?", areaCloseAsk:"Close this place?", areaCloseBody:"Its providers disappear from search and no new provider can list there. Nothing is deleted.", areaBack:"Back",
  setDefRad:"Default search distance (km)", setDefRadHint:"Used when the app does not ask for a distance. Leave empty for no limit.", setMaxRad:"Longest search distance (km)", setMaxRadHint:"Nobody can search further than this. Leave empty for no limit.", setSaved:"Saved.", setRange:"Enter a number from 1 to 500, or leave empty.",
  ntOn:"Show the announcement", ntLevel:"Style", ntInfo:"Information", ntWarn:"Important", ntHi:"Message in Hindi", ntEn:"Message in English", ntHint:"Up to 300 letters. Fill the language people use most.", ntPreview:"What people will see", ntSave:"Save announcement", ntEmpty:"Write a message first.",
  adAdd:"Add an admin", adNote:"Name or note (optional)", adMe:"You", adRm:"Remove", adRmAsk:"Remove this admin?", adRmBody:"They will not be able to sign in here any more.", adAdded:"Admin added.", thNote:"Note", thLoc:"Place", thEmail:"Email", thAdded:"Added", cSearch:"Search by name or mobile", noCust:"No customers found.",
});
Object.assign(TX.hi, {
  gControl:"कंट्रोल", nAreas:"Kaamo कहाँ चलता है", hAreas:"Kaamo कहाँ चलता है", dAreas:"किसी राज्य, ज़िले या तहसील में Kaamo को चालू या बंद करें। बंद जगह के सेवा देने वाले खोज में नहीं दिखेंगे और वहाँ नई लिस्टिंग नहीं हो पाएगी।",
  nSettings:"खोज की सेटिंग", hSettings:"खोज की सेटिंग", dSettings:"तय करें कि लोग कितनी दूर तक खोज सकें।",
  nNotice:"सूचना", hNotice:"सूचना", dNotice:"ऐप में सबको ऊपर दिखने वाला संदेश, जैसे मरम्मत का काम या नया इलाका शुरू होना।",
  nAdmins:"एडमिन", hAdmins:"एडमिन", dAdmins:"जो लोग इस कंसोल में साइन इन कर सकते हैं।", nCustomers:"ग्राहक", hCustomers:"ग्राहक", dCustomers:"जो लोग सेवा देने वाले खोजने के लिए जुड़े हैं।",
  areaDefault:"जिस जगह का कोई नियम नहीं, वह", areaOpen:"खुली", areaClosed:"बंद", areaDefaultHint:"\"बंद\" चुनें तो Kaamo सिर्फ़ उन्हीं जगहों पर चलेगा जो आप चालू करेंगे (पायलट के लिए अच्छा)।",
  areaRoot:"भारत", areaInherit:"ऊपर से", areaRuleSet:"यहाँ तय", areaOpenBtn:"खोलें", areaCloseBtn:"बंद करें", areaResetBtn:"रीसेट", areaProv:"सेवा देने वाले", areaFilter:"नाम से छाँटें", areaNone:"दिखाने को कुछ नहीं।",
  areaRules:"आपके तय किए नियम", areaNoRules:"अभी कोई नियम नहीं।", areaOpenAsk:"यह जगह खोलें?", areaCloseAsk:"यह जगह बंद करें?", areaCloseBody:"यहाँ के सेवा देने वाले खोज से हट जाएँगे और कोई नया यहाँ लिस्ट नहीं हो पाएगा। कुछ भी मिटता नहीं है।", areaBack:"वापस",
  setDefRad:"खोज की सामान्य दूरी (किमी)", setDefRadHint:"जब ऐप दूरी न बताए तब यही चलेगी। खाली छोड़ें तो कोई सीमा नहीं।", setMaxRad:"खोज की सबसे ज़्यादा दूरी (किमी)", setMaxRadHint:"इससे दूर तक कोई खोज नहीं सकेगा। खाली छोड़ें तो कोई सीमा नहीं।", setSaved:"सेव हो गया।", setRange:"1 से 500 के बीच संख्या लिखें, या खाली छोड़ें।",
  ntOn:"सूचना दिखाएँ", ntLevel:"प्रकार", ntInfo:"जानकारी", ntWarn:"ज़रूरी", ntHi:"हिंदी में संदेश", ntEn:"English में संदेश", ntHint:"300 अक्षर तक। जिस भाषा में ज़्यादातर लोग हैं वह ज़रूर भरें।", ntPreview:"लोगों को ऐसा दिखेगा", ntSave:"सूचना सेव करें", ntEmpty:"पहले संदेश लिखें।",
  adAdd:"एडमिन जोड़ें", adNote:"नाम या नोट (वैकल्पिक)", adMe:"आप", adRm:"हटाएँ", adRmAsk:"यह एडमिन हटाएँ?", adRmBody:"वे यहाँ साइन इन नहीं कर पाएँगे।", adAdded:"एडमिन जुड़ गया।", thNote:"नोट", thLoc:"जगह", thEmail:"ईमेल", thAdded:"जोड़ा गया", cSearch:"नाम या मोबाइल से खोजें", noCust:"कोई ग्राहक नहीं मिला।",
});
const t = k => { const v = TX[LANG][k]; return v === undefined ? k : v; };
const errMsg = r => { const m = (r && r.json && r.json.message) || ""; return ERR[LANG][m] || (t("unknown") + (m ? ": " + m : "") + ". " + t("tryAgain")); };

/* ---------- state ---------- */
const A = { stage:"login", mobile:"", otp:false, busy:false, err:"", tab:"home", menu:false, stats:null, partners:null, pq:"", pst:"", reports:null, misses:null, cfg:null, version:0, invites:[], lastInvite:null, dirty:false, open:new Set(), ar:{ path:[], rows:null, rules:null, filter:"" }, settings:null, admins:null, customers:null, cq:"" };
const slug = s => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 28);
const catLabel = c => (LANG === "hi" ? (c.label_hi || c.label_en) : (c.label_en || c.label_hi)) || c.code;
const BUILTIN_FIELDS = [
  ["village","गाँव / इलाका","Home village / area", true], ["district","ज़िला","District", true], ["areas","सेवा के इलाके","Areas you serve", true],
  ["rate","अनुमानित दाम","Indicative rate", true], ["gps","काम की जगह (GPS)","Use my work location (GPS)", true],
  ["rc","वाहन RC नंबर","Vehicle RC number", false], ["insurance","बीमा की तारीख","Insurance valid until", false], ["fitness","फिटनेस की तारीख","Fitness certificate valid until", false],
];
const getPath = (o, p) => p.split(".").reduce((x, k) => x == null ? x : x[k], o);
const setPath = (o, p, v) => { const ks = p.split("."); const last = ks.pop(); ks.reduce((x, k) => x[k], o)[last] = v; };

/* ---------- small ui pieces ---------- */
const ICON = {
  form:'<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>', cats:'<path d="M4 4h7l9 9-7 7-9-9z"/><circle cx="8.5" cy="8.5" r="1"/>',
  custom:'<path d="M12 5v14M5 12h14"/><rect x="3.5" y="3.5" width="17" height="17" rx="3"/>', policy:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  invites:'<path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/>', lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  home:'<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><path d="M16 5.3a3.2 3.2 0 010 5.4M18 14.4c1.8.8 3 2.7 3 5.6"/>', flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', menu:'<path d="M4 7h16M4 12h16M4 17h16"/>', search:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>',
  providers:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><path d="M16 5.3a3.2 3.2 0 010 5.4M18 14.4c1.8.8 3 2.7 3 5.6"/>', reports:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', misses:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M9 9l4 4M13 9l-4 4"/>',
  areas:'<path d="M12 21s-6-5.5-6-11a6 6 0 0112 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>', settings:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', notice:'<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 004 0"/>', admins:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', customers:'<circle cx="12" cy="8" r="3.2"/><path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6"/>', trash:'<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', plus:'<path d="M12 5v14M5 12h14"/>', out:'<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>', chev:'<path d="M9 6l6 6-6 6"/>',
};
const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const LOGO = `<svg class="logo" viewBox="0 0 525 780" aria-hidden="true"><path fill="#fff" d="M0,0 H88 A88,88 0 0 1 176,88 V692 A88,88 0 0 1 88,780 H0 Z M349,88 A88,88 0 0 1 437,0 H525 V290 A88,88 0 0 1 437,378 H196 V290 A88,88 0 0 1 284,202 H337 A12,12 0 0 0 349,190 Z M349,692 A88,88 0 0 0 437,780 H525 V490 A88,88 0 0 0 437,402 H196 V490 A88,88 0 0 0 284,578 H337 A12,12 0 0 1 349,590 Z"/></svg>`;
const langSeg = light => `<div class="lang ${light ? "light" : ""}" role="group" aria-label="Language"><button data-lang="en" class="${LANG==="en"?"on":""}" ${LANG==="en"?'aria-pressed="true"':'aria-pressed="false"'}>EN</button><button data-lang="hi" class="${LANG==="hi"?"on":""}" ${LANG==="hi"?'aria-pressed="true"':'aria-pressed="false"'}>हिन्दी</button></div>`;
const sw = (path, disabled) => `<span class="sw"><input type="checkbox" data-p="${path}" data-t="bool" ${getPath(A.cfg, path) ? "checked" : ""} ${disabled ? "disabled" : ""}><i></i></span>`;
const setting = (path, title, hint, disabled) => `<label class="setting ${disabled ? "off" : ""}"><span class="txt"><b>${esc(title)}</b>${hint ? `<small>${esc(hint)}</small>` : ""}</span>${sw(path, disabled)}</label>`;
const field = (path, label, ph) => `<div class="fld"><label>${esc(label)}</label><input type="text" data-p="${path}" value="${esc(getPath(A.cfg, path) ?? "")}" ${ph ? `placeholder="${esc(ph)}"` : ""}></div>`;
const isOpen = k => A.open.has(k) ? "open" : "";

function ask({ title, body, input, value, placeholder, ok, danger }){
  return new Promise(res => {
    const d = $("#dlg");
    d.innerHTML = `<form method="dialog" class="dlg"><h3>${esc(title)}</h3>${body ? `<p>${esc(body)}</p>` : ""}${input ? `<input type="text" id="dlgIn" value="${esc(value || "")}" placeholder="${esc(placeholder || "")}" autocomplete="off">` : ""}
      <div class="acts"><button class="btn ${danger ? "danger" : ""}" value="ok">${esc(ok || t("ok"))}</button><button class="btn ghost" value="cancel" formnovalidate>${esc(t("cancel"))}</button></div></form>`;
    d.onclose = () => res(d.returnValue === "ok" ? (input ? ($("#dlgIn").value || "").trim() : true) : null);
    d.returnValue = ""; d.showModal();
    const i = $("#dlgIn"); if (i) { i.focus(); i.select(); }
  });
}

/* ---------- views ---------- */
function viewAuth(inner){
  return `<div class="auth"><div class="card"><div class="tools">${langSeg(true)}</div>
    <div class="brand">${LOGO.replace('#fff', '#064E3B')}<div><b>${t("appName")}</b><small>${t("console")}${DEMO ? `<span class="demo">${t("demo")}</span>` : ""}</small></div></div>${inner}</div></div>`;
}
function viewLogin(){
  const inner = A.otp
    ? `<h1>${t("enterOtp")}</h1><p class="sub">${t("otpSub")}${esc(A.mobile)}</p>
       <div class="fld"><input type="text" id="otp" class="otp" value="${esc(A.otpVal || "")}" inputmode="numeric" maxlength="6" autocomplete="one-time-code" aria-label="OTP"></div>
       ${DEMO ? `<p class="sub" style="margin:10px 0 0;font-size:13px">${t("demoOtp")}</p>` : ""}
       ${A.err ? `<p class="errtxt" style="margin-top:10px">${esc(A.err)}</p>` : ""}<button class="btn" data-a="verify" ${A.busy ? "disabled" : ""}>${A.busy ? t("verifying") : t("verify")}</button>
       <div style="display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn ghost sm" data-a="changeNumber">${t("changeNumber")}</button><button class="btn ghost sm" data-a="resendOtp" ${A.busy ? "disabled" : ""}>${t("resendOtp")}</button></div>`
    : `<h1>${t("signIn")}</h1><p class="sub">${t("signInSub")}</p>
       <div class="fld"><label for="mobile">${t("mobile")}</label><div class="prefix"><span>+91</span><input type="text" id="mobile" inputmode="numeric" maxlength="10" value="${esc(A.mobile)}" autocomplete="tel-national"></div></div>
       ${A.err ? `<p class="errtxt" style="margin-top:10px">${esc(A.err)}</p>` : ""}<button class="btn" data-a="sendOtp" ${A.busy ? "disabled" : ""}>${t("sendOtp")}</button>`;
  return viewAuth(inner);
}
const viewNoAccess = () => viewAuth(`<h1>${t("noAccess")}</h1><p class="sub">${t("noAccessSub")}</p><button class="btn ghost" data-a="signOut">${t("signOut")}</button>`);

function tabForm(){
  const vis = (k, locked) => {
    const f = A.cfg.fields[k]; const v = !f.enabled ? "off" : f.required ? "req" : "opt";
    const b = (val, label, cls) => `<button type="button" role="radio" aria-checked="${v === val}" class="${cls || ""}" data-a="vis" data-k="${k}" data-v="${val}">${label}</button>`;
    return `<div class="seg" role="radiogroup" aria-label="${esc(t("showCol"))}">${b("off", t("vOff"), "off")}${b("opt", t("vOpt"))}${b("req", t("vReq"))}</div>`;
  };
  const rows = BUILTIN_FIELDS.map(([k, hi, en, toggle]) => {
    const name = LANG === "hi" ? hi : en, other = LANG === "hi" ? en : hi;
    return `<div class="row-s"><div class="nm"><b>${esc(name)}</b><small>${esc(other)}</small></div>
      <div style="min-width:236px">${toggle ? vis(k) : `<span class="chip lock">${ic("lock")}${t("lawLocked")}</span>`}</div>
      <div class="fld"><label class="sr">${t("hiCol")}</label><input type="text" data-p="fields.${k}.label_hi" value="${esc(A.cfg.fields[k].label_hi || "")}" placeholder="${esc(t("defName"))}: ${esc(hi)}"></div>
      <div class="fld"><label class="sr">${t("enCol")}</label><input type="text" data-p="fields.${k}.label_en" value="${esc(A.cfg.fields[k].label_en || "")}" placeholder="${esc(t("defName"))}: ${esc(en)}"></div></div>`;
  }).join("");
  return `<div class="note" style="margin-bottom:16px">${t("alwaysReq")}</div>
    <div class="panel"><div class="colh"><span>${t("fieldCol")}</span><span>${t("showCol")}</span><span>${t("hiCol")}</span><span>${t("enCol")}</span></div>${rows}</div>
    <div class="panel"><header><h2>${t("rules")}</h2></header><div class="body">${setting("registration.invite_only", t("inviteOnly"), t("inviteOnlyHint"))}</div></div>`;
}
function tabCats(){
  const items = A.cfg.categories.map((c, i) => {
    const built = BUILTIN.includes(c.code), lv = LOCK_VEHICLE.includes(c.code), lf = LOCK_FIT.includes(c.code);
    const subs = (c.subs || []).map((s, j) => `<div class="subrow"><input type="text" data-p="categories.${i}.subs.${j}.hi" value="${esc(s.hi)}" placeholder="${esc(t("subHi"))}"><input type="text" data-p="categories.${i}.subs.${j}.en" value="${esc(s.en)}" placeholder="${esc(t("subEn"))}"><input type="text" data-p="categories.${i}.subs.${j}.keywords" data-t="list" value="${esc((s.keywords || []).join(", "))}" placeholder="${esc(t("kwShort"))}"><button class="ico" data-a="rmSub" data-i="${i}" data-j="${j}" aria-label="${esc(t("del"))}">${ic("trash")}</button></div>`).join("");
    return `<details class="item" data-k="cat:${esc(c.code)}" ${isOpen("cat:" + c.code)}><summary>${ic("chev", "chev")}<span class="ttl">${esc(catLabel(c))}<small>${esc(c.code)}</small></span>
        ${c.enabled === false ? `<span class="chip">${t("hidden")}</span>` : ""}${built ? `<span class="chip">${t("builtIn")}</span>` : ""}</summary>
      <div class="inner">
        ${setting(`categories.${i}.enabled`, t("visible"), t("visibleHint"))}
        <div class="grid2">${field(`categories.${i}.label_hi`, t("catName") + " (" + t("hindi") + ")")}${field(`categories.${i}.label_en`, t("catName") + " (" + t("english") + ")")}</div>
        <div class="grid2">${field(`categories.${i}.group_hi`, t("grp") + " (" + t("hindi") + ")")}${field(`categories.${i}.group_en`, t("grp") + " (" + t("english") + ")")}</div>
        <p class="lbl">${t("grpHint")}</p>
        <div class="fld"><label>${esc(t("kw"))}</label><input type="text" data-p="categories.${i}.keywords" data-t="list" value="${esc((c.keywords || []).join(", "))}"></div>
        <p class="lbl">${t("kwHint")}</p>
        ${setting(`categories.${i}.vehicle`, t("vehicle"), t("vehicleHint"), lv)}
        ${setting(`categories.${i}.fitness`, t("fitness"), t("fitnessHint"), lf || !c.vehicle)}
        <div><div class="sec">${t("subs")}</div>${subs || `<p class="lbl">${t("noSubs")}</p>`}<button class="add" data-a="addSub" data-i="${i}">${ic("plus")}${t("addSub")}</button></div>
        <div>${built ? `<p class="lbl">${t("cannotDelete")}</p>` : `<button class="btn ghost sm" data-a="rmCat" data-i="${i}">${ic("trash")}${t("rmCat")}</button>`}</div>
      </div></details>`;
  }).join("");
  return `<button class="add" data-a="addCat" style="margin:0 0 12px">${ic("plus")}${t("addCat")}</button><div class="panel">${items}</div>`;
}
function tabCustom(){
  const typeName = { text:t("tText"), number:t("tNumber"), select:t("tSelect"), yesno:t("tYesno") };
  const items = A.cfg.custom.map((f, i) => {
    const all = !f.categories || f.categories.includes("*");
    const catBoxes = A.cfg.categories.map(c => `<label class="setting" style="padding:5px 0"><span class="txt"><b style="font-weight:500">${esc(catLabel(c))}</b></span><span class="sw"><input type="checkbox" data-cfcat="${i}" value="${esc(c.code)}" ${all || f.categories.includes(c.code) ? "checked" : ""} ${all ? "disabled" : ""}><i></i></span></label>`).join("");
    const opts = f.type === "select" ? `<div><div class="sec">${t("cfOptions")}</div>${(f.options || []).map((o, j) => `<div class="subrow"><input type="text" data-p="custom.${i}.options.${j}.hi" value="${esc(o.hi)}" placeholder="${esc(t("cfOptHi"))}"><input type="text" data-p="custom.${i}.options.${j}.en" value="${esc(o.en)}" placeholder="${esc(t("cfOptEn"))}"><button class="ico" data-a="rmOpt" data-i="${i}" data-j="${j}" aria-label="${esc(t("del"))}">${ic("trash")}</button></div>`).join("")}<button class="add" data-a="addOpt" data-i="${i}">${ic("plus")}${t("addOpt")}</button></div>` : "";
    const ttl = (LANG === "hi" ? (f.label_hi || f.label_en) : (f.label_en || f.label_hi)) || f.id;
    return `<details class="item" data-k="cf:${esc(f.id)}" ${isOpen("cf:" + f.id)}><summary>${ic("chev", "chev")}<span class="ttl">${esc(ttl)}<small>${esc(typeName[f.type] || f.type)}</small></span>${f.enabled === false ? `<span class="chip">${t("hidden")}</span>` : ""}${f.required ? `<span class="chip">${t("vReq")}</span>` : ""}</summary>
      <div class="inner">
        <div class="grid2">${field(`custom.${i}.label_hi`, t("hindi"))}${field(`custom.${i}.label_en`, t("english"))}</div>
        ${setting(`custom.${i}.enabled`, t("cfEnabled"))}${setting(`custom.${i}.required`, t("cfRequired"))}${setting(`custom.${i}.show_public`, t("cfPublic"), t("cfPublicHint"))}
        ${opts}
        <div><div class="sec">${t("cfWhere")}</div><label class="setting" style="padding:5px 0"><span class="txt"><b>${t("allCats")}</b></span><span class="sw"><input type="checkbox" data-cfall="${i}" ${all ? "checked" : ""}><i></i></span></label>${catBoxes}</div>
        <div><button class="btn ghost sm" data-a="rmCustom" data-i="${i}">${ic("trash")}${t("rmCf")}</button></div>
      </div></details>`;
  }).join("");
  return `${items ? `<div class="panel">${items}</div>` : `<div class="panel"><div class="empty">${t("noCustom")}</div></div>`}
    <div class="row-add" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><select id="newType" style="width:auto" aria-label="${esc(t("newField"))}"><option value="text">${t("tText")}</option><option value="number">${t("tNumber")}</option><option value="select">${t("tSelect")}</option><option value="yesno">${t("tYesno")}</option></select><button class="add" data-a="addCustom">${ic("plus")}${t("newField")}</button></div>`;
}
function tabPolicy(){
  return `<div class="note" style="margin-bottom:16px"><b>${t("polHow")}</b>${t("polHowBody")}</div>
    <div class="panel"><div class="body">
      <div class="fld" style="max-width:280px">${field("policy.version", t("polVersion"), t("polVersionPh"))}</div>
      <div class="fld"><label>${t("polSumHi")}</label><textarea data-p="policy.summary_hi" rows="4">${esc(A.cfg.policy.summary_hi)}</textarea></div>
      <div class="fld"><label>${t("polSumEn")}</label><textarea data-p="policy.summary_en" rows="4">${esc(A.cfg.policy.summary_en)}</textarea><p class="lbl" style="margin-top:6px">${t("polSumHint")}</p></div>
      <div><button class="btn" id="polSave" data-a="save" ${A.dirty ? "" : "disabled"}>${t("save")}</button></div>
    </div></div>`;
}
const inviteLink = c => location.origin + location.pathname.replace(/admin\.html$/, "") + "?invite=" + c;
function tabInvites(){
  const last = A.lastInvite ? (() => { const L = inviteLink(A.lastInvite.code); const msg = TX[LANG].waMsg(A.lastInvite.name, L);
    const wa = "https://wa.me/" + (A.lastInvite.mobile ? "91" + A.lastInvite.mobile : "") + "?text=" + encodeURIComponent(msg);
    return `<div class="note" style="margin-bottom:16px"><b>${t("invDone")}</b><code class="link">${esc(L)}</code><div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn sm" href="${esc(wa)}" target="_blank" rel="noopener">${t("invWa")}</a><button class="btn ghost sm" data-a="copy" data-v="${esc(L)}">${t("invCopy")}</button></div></div>`; })() : "";
  const st = { active:["stActive","ok"], used:["stUsed",""], revoked:["stRevoked","bad"], expired:["stExpired",""] };
  const shown = A.ivf ? A.invites.filter(i => i.status === A.ivf) : A.invites;
  const rows = shown.map(i => { const s = st[i.status] || [i.status, ""]; return `<tr><td>${esc(i.name || "—")}</td><td>${esc(i.mobile ? "•••••• " + i.mobile.slice(-4) : "—")}</td>
    <td>${esc(i.category ? catLabel(A.cfg.categories.find(c => c.code === i.category) || { code:i.category, label_en:i.category }) : "—")}</td>
    <td><span class="chip ${s[1]}">${esc(t(s[0]))}</span>${i.skip_review ? ` <span class="chip lock">${t("directTag")}</span>` : ""}</td><td>${esc((i.expires_at || "").slice(0,10))}</td>
    <td style="text-align:right;white-space:nowrap">${i.status === "active" ? `<button class="btn ghost sm" data-a="copy" data-v="${esc(inviteLink(i.code))}">${t("invCopy")}</button> <button class="btn ghost sm" data-a="revoke" data-id="${esc(i.id)}">${t("revoke")}</button>` : ""}</td></tr>`; }).join("");
  const cnt = k => A.invites.filter(i => i.status === k).length;
  const stat = (k, lbl, cls) => `<div class="ist ${cls}"><b>${cnt(k)}</b><span>${t(lbl)}</span></div>`;
  const cards = shown.map(i => { const s = st[i.status] || [i.status, ""];
    const cat = i.category ? catLabel(A.cfg.categories.find(c => c.code === i.category) || { code:i.category, label_en:i.category }) : "";
    return `<div class="icard"><div class="ictop"><div><b>${esc(i.name || t("noName"))}</b><div class="lbl">${esc(i.mobile ? "•••••• " + i.mobile.slice(-4) : t("anyMobile"))}${cat ? " · " + esc(cat) : ""}</div></div>
      <div><span class="chip ${s[1]}">${esc(t(s[0]))}</span>${i.skip_review ? ` <span class="chip lock">${t("directTag")}</span>` : ""}</div></div>
      <div class="icfoot"><span class="lbl">${t("thExpires")}: ${esc((i.expires_at || "").slice(0,10))}</span>${i.status === "active" ? `<span><button class="btn ghost sm" data-a="copy" data-v="${esc(inviteLink(i.code))}">${t("invCopy")}</button> <button class="btn ghost sm" data-a="revoke" data-id="${esc(i.id)}">${t("revoke")}</button></span>` : ""}</div></div>`; }).join("");
  const form = A.invForm ? `<div class="panel"><header><h2>${t("newInvite")}</h2><button class="btn ghost sm" data-a="invToggle">${t("cancel")}</button></header><div class="body">
      <div class="grid2"><div class="fld"><label for="invName">${t("invName")}</label><input type="text" id="invName" maxlength="80"></div>
        <div class="fld"><label for="invMobile">${t("invMobile")}</label><input type="text" id="invMobile" inputmode="numeric" maxlength="10"><p class="lbl" style="margin:5px 0 0">${t("invMobileHint")}</p></div></div>
      <div class="grid2"><div class="fld"><label for="invCat">${t("invCat")}</label><select id="invCat"><option value="">—</option>${A.cfg.categories.filter(c => c.enabled !== false).map(c => `<option value="${esc(c.code)}">${esc(catLabel(c))}</option>`).join("")}</select><p class="lbl" style="margin:5px 0 0">${t("invCatHint")}</p></div>
        <div class="fld"><label for="invDays">${t("invDays")}</label><input type="text" id="invDays" inputmode="numeric" value="14" maxlength="2"></div></div>
      <div class="fld"><label for="invSkip">${t("invReview")}</label><select id="invSkip"><option value="0">${t("invReviewOn")}</option><option value="1">${t("invReviewOff")}</option></select><p class="lbl" style="margin:5px 0 0">${t("invReviewHint")}</p></div>
      <div><button class="btn" data-a="createInvite">${t("create")}</button></div></div></div>`
    : `<button class="btn newinv" data-a="invToggle">+ ${t("create")}</button>`;
  const iflt = [["", "allStatus"], ["active", "stActive"], ["used", "stUsed"], ["expired", "stExpired"], ["revoked", "stRevoked"]];
  const ichips = `<div class="toolbar"><div class="seg" role="radiogroup">${iflt.map(([v, k]) => `<button type="button" role="radio" aria-checked="${(A.ivf || "") === v}" data-a="ivFilter" data-v="${v}">${t(k)}</button>`).join("")}</div></div>`;
  return `${last}${form}<div class="istats">${stat("active","stActive","ok")}${stat("used","stUsed","")}${stat("expired","stExpired","")}${stat("revoked","stRevoked","bad")}</div>
    ${ichips}<div class="panel"><header><h2>${t("allInvites")}</h2></header>${cards ? `<div class="icards">${cards}</div>` : `<div class="empty">${t("noInvites")}</div>`}</div>`;
}

const catName = code => { const c = A.cfg && A.cfg.categories.find(x => x.code === code); return c ? catLabel(c) : (code || "—"); };
const ago = iso => { const d = Math.floor((Date.now() - new Date(iso)) / 864e5); return d <= 0 ? (LANG === "hi" ? "आज" : "Today") : d === 1 ? (LANG === "hi" ? "कल" : "Yesterday") : d + (LANG === "hi" ? " दिन पहले" : " days ago"); };
function tabHome(){
  const S = A.stats; if (!S) return `<div class="panel"><div class="empty"><span class="spinner"></span></div></div>`;
  const P = S.providers || {}, nR = S.reports_open || 0, nI = S.invites_active || 0;
  const card = (n, label, sub, tone) => `<div class="stat ${tone || ""}"><div class="n">${n}</div><div class="l">${esc(label)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ""}</div>`;
  const attn = [];
  if (P.pending) attn.unshift(`<button class="todo bad" data-a="goPending">${ic("providers")}<span>${esc(t("attnPending")(P.pending))}</span>${ic("chev")}</button>`);
  if (nR) attn.push(`<button class="todo bad" data-tab="reports">${ic("flag")}<span>${esc(t("attnReports")(nR))}</span>${ic("chev")}</button>`);
  if (nI) attn.push(`<button class="todo" data-tab="invites">${ic("invites")}<span>${esc(t("attnInvites")(nI))}</span>${ic("chev")}</button>`);
  const bars = (rows, key, label) => { const max = Math.max(1, ...rows.map(r => r.n)); return rows.length ? rows.map(r => `<div class="bar-row"><span class="bl">${esc(label(r[key]))}</span><span class="bt"><i style="width:${Math.max(4, Math.round(r.n / max * 100))}%"></i></span><b>${r.n}</b></div>`).join("") : `<div class="empty" style="padding:16px">${t("noData")}</div>`; };
  return `<div class="stats">${card(P.active ?? 0, t("statProv"), (P.total ?? 0) + " " + t("statTotal"))}${card(P.new7 ?? 0, t("statNew"), "", P.new7 ? "up" : "")}${card(S.customers ?? 0, t("statCust"))}${card((S.reveals || {}).d7 ?? 0, t("statReveal"), ((S.reveals || {}).total ?? 0) + " " + t("statTotal"))}</div>
    <div class="cols"><div>
      <div class="panel"><header><h2>${t("attn")}</h2></header><div class="body todos">${attn.join("") || `<p class="lbl" style="margin:0">${t("attnNone")}</p>`}</div></div>
      <div class="panel"><header><h2>${t("byCat")}</h2></header><div class="body">${bars(S.by_category || [], "category", catName)}</div></div>
    </div><div>
      <div class="panel"><header><h2>${t("quick")}</h2></header><div class="body quick">
        <button class="qa" data-tab="invites">${ic("invites")}<span>${t("qInvite")}</span></button><button class="qa" data-tab="cats">${ic("cats")}<span>${t("qCats")}</span></button>
        <button class="qa" data-tab="form">${ic("form")}<span>${t("qForm")}</span></button><button class="qa" data-tab="reports">${ic("flag")}<span>${t("qReports")}</span></button></div></div>
      <div class="panel"><header><h2>${t("byDist")}</h2></header><div class="body">${bars(S.by_district || [], "district", x => x)}</div></div>
    </div></div>`;
}
const stChip = s => `<span class="chip ${s === "active" ? "ok" : s === "suspended" || s === "pending" ? "lock" : "bad"}">${esc(t({ active:"sActive", suspended:"sSuspended", paused:"sPaused", pending:"sPending", rejected:"sRejected" }[s] || "sRemoved"))}</span>`;
function tabProviders(){
  const L = A.partners, flt = [["", "allStatus"], ["pending", "sPending"], ["active", "sActive"], ["suspended", "sSuspended"]];
  const rows = (L || []).map(p => `<tr data-pid="${esc(p.id)}" style="cursor:pointer"><td><b>${esc(p.full_name || "—")}</b>${p.is_demo ? ` <span class="chip">${t("demoTag")}</span>` : ""}<div class="sm">${esc(p.phone || "")}</div></td>
    <td>${esc(catName(p.category))}</td><td>${esc([p.village, p.district].filter(Boolean).join(", ") || "—")}</td><td>${stChip(p.status)}</td><td class="mut">${esc(ago(p.created_at))}</td>
    <td style="text-align:right;white-space:nowrap">${p.status === "active" ? `<button class="btn ghost sm" data-a="suspendP" data-id="${esc(p.id)}">${t("suspend")}</button>`
      : p.status === "pending" ? `<a class="btn ghost sm" href="tel:+91${esc(p.phone)}">${t("callP")}</a> <button class="btn sm" data-a="approveP" data-id="${esc(p.id)}">${t("approve")}</button> <button class="btn ghost sm" data-a="rejectP" data-id="${esc(p.id)}">${t("reject")}</button>`
      : `<button class="btn ghost sm" data-a="restoreP" data-id="${esc(p.id)}">${t("restore")}</button>`}</td></tr>`).join("");
  return `<div class="toolbar"><div class="searchbox">${ic("search")}<input type="text" id="pq" value="${esc(A.pq)}" placeholder="${esc(t("search"))}" autocomplete="off"></div>
      <div class="seg" role="radiogroup">${flt.map(([v, k]) => `<button type="button" role="radio" aria-checked="${A.pst === v}" data-a="pFilter" data-v="${v}">${t(k)}</button>`).join("")}</div></div>
    <div class="panel">${L === null ? `<div class="empty"><span class="spinner"></span></div>` : rows ? `<div class="tablewrap"><table class="t"><tr><th>${t("thProv")}</th><th>${t("thCat")}</th><th>${t("thPlace")}</th><th>${t("thStatus")}</th><th>${t("thJoined")}</th><th></th></tr>${rows}</table></div>` : `<div class="empty">${t("noProv")}</div>`}</div>`;
}
function tabMisses(){
  const L = A.misses;
  if (L === null) return `<div class="panel"><div class="empty"><span class="spinner"></span></div></div>`;
  if (!L.length) return `<div class="panel"><div class="empty">${t("mNone")}</div></div>`;
  return `<div class="reports">${L.map((m, i) => `<div class="report open"><div class="rh"><b>${esc(m.q)}</b><span class="mut">${m.hits} ${t("mHits")}</span></div>
    ${(m.suggestions || []).map(sg => `<div class="rs">${esc(sg.word)} → <b>${esc(sg.near)}</b> <button class="btn sm" data-a="addSyn" data-w="${esc(sg.word)}" data-l="${esc(sg.near)}">${t("mAdd")}</button></div>`).join("")}
    <div class="ra"><input id="mw${i}" placeholder="${esc(t("mWord"))}" style="width:36%"> <input id="ml${i}" placeholder="${esc(t("mLike"))}" style="width:36%"> <button class="btn ghost sm" data-a="addSynRow" data-i="${i}">${t("mAdd")}</button>
    <button class="btn ghost sm" data-a="dismissMiss" data-q="${esc(m.q)}">${t("mDismiss")}</button></div></div>`).join("")}</div>`;
}
function tabReports(){
  const L = A.reports; const tone = { open:"bad", acknowledged:"lock", resolved:"ok" }, nm = { open:"rOpen", acknowledged:"rAck", resolved:"rResolved" };
  const rflt = [["", "allStatus"], ["open", "rOpen"], ["acknowledged", "rAck"], ["resolved", "rResolved"]];
  const chips = `<div class="toolbar"><div class="seg" role="radiogroup">${rflt.map(([v, k]) => `<button type="button" role="radio" aria-checked="${(A.rf || "") === v}" data-a="rFilter" data-v="${v}">${t(k)}</button>`).join("")}</div></div>`;
  const items = (L || []).filter(r => !A.rf || r.status === A.rf).map(r => `<div class="report ${r.status}"><div class="rh"><b>${esc(r.partner_name || t("unknownProv"))}</b><span class="chip ${tone[r.status] || ""}">${esc(t(nm[r.status] || "rOpen"))}</span><span class="mut">${esc(ago(r.created_at))}</span></div>
      <div class="rs">${esc(t("rsn")[r.reason] || r.reason)}${r.category ? " · " + esc(catName(r.category)) : ""}</div>${r.details ? `<p class="rd">${esc(r.details)}</p>` : ""}
      <div class="ra">${r.status === "open" ? `<button class="btn ghost sm" data-a="rStatus" data-id="${esc(r.id)}" data-v="acknowledged">${t("rAckBtn")}</button>` : ""}${r.status !== "resolved" ? `<button class="btn sm" data-a="rStatus" data-id="${esc(r.id)}" data-v="resolved">${t("rResolveBtn")}</button>` : `<button class="btn ghost sm" data-a="rStatus" data-id="${esc(r.id)}" data-v="open">${t("rReopen")}</button>`}
      ${r.partner_id && r.status !== "resolved" ? `<button class="btn ghost sm" data-a="suspendP" data-id="${esc(r.partner_id)}">${t("suspend")}</button>` : ""}</div></div>`).join("");
  return L === null ? `<div class="panel"><div class="empty"><span class="spinner"></span></div></div>` : chips + (items ? `<div class="reports">${items}</div>` : `<div class="panel"><div class="empty">${t("noReports")}</div></div>`);
}
/* ---------- control: areas, search settings, announcement, admins, customers ---------- */
const areaKind = () => ["S", "D", "T"][Math.min(A.ar.path.length, 2)];
const areaDefaultOpen = () => !A.settings || A.settings.areas_default !== "closed";
function tabAreas(){
  const ar = A.ar, kindLbl = { S:"State", D:"District", T:"Tehsil" };
  const crumbs = [`<button class="link" data-a="areaCrumb" data-i="-1">${esc(t("areaRoot"))}</button>`].concat(ar.path.map((x, i) => `<span class="mut">›</span><button class="link" data-a="areaCrumb" data-i="${i}">${esc(x.name)}</button>`)).join(" ");
  const f = (ar.filter || "").toLowerCase();
  const rows = (ar.rows || []).filter(r => !f || r.name.toLowerCase().includes(f)).map(r => {
    const chip = `<span class="chip ${r.effective ? "ok" : "bad"}">${esc(t(r.effective ? "areaOpen" : "areaClosed"))}</span><span class="mut sm">${esc(r.rule === null ? t("areaInherit") : t("areaRuleSet"))}</span>`;
    const drill = r.kind !== "T" ? `<button class="btn ghost sm" data-a="areaDrill" data-code="${r.code}" data-name="${esc(r.name)}">${ic("chev")}</button>` : "";
    return `<tr><td><b>${esc(r.name)}</b><div class="mut sm">${r.providers} ${esc(t("areaProv"))}</div></td><td>${chip}</td>
      <td style="white-space:nowrap;text-align:right"><button class="btn ghost sm" data-a="areaRule" data-kind="${r.kind}" data-code="${r.code}" data-name="${esc(r.name)}" data-v="1" ${r.rule === true ? "disabled" : ""}>${esc(t("areaOpenBtn"))}</button>
      <button class="btn ghost sm" data-a="areaRule" data-kind="${r.kind}" data-code="${r.code}" data-name="${esc(r.name)}" data-v="0" ${r.rule === false ? "disabled" : ""}>${esc(t("areaCloseBtn"))}</button>
      ${r.rule !== null ? `<button class="btn ghost sm" data-a="areaRule" data-kind="${r.kind}" data-code="${r.code}" data-v="n">${esc(t("areaResetBtn"))}</button>` : ""} ${drill}</td></tr>`;
  }).join("");
  const rules = (ar.rules || []).map(r => `<tr><td><b>${esc(r.name)}</b><div class="mut sm">${esc(kindLbl[r.kind])}${r.parent_name ? " · " + esc(r.parent_name) : ""}</div></td>
      <td><span class="chip ${r.enabled ? "ok" : "bad"}">${esc(t(r.enabled ? "areaOpen" : "areaClosed"))}</span></td><td style="text-align:right"><button class="btn ghost sm" data-a="areaRule" data-kind="${r.kind}" data-code="${r.code}" data-v="n">${esc(t("areaResetBtn"))}</button></td></tr>`).join("");
  return `<div class="panel"><div class="body"><div class="lbl">${esc(t("areaDefault"))}</div>
      <div class="seg" role="radiogroup"><button type="button" role="radio" aria-checked="${areaDefaultOpen()}" data-a="areaDefault" data-v="open">${esc(t("areaOpen"))}</button><button type="button" role="radio" aria-checked="${!areaDefaultOpen()}" data-a="areaDefault" data-v="closed">${esc(t("areaClosed"))}</button></div>
      <p class="mut sm">${esc(t("areaDefaultHint"))}</p></div></div>
    <div class="toolbar"><div>${crumbs}</div>${ar.rows && ar.rows.length > 12 ? `<div class="searchbox">${ic("search")}<input type="text" id="af" value="${esc(ar.filter)}" placeholder="${esc(t("areaFilter"))}" autocomplete="off"></div>` : ""}</div>
    <div class="panel">${ar.rows === null ? `<div class="empty"><span class="spinner"></span></div>` : rows ? `<div class="tablewrap"><table class="t">${rows}</table></div>` : `<div class="empty">${esc(t("areaNone"))}</div>`}</div>
    <div class="panel"><header><h2>${esc(t("areaRules"))}</h2></header>${ar.rules === null ? `<div class="empty"><span class="spinner"></span></div>` : rules ? `<div class="tablewrap"><table class="t">${rules}</table></div>` : `<div class="empty">${esc(t("areaNoRules"))}</div>`}</div>`;
}
function tabSettings(){
  const S = A.settings; if (S === null) return `<div class="panel"><div class="empty"><span class="spinner"></span></div></div>`;
  const v = k => S[k] == null ? "" : S[k];
  return `<div class="panel"><div class="body">
    <div class="fld"><label for="sDef">${esc(t("setDefRad"))}</label><input type="text" id="sDef" inputmode="numeric" maxlength="3" value="${esc(v("search_default_radius_km"))}"><p class="mut sm">${esc(t("setDefRadHint"))}</p></div>
    <div class="fld"><label for="sMax">${esc(t("setMaxRad"))}</label><input type="text" id="sMax" inputmode="numeric" maxlength="3" value="${esc(v("search_max_radius_km"))}"><p class="mut sm">${esc(t("setMaxRadHint"))}</p></div>
    <button class="btn" data-a="saveSettings">${esc(t("save"))}</button></div></div>`;
}
function tabNotice(){
  const S = A.settings; if (S === null) return `<div class="panel"><div class="empty"><span class="spinner"></span></div></div>`;
  const n = A.nt || (A.nt = Object.assign({ active:false, level:"info", en:"", hi:"" }, S.notice || {}));
  const txt = LANG === "hi" ? (n.hi || n.en) : (n.en || n.hi);
  return `<div class="panel"><div class="body">
    <label class="setting"><span class="txt"><b>${esc(t("ntOn"))}</b></span><span class="sw"><input type="checkbox" id="ntOn" ${n.active ? "checked" : ""}><i></i></span></label>
    <div><div class="lbl">${esc(t("ntLevel"))}</div><div class="seg" role="radiogroup"><button type="button" role="radio" aria-checked="${n.level !== "warn"}" data-a="ntLevel" data-v="info">${esc(t("ntInfo"))}</button><button type="button" role="radio" aria-checked="${n.level === "warn"}" data-a="ntLevel" data-v="warn">${esc(t("ntWarn"))}</button></div></div>
    <div class="fld"><label for="ntHi">${esc(t("ntHi"))}</label><textarea id="ntHi" rows="3" maxlength="300">${esc(n.hi)}</textarea></div>
    <div class="fld"><label for="ntEn">${esc(t("ntEn"))}</label><textarea id="ntEn" rows="3" maxlength="300">${esc(n.en)}</textarea><p class="mut sm">${esc(t("ntHint"))}</p></div>
    ${txt ? `<div><div class="lbl">${esc(t("ntPreview"))}</div><div class="chip ${n.level === "warn" ? "lock" : ""}" style="white-space:normal;line-height:1.4;padding:10px 12px;border-radius:10px">${esc(txt)}</div></div>` : ""}
    <button class="btn" data-a="saveNotice">${esc(t("ntSave"))}</button></div></div>`;
}
function tabAdmins(){
  const L = A.admins;
  const rows = (L || []).map(a => `<tr><td><b>+91 ${esc(a.mobile)}</b>${a.is_me ? ` <span class="chip ok">${esc(t("adMe"))}</span>` : ""}<div class="mut sm">${esc(a.note || "")}</div></td><td class="mut sm">${esc(ago(a.added_at))}</td>
      <td style="text-align:right">${a.is_me ? "" : `<button class="btn ghost sm" data-a="rmAdmin" data-m="${esc(a.mobile)}">${esc(t("adRm"))}</button>`}</td></tr>`).join("");
  return `<div class="panel"><header><h2>${esc(t("adAdd"))}</h2></header><div class="body">
      <div class="fld"><label for="adMobile">${esc(t("mobile"))}</label><input type="tel" id="adMobile" inputmode="numeric" maxlength="10" autocomplete="off"></div>
      <div class="fld"><label for="adNote">${esc(t("adNote"))}</label><input type="text" id="adNote" maxlength="80" autocomplete="off"></div>
      <button class="btn" data-a="addAdmin">${esc(t("add"))}</button></div></div>
    <div class="panel">${L === null ? `<div class="empty"><span class="spinner"></span></div>` : `<div class="tablewrap"><table class="t">${rows}</table></div>`}</div>`;
}
function tabCustomers(){
  const L = A.customers;
  const rows = (L || []).map(c => `<tr><td><b>${esc(c.full_name || "—")}</b><div class="mut sm">${esc(c.email || "")}</div></td><td>${c.mobile ? "+91 " + esc(c.mobile) : "—"}</td><td class="mut sm">${esc(c.location || "")}</td><td class="mut sm">${esc(ago(c.created_at))}</td></tr>`).join("");
  return `<div class="toolbar"><div class="searchbox">${ic("search")}<input type="text" id="cq" value="${esc(A.cq)}" placeholder="${esc(t("cSearch"))}" autocomplete="off"></div></div>
    <div class="panel">${L === null ? `<div class="empty"><span class="spinner"></span></div>` : rows ? `<div class="tablewrap"><table class="t"><tr><th>${t("thName")}</th><th>${t("thMobile")}</th><th>${t("thLoc")}</th><th>${t("thJoined")}</th></tr>${rows}</table></div>` : `<div class="empty">${esc(t("noCust"))}</div>`}</div>`;
}
async function loadAreas(){
  const kind = areaKind(), parent = A.ar.path.length ? A.ar.path[A.ar.path.length - 1].code : null;
  const [a, r, st] = await Promise.all([B.areaTree(kind, parent), B.listAreaRules(), B.getSettings()]);
  A.ar.rows = a.ok && Array.isArray(a.json) ? a.json : []; A.ar.rules = r.ok && Array.isArray(r.json) ? r.json : [];
  if (st.ok && st.json) A.settings = st.json;
}
async function loadSettings(){ const r = await B.getSettings(); if (r.ok && r.json) A.settings = r.json; A.nt = null; }
async function loadAdmins(){ const r = await B.listAdmins(); if (r.ok && Array.isArray(r.json)) A.admins = r.json; }
async function loadCustomers(){ const r = await B.listCustomers(A.cq); if (r.ok && Array.isArray(r.json)) A.customers = r.json; }
function installControl(){ Object.assign(act, {
  async areaDrill(el){ A.ar.path.push({ code:+el.dataset.code, name:el.dataset.name }); A.ar.rows = null; A.ar.filter = ""; render(); await loadAreas(); render(); },
  async areaCrumb(el){ A.ar.path = A.ar.path.slice(0, +el.dataset.i + 1); A.ar.rows = null; A.ar.filter = ""; render(); await loadAreas(); render(); },
  async areaRule(el){
    const v = el.dataset.v, name = el.dataset.name || "";
    if (v === "0" && !(await ask({ title:t("areaCloseAsk") + (name ? " — " + name : ""), body:t("areaCloseBody"), ok:t("areaCloseBtn"), danger:true }))) return;
    const r = await B.setAreaRule(el.dataset.kind, +el.dataset.code, v === "1" ? true : v === "0" ? false : null); if (!r.ok) return toast(errMsg(r));
    toast(t("updated")); await loadAreas(); render(); },
  async areaDefault(el){
    if (el.dataset.v === "closed" && !(await ask({ title:t("areaCloseAsk"), body:t("areaCloseBody"), ok:t("areaCloseBtn"), danger:true }))) return;
    const r = await B.setSetting("areas_default", el.dataset.v); if (!r.ok) return toast(errMsg(r));
    A.settings = Object.assign(A.settings || {}, { areas_default:el.dataset.v }); await loadAreas(); toast(t("updated")); render(); },
  async saveSettings(){
    const num = id => { const x = ($(id).value || "").trim(); if (!x) return null; if (!/^\d{1,3}$/.test(x) || +x < 1 || +x > 500) return NaN; return +x; };
    const d = num("#sDef"), m = num("#sMax"); if (Number.isNaN(d) || Number.isNaN(m)) return toast(t("setRange"));
    for (const [k, v] of [["search_default_radius_km", d], ["search_max_radius_km", m]]) { const r = await B.setSetting(k, v); if (!r.ok) return toast(errMsg(r)); }
    toast(t("setSaved")); await loadSettings(); render(); },
  ntLevel(el){ syncNotice(); A.nt.level = el.dataset.v; render(); },
  async saveNotice(){
    syncNotice(); const n = A.nt; if (n.active && !n.en.trim() && !n.hi.trim()) return toast(t("ntEmpty"));
    const r = await B.setSetting("notice", { active:!!n.active, level:n.level, en:n.en.trim(), hi:n.hi.trim() }); if (!r.ok) return toast(errMsg(r));
    toast(t("saved")); await loadSettings(); render(); },
  async addAdmin(){
    const m = ($("#adMobile").value || "").replace(/\D/g, ""); if (!/^[6-9]\d{9}$/.test(m)) return toast(t("badMobile"));
    const r = await B.addAdmin(m, ($("#adNote").value || "").trim()); if (!r.ok) return toast(errMsg(r));
    toast(t("adAdded")); await loadAdmins(); render(); },
  async rmAdmin(el){ if (!(await ask({ title:t("adRmAsk"), body:t("adRmBody"), ok:t("adRm"), danger:true }))) return;
    const r = await B.removeAdmin(el.dataset.m); if (!r.ok) return toast(errMsg(r)); await loadAdmins(); render(); },
}); }
function syncNotice(){ if (!A.nt || !$("#ntEn")) return; A.nt.active = $("#ntOn").checked; A.nt.en = $("#ntEn").value; A.nt.hi = $("#ntHi").value; }
let afT, cqT;
document.addEventListener("input", e => {
  if (e.target.id === "af") { A.ar.filter = e.target.value; clearTimeout(afT); afT = setTimeout(() => { render(); const i = $("#af"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 150); }
  if (e.target.id === "cq") { clearTimeout(cqT); cqT = setTimeout(async () => { A.cq = e.target.value.trim(); await loadCustomers(); render(); const i = $("#cq"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 350); }
});
const TABS = [["home","nHome","hHome","dHome"],["providers","nProviders","hProviders","dProviders"],["reports","nReports","hReports","dReports"],["misses","nMisses","hMisses","dMisses"],["form","nForm","hForm","dForm"],["cats","nCats","hCats","dCats"],["custom","nCustom","hCustom","dCustom"],["policy","nPolicy","hPolicy","dPolicy"],["invites","nInvites","hInvites","dInvites"],["areas","nAreas","hAreas","dAreas"],["settings","nSettings","hSettings","dSettings"],["notice","nNotice","hNotice","dNotice"],["admins","nAdmins","hAdmins","dAdmins"],["customers","nCustomers","hCustomers","dCustomers"]];
const NAVG = [["gMain", ["home"]], ["gPeople", ["providers", "customers", "reports", "misses", "invites"]], ["gControl", ["areas", "settings", "notice", "admins"]], ["gForm", ["form", "cats", "custom", "policy"]]];
function viewMain(){
  const cur = TABS.find(x => x[0] === A.tab);
  const body = { home:tabHome, providers:tabProviders, reports:tabReports, misses:tabMisses, form:tabForm, cats:tabCats, custom:tabCustom, policy:tabPolicy, invites:tabInvites, areas:tabAreas, settings:tabSettings, notice:tabNotice, admins:tabAdmins, customers:tabCustomers }[A.tab]();
  const badge = k => { const n = !A.stats ? 0 : k === "reports" ? A.stats.reports_open : k === "providers" ? (A.stats.providers || {}).pending : 0; return n ? `<em class="badge">${n}</em>` : ""; };
  const nav = NAVG.map(([g, keys]) => `<div class="grp">${t(g)}</div>` + keys.map(k => { const x = TABS.find(y => y[0] === k); return `<button data-tab="${k}" ${A.tab === k ? 'aria-current="page"' : ""}>${ic(k)}<span>${t(x[1])}</span>${badge(k)}</button>`; }).join("")).join("");
  const isCfg = ["form", "cats", "custom"].includes(A.tab);
  return `<div class="shell ${A.menu ? "menu-open" : ""}"><header class="topbar"><button class="ico menubtn" data-a="toggleMenu" aria-label="${esc(t("menu"))}">${ic("menu")}</button><div class="brand">${LOGO}<b>${t("appName")}</b></div><div class="tt">${t(cur[1])}</div></header>
    <div class="scrim" data-a="toggleMenu"></div>
    <aside class="side"><div class="brand">${LOGO}<div><b>${t("appName")}</b><small>${t("console")}${DEMO ? `<span class="demo">${t("demo")}</span>` : ""}</small></div></div>
      <nav class="nav" aria-label="${esc(t("console"))}">${nav}</nav>
      <div class="foot">${langSeg(false)}<button class="signout" data-a="signOut">${ic("out")}<span>${t("signOut")}</span></button></div></aside>
    <main class="main"><div class="head"><h1>${t(cur[2])}</h1><p>${t(cur[3])}</p>${isCfg ? `<div class="meta"><span class="chip">${t("formVer")} ${A.version}</span></div>` : ""}</div>${body}</main>
    <div class="bar" id="bar" ${A.dirty ? "" : "hidden"}><span class="msg">${t("unsaved")}</span><button class="ghost btn" data-a="discard">${t("discard")}</button><button class="btn" data-a="save">${t("save")}</button></div></div>`;
}
function render(){
  const ae = document.activeElement, keep = ae && ae.id, scroll = window.scrollY;
  document.documentElement.lang = LANG;
  $("#app").innerHTML = A.stage === "login" ? viewLogin() : A.stage === "noaccess" ? viewNoAccess() : viewMain();
  if (keep) { const e = document.getElementById(keep); if (e) e.focus(); }
  window.scrollTo(0, scroll);
}
const syncBar = () => { const b = $("#bar"); if (b) b.hidden = !A.dirty; const ps = $("#polSave"); if (ps) ps.disabled = !A.dirty; };
const dirty = () => { A.dirty = true; syncBar(); };

/* ---------- actions ---------- */
async function loadAll(){
  const r = await B.getCfg();
  if (!r) { A.err = t("loadFail"); A.stage = "login"; return render(); }
  A.cfg = clone(r.config); A.version = r.version; A.dirty = false;
  A.cfg.custom = A.cfg.custom || []; A.cfg.registration = A.cfg.registration || { invite_only:false };
  A.stage = "main"; render(); loadStats().then(render);
  const iv = await B.listInvites(); if (iv.ok && Array.isArray(iv.json)) { A.invites = iv.json; if (A.tab === "invites") render(); }
}
async function loadStats(){ const r = await B.stats(); if (r.ok && r.json) A.stats = r.json; }
async function loadPartners(){ const r = await B.listPartners(A.pq, A.pst); if (r.ok && Array.isArray(r.json)) A.partners = r.json; }
async function loadReports(){ const r = await B.listReports(); if (r.ok && Array.isArray(r.json)) A.reports = r.json; }
async function loadMisses(){ const r = await B.listMisses(); if (r.ok && Array.isArray(r.json)) A.misses = r.json; }
async function loadTab(){ if (A.tab === "areas") { A.ar.rows = null; render(); await loadAreas(); return render(); } if (A.tab === "settings" || A.tab === "notice") { if (A.settings === null || A.tab === "notice") A.nt = null; await loadSettings(); return render(); } if (A.tab === "admins") { await loadAdmins(); return render(); } if (A.tab === "customers") { await loadCustomers(); return render(); } if (A.tab === "misses") { await loadMisses(); return render(); } if (A.tab === "home") await loadStats(); else if (A.tab === "providers") await loadPartners(); else if (A.tab === "reports") { await loadReports(); await loadStats(); } else if (A.tab === "invites") await refreshInvites(); render(); }
const refreshInvites = async () => { const iv = await B.listInvites(); if (iv.ok && Array.isArray(iv.json)) A.invites = iv.json; };
const act = {
  async sendOtp(){ A.mobile = ($("#mobile").value || "").replace(/\D/g, ""); if (!/^[6-9]\d{9}$/.test(A.mobile)) { A.err = t("badMobile"); return render(); }
    A.busy = true; A.err = ""; render(); const ok = await B.sendOtp(A.mobile); A.busy = false; if (ok) A.otp = true; else A.err = t("otpFail"); render(); },
  changeNumber(){ A.otp = false; A.otpVal = ""; A.err = ""; render(); },
  async resendOtp(){ A.busy = true; A.err = ""; render(); const ok = await B.sendOtp(A.mobile); A.busy = false; if (ok) { A.otpVal = ""; toast(t("otpResent")); } else A.err = t("otpFail"); render(); },
  async verify(){ const code = ($("#otp").value || "").trim(); A.otpVal = code;
    if (!/^\d{6}$/.test(code)) { A.err = t("enter6"); return render(); }   // no server call for an empty / short code
    A.busy = true; render(); const ok = await B.verify(A.mobile, code); A.busy = false;
    if (!ok) { A.err = t("otpWrong"); return render(); } A.err = "";
    if (!(await B.isAdmin())) { A.stage = "noaccess"; return render(); } await loadAll(); },
  signOut(){ sess.clear(); A.stage = "login"; A.otp = false; A.cfg = null; A.dirty = false; A.err = ""; render(); },
  async save(){ const r = await B.saveCfg(A.cfg); if (!r.ok) return toast(errMsg(r)); toast(t("saved")); await loadAll(); },
  async discard(){ await loadAll(); toast(t("discarded")); },
  vis(el){ const f = A.cfg.fields[el.dataset.k], v = el.dataset.v; f.enabled = v !== "off"; f.required = v === "req"; dirty(); render(); },
  async addCat(){
    const en = await ask({ title:t("catPrompt"), body:t("catPromptBody"), input:true, placeholder:t("catPh"), ok:t("add") }); if (!en) return;
    const code = slug(en); if (code.length < 2) return toast(t("nameNeedsLatin"));
    if (A.cfg.categories.some(c => c.code === code)) return toast(t("catExists"));
    A.cfg.categories.push({ code, label_en:en, label_hi:"", enabled:true, vehicle:false, fitness:false, cev:false, subs:[] }); A.open.add("cat:" + code); dirty(); render(); },
  async rmCat(el){ if (!(await ask({ title:t("rmCatAsk"), body:t("rmCatBody"), ok:t("del"), danger:true }))) return; A.cfg.categories.splice(+el.dataset.i, 1);
    A.cfg.custom.forEach(f => { if (f.categories) f.categories = f.categories.filter(x => x === "*" || A.cfg.categories.some(c => c.code === x)); }); dirty(); render(); },
  addSub(el){ A.cfg.categories[+el.dataset.i].subs.push({ en:"", hi:"" }); dirty(); render(); },
  rmSub(el){ A.cfg.categories[+el.dataset.i].subs.splice(+el.dataset.j, 1); dirty(); render(); },
  async addCustom(){
    const type = $("#newType").value; const en = await ask({ title:t("cfPrompt"), body:t("cfPromptBody"), input:true, placeholder:t("cfPh"), ok:t("add") }); if (!en) return;
    let id = slug(en); if (id.length < 2) return toast(t("nameNeedsLatin"));
    if (!/^[a-z]/.test(id)) id = "f_" + id; while (A.cfg.custom.some(f => f.id === id)) id += "_2";
    A.cfg.custom.push({ id, type, label_en:en, label_hi:"", required:false, enabled:true, show_public:false, options:type === "select" ? [{en:"",hi:""},{en:"",hi:""}] : [], categories:["*"] }); A.open.add("cf:" + id); dirty(); render(); },
  async rmCustom(el){ if (!(await ask({ title:t("rmCfAsk"), body:t("rmCfBody"), ok:t("del"), danger:true }))) return; A.cfg.custom.splice(+el.dataset.i, 1); dirty(); render(); },
  addOpt(el){ A.cfg.custom[+el.dataset.i].options.push({ en:"", hi:"" }); dirty(); render(); },
  rmOpt(el){ A.cfg.custom[+el.dataset.i].options.splice(+el.dataset.j, 1); dirty(); render(); },
  invToggle(){ A.invForm = !A.invForm; render(); },
  async createInvite(){
    const name = ($("#invName").value || "").trim(), mobile = ($("#invMobile").value || "").replace(/\D/g, ""), cat = $("#invCat").value, days = parseInt($("#invDays").value, 10) || 14;
    if (mobile && !/^[6-9]\d{9}$/.test(mobile)) return toast(t("badMobile"));
    const r = await B.createInvite(name, mobile, cat, days, $("#invSkip").value === "1"); if (!r.ok) return toast(errMsg(r));
    A.lastInvite = { code:r.json.code, name, mobile }; A.invForm = false; await refreshInvites(); render(); },
  async revoke(el){ if (!(await ask({ title:t("revokeAsk"), body:t("revokeBody"), ok:t("revoke"), danger:true }))) return;
    const r = await B.revoke(el.dataset.id); if (!r.ok) return toast(errMsg(r)); await refreshInvites(); render(); },
  toggleMenu(){ A.menu = !A.menu; render(); },
  pFilter(el){ A.pst = el.dataset.v; loadPartners().then(render); },
  rFilter(el){ A.rf = el.dataset.v; render(); },
  ivFilter(el){ A.ivf = el.dataset.v; render(); },
  providerInfo(id){
    const p = (A.partners || []).find(x => x.id === id); if (!p) return;
    const row = (k, v) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--line2)"><span class="lbl" style="margin:0">${esc(t(k))}</span><b style="text-align:right">${esc(v || "—")}</b></div>`;
    const d = $("#dlg");
    d.innerHTML = `<form method="dialog" class="dlg"><h3>${esc(p.full_name || "—")}</h3>
      ${row("thCat", catName(p.category))}${row("thPlace", [p.village, p.district].filter(Boolean).join(", "))}${row("mobile", p.phone)}${row("thStatus", t({ active:"sActive", suspended:"sSuspended", paused:"sPaused", pending:"sPending", rejected:"sRejected" }[p.status] || "sRemoved"))}${row("thJoined", (p.created_at || "").slice(0, 10))}
      <div class="acts" style="margin-top:14px"><button class="btn ghost" value="cancel" formnovalidate>${esc(t("close"))}</button></div></form>`;
    d.returnValue = ""; d.showModal();
  },
  async suspendP(el){ if (!(await ask({ title:t("suspendAsk"), body:t("suspendBody"), ok:t("suspend"), danger:true }))) return;
    const r = await B.setPartnerStatus(el.dataset.id, "suspended"); if (!r.ok) return toast(errMsg(r)); toast(t("updated")); await Promise.all([loadPartners(), loadStats(), A.tab === "reports" ? loadReports() : 0]); render(); },
  async approveP(el){ const r = await B.setPartnerStatus(el.dataset.id, "active"); if (!r.ok) return toast(errMsg(r)); toast(t("approved")); await Promise.all([loadPartners(), loadStats()]); render(); },
  async rejectP(el){ if (!(await ask({ title:t("rejectAsk"), body:t("rejectBody"), ok:t("reject"), danger:true }))) return;
    const r = await B.setPartnerStatus(el.dataset.id, "rejected"); if (!r.ok) return toast(errMsg(r)); toast(t("updated")); await Promise.all([loadPartners(), loadStats()]); render(); },
  goPending(){ A.tab = "providers"; A.pst = "pending"; A.partners = null; render(); loadTab(); },
  async restoreP(el){ const r = await B.setPartnerStatus(el.dataset.id, "active"); if (!r.ok) return toast(errMsg(r)); toast(t("updated")); await Promise.all([loadPartners(), loadStats()]); render(); },
  async addSyn(el){ const r = await B.addSynonym(el.dataset.w, el.dataset.l); if (!r.ok) return toast(errMsg(r)); toast(t("mAdded")); await loadMisses(); render(); },
  async addSynRow(el){ const i = el.dataset.i, w = ($("#mw" + i) || {}).value || "", l = ($("#ml" + i) || {}).value || ""; if (!w.trim()) return;
    const r = await B.addSynonym(w, l); if (!r.ok) return toast(errMsg(r)); toast(t("mAdded")); await loadMisses(); render(); },
  async dismissMiss(el){ const r = await B.dismissMiss(el.dataset.q); if (!r.ok) return toast(errMsg(r)); await loadMisses(); render(); },
  async rStatus(el){ const r = await B.setReportStatus(el.dataset.id, el.dataset.v); if (!r.ok) return toast(errMsg(r)); await Promise.all([loadReports(), loadStats()]); render(); },
  async copy(el){ try { await navigator.clipboard.writeText(el.dataset.v); toast(t("copied")); } catch(e){ await ask({ title:t("copyManual"), input:true, value:el.dataset.v }); } },
};
installControl();
document.addEventListener("click", e => {
  const l = e.target.closest("[data-lang]"); if (l) { LANG = l.dataset.lang; store.set("kaamo.admin.lang", LANG); return render(); }
  const tb = e.target.closest("[data-tab]"); if (tb) { A.tab = tb.dataset.tab; A.menu = false; render(); window.scrollTo(0, 0); return loadTab(); }
  const a = e.target.closest("[data-a]"); if (a && act[a.dataset.a]) return act[a.dataset.a](a);
  const row = e.target.closest("tr[data-pid]"); if (row && !e.target.closest("button, a")) act.providerInfo(row.dataset.pid);
});
let pqT; document.addEventListener("input", e => { if ((e.target.id === "otp" || e.target.id === "mobile") && A.err) { A.err = ""; const m = document.querySelector(".auth .errtxt"); if (m) m.remove(); }
  if (e.target.id === "pq") { clearTimeout(pqT); pqT = setTimeout(async () => { A.pq = e.target.value.trim(); await loadPartners(); render(); const i = $("#pq"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 350); return; }
  const el = e.target; if (!el.dataset || !el.dataset.p || !A.cfg || el.dataset.t === "bool") return;
  setPath(A.cfg, el.dataset.p, el.dataset.t === "list" ? el.value.split(/[,\n،]/).map(x => x.trim()).filter(Boolean).slice(0, 20) : el.value); dirty(); });
document.addEventListener("toggle", e => { const d = e.target; if (!d.matches || !d.matches("details.item")) return; d.open ? A.open.add(d.dataset.k) : A.open.delete(d.dataset.k); }, true);
document.addEventListener("change", e => {
  const el = e.target; if (!A.cfg) return;
  if (el.dataset.p && el.dataset.t === "bool") {
    setPath(A.cfg, el.dataset.p, el.checked); dirty();
    if (/^categories\.\d+\.vehicle$/.test(el.dataset.p) && !el.checked) setPath(A.cfg, el.dataset.p.replace("vehicle", "fitness"), false);
    if (/^categories\.\d+\.fitness$/.test(el.dataset.p) && el.checked) setPath(A.cfg, el.dataset.p.replace("fitness", "vehicle"), true);
    render(); return;
  }
  if (el.dataset.cfall !== undefined) { const f = A.cfg.custom[+el.dataset.cfall]; f.categories = el.checked ? ["*"] : A.cfg.categories.map(c => c.code); dirty(); render(); return; }
  if (el.dataset.cfcat !== undefined) { const f = A.cfg.custom[+el.dataset.cfcat]; const set = new Set(f.categories.filter(x => x !== "*")); el.checked ? set.add(el.value) : set.delete(el.value); f.categories = [...set]; if (!f.categories.length) f.categories = ["*"]; dirty(); render(); }
});
window.addEventListener("beforeunload", e => { if (A.dirty) { e.preventDefault(); e.returnValue = ""; } });

/* ---------- boot ---------- */
sess.load(); render();
(async () => {
  if (DEMO) return;
  if (sess.s) { if (await B.isAdmin()) await loadAll(); else { const r = await rpc("is_admin", {}); A.stage = r.code === 401 ? "login" : "noaccess"; render(); } }
})();
})();
