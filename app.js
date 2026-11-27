/* ===== ApplyFlow — Internship Application Tracker ===== */
const STATUSES = [
  { key: "not_sent",    label: "Not sent",        color: "#78857D" },
  { key: "sent",        label: "Applied",         color: "#456678" },
  { key: "replied",     label: "Replied",         color: "#3B6E5C" },
  { key: "oa",          label: "OA / Assessment", color: "#5A7D6C" },
  { key: "interview",   label: "Interview",       color: "#A66B18" },
  { key: "offer",       label: "Offer",           color: "#245B45" },
  { key: "rejected",    label: "Rejected",        color: "#B4433E" },
  { key: "no_response", label: "No response",     color: "#68756D" },
];
const statusByKey = Object.fromEntries(STATUSES.map(s => [s.key, s]));

function normalizeStatus(raw) {
  if (!raw) return "not_sent";
  const t = String(raw).trim();
  const low = t.toLowerCase();
  if (t === "لسا ما بعثت") return "not_sent";
  if (statusByKey[low]) return low;
  if (["oa", "assessment", "online assessment", "coding challenge"].includes(low)) return "oa";
  const found = STATUSES.find(s => s.label.toLowerCase() === low);
  return found ? found.key : "not_sent";
}

// ── Customize me ──────────────────────────────────────────────────────────
// The app has one generic yes/no "match" flag per application (originally "Flutter").
// Rename it here to whatever you track: "Remote", "Paid", "Dream role"…
const MATCH_LABEL = "Match";
// ──────────────────────────────────────────────────────────────────────────

// interpret a truthy-ish text value from a sheet ("yes", "true", "1"…) as the match flag
function deriveMatch(v) {
  return ["yes", "true", "1", "★", "نعم", "proven"].includes(String(v || "").trim().toLowerCase());
}

const CHECKLIST_ITEMS = [
  ["resume", "Resume"],
  ["coverLetter", "Cover letter"],
  ["portfolio", "Portfolio"],
  ["referral", "Referral"],
];

function normalizeChecklist(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    resume: Boolean(src.resume),
    coverLetter: Boolean(src.coverLetter),
    portfolio: Boolean(src.portfolio),
    referral: Boolean(src.referral),
  };
}

function parseChecklist(raw) {
  if (raw && typeof raw === "object") return normalizeChecklist(raw);
  const s = String(raw || "").trim();
  if (!s) return normalizeChecklist(null);
  if (s.startsWith("{")) {
    try { return normalizeChecklist(JSON.parse(s)); } catch (e) { /* fall through */ }
  }
  const low = s.toLowerCase();
  return {
    resume: /\bresume\b|\bcv\b/.test(low),
    coverLetter: /\bcover\b/.test(low),
    portfolio: /\bportfolio\b|\bgithub\b/.test(low),
    referral: /\breferral\b|\boutreach\b/.test(low),
  };
}

function formatChecklist(chk) {
  const c = normalizeChecklist(chk);
  return CHECKLIST_ITEMS.filter(([k]) => c[k]).map(([, label]) => label).join(", ");
}

function normalizeWorkMode(v) {
  const low = String(v || "").trim().toLowerCase();
  if (!low) return "";
  if (low === "remote") return "Remote";
  if (low === "hybrid") return "Hybrid";
  if (low === "on-site" || low === "onsite" || low === "on site" || low === "in-person") return "On-site";
  return String(v).trim();
}

/* ---- country / region resolution ---- */
// canonical English name for a country value found in the data (Arabic or English)
const COUNTRY_CANON = {
  "الأردن": "Jordan", "الاردن": "Jordan", "jordan": "Jordan",
  "الخليج": "Gulf", "gulf": "Gulf",
  "الإمارات": "UAE", "الامارات": "UAE", "uae": "UAE", "u.a.e": "UAE",
  "السعودية": "Saudi Arabia", "saudi": "Saudi Arabia", "saudi arabia": "Saudi Arabia", "ksa": "Saudi Arabia",
  "قطر": "Qatar", "qatar": "Qatar",
  "الكويت": "Kuwait", "kuwait": "Kuwait",
  "البحرين": "Bahrain", "bahrain": "Bahrain",
  "عمان": "Oman", "oman": "Oman",
  "remote": "Remote",
  "usa": "United States", "us": "United States", "u.s.": "United States", "united states": "United States",
  "uk": "United Kingdom", "united kingdom": "United Kingdom",
  "europe": "Europe", "eu": "Europe",
  "other": "Other",
};
// map a known city to its country, for rows that don't carry a country of their own
const CITY_COUNTRY = {
  "amman": "Jordan", "irbid": "Jordan", "zarqa": "Jordan", "aqaba": "Jordan", "madaba": "Jordan",
  "عمّان": "Jordan", "عمان": "Jordan", "إربد": "Jordan", "اربد": "Jordan", "الزرقاء": "Jordan", "العقبة": "Jordan",
  "dubai": "Gulf", "abu dhabi": "Gulf", "sharjah": "Gulf", "ajman": "Gulf",
  "riyadh": "Gulf", "jeddah": "Gulf", "dammam": "Gulf", "khobar": "Gulf", "mecca": "Gulf", "medina": "Gulf",
  "doha": "Gulf", "kuwait city": "Gulf", "manama": "Gulf", "muscat": "Gulf",
  "دبي": "Gulf", "الرياض": "Gulf", "جدة": "Gulf", "الدوحة": "Gulf", "أبوظبي": "Gulf", "الدمام": "Gulf",
};
function canonCountry(v) {
  const t = String(v || "").trim();
  if (!t) return "";
  return COUNTRY_CANON[t.toLowerCase()] || COUNTRY_CANON[t] || t;
}
function countryFromCity(city) {
  const raw = String(city || "").trim();
  const c = raw.toLowerCase();
  return CITY_COUNTRY[c] || CITY_COUNTRY[raw] || "";
}
// a city cell that is actually a country name (e.g. "Jordan") counts as that country
function cityAsCountry(city) {
  const t = String(city || "").trim();
  return COUNTRY_CANON[t.toLowerCase()] || COUNTRY_CANON[t] || "";
}
// only return a sheet/tab name if it maps to a real known country (so "Banks & Fintech" is ignored)
function knownCountry(v) {
  const t = String(v || "").trim();
  return COUNTRY_CANON[t.toLowerCase()] || COUNTRY_CANON[t] || "";
}
// pick the best country: explicit value → city → sheet name → "Other"
function resolveCountry(regionRaw, city, sheetName) {
  return canonCountry(regionRaw) || countryFromCity(city) || cityAsCountry(city) || knownCountry(sheetName) || "Other";
}

const LS_KEY = "job_tracker_state_v1";
const THEME_KEY = "job_tracker_theme";
const FOLLOWUP_PREVIEW_KEY = "applyflow_followup_preview_variant"; // dev-only local preview override
const VISITOR_ID_KEY = "applyflow_visitor_id";
const DEMO_MODE_KEY = "applyflow_demo_mode";
const DEMO_INIT_KEY = "applyflow_demo_initialized";
const FOLLOWUP_FLAG_KEY = "follow_up_experience";
const FOLLOWUP_METRIC_EVENT = "follow_up_completed";
let companies = [];
let filterRegion = "all";
let filterStatus = "all";
let filterMatch = false;
let filterStar = false;
let sortBy = "default"; // default | deadline | name | status | recent | oldest
let searchTerm = "";
let followupPreviewVariant = "auto"; // "auto" (Flagsmith/fallback) | "basic" | "personalised"
let demoMode = false;
let visitorId = "";
let flagsmithStatus = "unconfigured"; // "unconfigured" | "initializing" | "ready" | "error"
let flagsmithIdentified = false;
let exposureRecordedKey = "";
const followupDraftState = {};
const radarStepEditorOpen = new Set();

function isDemoModeActive() {
  return demoMode && companies.some(c => Boolean(c.isDemo));
}

function setDemoMode(enabled) {
  demoMode = Boolean(enabled);
  try {
    localStorage.setItem(DEMO_MODE_KEY, demoMode ? "true" : "false");
    localStorage.setItem(DEMO_INIT_KEY, "1");
  } catch (e) {}
}

/* ---- anonymous visitor identity & Flagsmith SDK integration ---- */
function generateAnonymousVisitorId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return "anon_" + crypto.randomUUID();
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
    return `anon_${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return "anon_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
}

function getOrCreateVisitorId() {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^anon_[a-zA-Z0-9_-]{8,}$/.test(existing)) return existing;
    const created = generateAnonymousVisitorId();
    localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch (e) {
    return generateAnonymousVisitorId();
  }
}

function isDevPreviewAllowed() {
  if (typeof location === "undefined") return true;
  const host = location.hostname || "";
  return location.protocol === "file:" || host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

function isDevOverrideActive() {
  return isDevPreviewAllowed() && (followupPreviewVariant === "basic" || followupPreviewVariant === "personalised");
}

function mapFlagsmithVariation(rawValue) {
  const v = String(rawValue == null ? "" : rawValue).trim().toLowerCase();
  if (v === "control" || v === "basic" || v === "variant_a") return "basic";
  if (v === "personalized_draft" || v === "personalised_draft" || v === "personalised" || v === "personalized" || v === "variant_b") return "personalised";
  return null;
}

function getFlagsmithClient() {
  return typeof window !== "undefined" ? window.flagsmith : null;
}

function getFlagsmithEnvId() {
  const cfg = typeof window !== "undefined" ? window.APPLYFLOW_CONFIG : null;
  return String((cfg && cfg.flagsmithEnvironmentId) || "").trim();
}

function resolveFollowupVariant() {
  if (isDevOverrideActive()) return followupPreviewVariant;
  if (isDemoModeActive()) return "personalised";
  const fs = getFlagsmithClient();
  if (flagsmithStatus === "ready" && flagsmithIdentified && fs && fs.identity === visitorId) {
    const flag = fs.flags && fs.flags[FOLLOWUP_FLAG_KEY];
    if (flag) {
      if (!flag.enabled) return "personalised";
      const raw = flag.value != null && flag.value !== "" ? flag.value : flag.variant;
      const mapped = mapFlagsmithVariation(raw);
      if (mapped) return mapped;
    } else if (typeof fs.getValue === "function") {
      const val = fs.getValue(FOLLOWUP_FLAG_KEY, { skipAnalytics: true });
      const mapped = mapFlagsmithVariation(val);
      if (mapped) return mapped;
    }
  }
  return "personalised"; // safe offline / unconfigured / disabled / unknown variation fallback
}

function recordFollowupExposureIfEligible(hasFollowupItems) {
  if (!hasFollowupItems || isDemoModeActive() || isDevOverrideActive()) return;
  const fs = getFlagsmithClient();
  const isServerSource = Boolean(fs && fs.loadingState && fs.loadingState.source === "SERVER");
  if (flagsmithStatus !== "ready" || !flagsmithIdentified || !isServerSource || !fs || fs.identity !== visitorId) return;
  if (typeof fs.getExperimentFlag !== "function") return;
  const flag = fs.flags && fs.flags[FOLLOWUP_FLAG_KEY];
  const flagVal = flag ? (flag.value != null && flag.value !== "" ? flag.value : flag.variant) : "";
  const dedupKey = `${visitorId}:${flagVal || "none"}`;
  if (exposureRecordedKey === dedupKey) return;
  const expFlag = fs.getExperimentFlag(FOLLOWUP_FLAG_KEY);
  if (expFlag && expFlag.experiment && expFlag.experiment.inExperiment) {
    exposureRecordedKey = dedupKey;
    if (typeof fs.flushEvents === "function") {
      fs.flushEvents().catch(() => {});
    }
  }
}

function trackFollowupConversion() {
  if (isDemoModeActive() || isDevOverrideActive()) return;
  const fs = getFlagsmithClient();
  if (flagsmithStatus !== "ready" || !flagsmithIdentified || !fs || fs.identity !== visitorId) return;
  if (typeof fs.trackEvent === "function") {
    fs.trackEvent(FOLLOWUP_METRIC_EVENT);
  }
  if (typeof fs.flushEvents === "function") {
    fs.flushEvents().catch(() => {});
  }
}

function flushFlagsmithEvents() {
  if (isDemoModeActive()) return Promise.resolve();
  const fs = getFlagsmithClient();
  if (fs && fs.eventsEnabled && typeof fs.flushEvents === "function") {
    return fs.flushEvents().catch(() => {});
  }
  return Promise.resolve();
}

async function initFlagsmith() {
  visitorId = getOrCreateVisitorId();
  const envId = getFlagsmithEnvId();
  const fs = getFlagsmithClient();
  if (!envId || !fs || typeof fs.init !== "function") {
    flagsmithStatus = "unconfigured";
    return;
  }
  flagsmithStatus = "initializing";
  flagsmithIdentified = false;
  try {
    await fs.init({
      environmentID: envId,
      enableEvents: true,
      cacheFlags: true,
      onChange: () => {
        if (flagsmithIdentified && fs.identity === visitorId) {
          flagsmithStatus = "ready";
          render();
        }
      },
      onError: () => {
        flagsmithStatus = "error";
      },
    });
    if (typeof fs.identify === "function") {
      await fs.identify(visitorId);
    }
    flagsmithIdentified = fs.identity === visitorId;
    flagsmithStatus = "ready";
    render();
  } catch (err) {
    flagsmithStatus = "error";
    render();
  }
}

function normalizeNextStepType(raw, statusKey) {
  const low = String(raw || "").trim().toLowerCase();
  if (!low) return "";
  if (["oa", "assessment", "oa / assessment", "online assessment", "coding challenge"].includes(low)) return "OA / Assessment";
  if (["interview", "phone screen", "technical interview", "final round"].includes(low)) return "Interview";
  return String(raw).trim();
}
function effectiveNextStepType(c) {
  return c.nextStepType || (c.statusKey === "oa" ? "OA / Assessment" : "Interview");
}

/* ---- persistence + migration ---- */
function backfillRecord(c) {
  const safe = c && typeof c === "object" ? c : {};
  const city = typeof safe.city === "string" ? safe.city : "";
  const statusKey = safe.statusKey && statusByKey[safe.statusKey] ? safe.statusKey : normalizeStatus(safe.status);
  return {
    ...safe,
    id: Number(safe.id) || 0,
    company: typeof safe.company === "string" ? safe.company : "",
    role: typeof safe.role === "string" ? safe.role : "",
    term: typeof safe.term === "string" ? safe.term : "",
    workMode: normalizeWorkMode(safe.workMode),
    deadline: typeof safe.deadline === "string" ? safe.deadline : "",
    compensation: typeof safe.compensation === "string" ? safe.compensation : "",
    jobUrl: typeof safe.jobUrl === "string" ? safe.jobUrl : "",
    nextStepDate: typeof safe.nextStepDate === "string" ? safe.nextStepDate : "",
    nextStepType: normalizeNextStepType(safe.nextStepType, statusKey),
    contactName: typeof safe.contactName === "string" ? safe.contactName : "",
    lastFollowupAt: typeof safe.lastFollowupAt === "string" ? safe.lastFollowupAt : "",
    checklist: normalizeChecklist(safe.checklist),
    city,
    region: resolveCountry(safe.region, city),
    mobile: typeof safe.mobile === "string" ? safe.mobile : "",
    website: typeof safe.website === "string" ? safe.website : "",
    linkedin: typeof safe.linkedin === "string" ? safe.linkedin : "",
    email: typeof safe.email === "string" ? safe.email : "",
    emailSource: typeof safe.emailSource === "string" ? safe.emailSource : "",
    sentDate: typeof safe.sentDate === "string" ? safe.sentDate : "",
    notes: typeof safe.notes === "string" ? safe.notes : "",
    status: typeof safe.status === "string" ? safe.status : "",
    statusKey,
    history: Array.isArray(safe.history) ? safe.history : [],
    match: typeof safe.match === "boolean" ? safe.match
      : (typeof safe.flutter === "boolean" ? safe.flutter : deriveMatch(safe.flutter)),
    tech: typeof safe.tech === "string" ? safe.tech : "",
    star: typeof safe.star === "boolean" ? safe.star : false,
    isDemo: Boolean(safe.isDemo),
  };
}

function localDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildDemoApplications() {
  const now = Date.now();
  return [
    {
      id: 1,
      company: "Northstar Labs (Demo)",
      role: "Software Engineering Intern",
      term: "Summer 2027",
      workMode: "Hybrid",
      deadline: "",
      compensation: "$38/hr",
      jobUrl: "https://northstarlabs.example/careers/swe-intern",
      nextStepDate: "",
      nextStepType: "",
      contactName: "Elena Vance",
      lastFollowupAt: "",
      checklist: { resume: true, coverLetter: true, portfolio: true, referral: false },
      city: "Toronto",
      region: "Canada",
      mobile: "",
      website: "https://northstarlabs.example",
      linkedin: "",
      email: "elena.vance@northstarlabs.example",
      emailSource: "",
      sentDate: localDateOffset(-9),
      notes: "Sample demo application — met engineering team at campus career fair.",
      status: "Applied",
      statusKey: "sent",
      history: [{ from: "not_sent", to: "sent", date: new Date(now - 9 * 86400000).toISOString() }],
      match: true,
      tech: "TypeScript, Node.js, PostgreSQL",
      star: true,
      isDemo: true,
    },
    {
      id: 2,
      company: "PixelForge (Demo)",
      role: "Frontend Developer Intern",
      term: "Summer 2027",
      workMode: "Remote",
      deadline: "",
      compensation: "$36/hr",
      jobUrl: "https://pixelforge.example/jobs/frontend-intern",
      nextStepDate: localDateOffset(2),
      nextStepType: "Interview",
      contactName: "",
      lastFollowupAt: "",
      checklist: { resume: true, coverLetter: true, portfolio: true, referral: true },
      city: "Remote",
      region: "Remote",
      mobile: "",
      website: "https://pixelforge.example",
      linkedin: "",
      email: "",
      emailSource: "",
      sentDate: localDateOffset(-14),
      notes: "Sample demo application — portfolio walkthrough and UI architecture round.",
      status: "Interview",
      statusKey: "interview",
      history: [{ from: "sent", to: "interview", date: new Date(now - 3 * 86400000).toISOString() }],
      match: true,
      tech: "React, TypeScript, CSS",
      star: true,
      isDemo: true,
    },
    {
      id: 3,
      company: "Orbit Systems (Demo)",
      role: "Backend Intern",
      term: "Summer 2027",
      workMode: "Hybrid",
      deadline: "",
      compensation: "£2,800/mo",
      jobUrl: "https://orbitsystems.example/careers/backend-intern",
      nextStepDate: localDateOffset(1),
      nextStepType: "OA / Assessment",
      contactName: "",
      lastFollowupAt: "",
      checklist: { resume: true, coverLetter: false, portfolio: true, referral: false },
      city: "London",
      region: "United Kingdom",
      mobile: "",
      website: "https://orbitsystems.example",
      linkedin: "",
      email: "",
      emailSource: "",
      sentDate: localDateOffset(-6),
      notes: "Sample demo application — 60-minute distributed systems coding assessment.",
      status: "OA / Assessment",
      statusKey: "oa",
      history: [{ from: "sent", to: "oa", date: new Date(now - 2 * 86400000).toISOString() }],
      match: false,
      tech: "Go, Python, Docker",
      star: false,
      isDemo: true,
    },
    {
      id: 4,
      company: "Vertex Technologies (Demo)",
      role: "Full Stack Intern",
      term: "Summer 2027",
      workMode: "On-site",
      deadline: localDateOffset(2),
      compensation: "$40/hr",
      jobUrl: "https://vertextech.example/internships/fullstack",
      nextStepDate: "",
      nextStepType: "",
      contactName: "",
      lastFollowupAt: "",
      checklist: { resume: true, coverLetter: false, portfolio: true, referral: false },
      city: "Austin",
      region: "United States",
      mobile: "",
      website: "https://vertextech.example",
      linkedin: "",
      email: "",
      emailSource: "",
      sentDate: "",
      notes: "Sample demo application — finalize cover letter before submitting portal form.",
      status: "Not sent",
      statusKey: "not_sent",
      history: [],
      match: true,
      tech: "Next.js, GraphQL, Python",
      star: false,
      isDemo: true,
    },
    {
      id: 5,
      company: "Nova Systems (Demo)",
      role: "Product Engineering Intern",
      term: "Summer 2027",
      workMode: "Remote",
      deadline: "",
      compensation: "$44/hr",
      jobUrl: "",
      nextStepDate: "",
      nextStepType: "",
      contactName: "",
      lastFollowupAt: "",
      checklist: { resume: true, coverLetter: true, portfolio: true, referral: true },
      city: "Remote",
      region: "Remote",
      mobile: "",
      website: "https://novasystems.example",
      linkedin: "",
      email: "",
      emailSource: "",
      sentDate: localDateOffset(-22),
      notes: "Sample demo application — written offer received; reviewing start dates.",
      status: "Offer",
      statusKey: "offer",
      history: [{ from: "interview", to: "offer", date: new Date(now - 2 * 86400000).toISOString() }],
      match: true,
      tech: "TypeScript, React, Postgres",
      star: false,
      isDemo: true,
    },
  ];
}

function load() {
  const saved = localStorage.getItem(LS_KEY);
  const demoInit = localStorage.getItem(DEMO_INIT_KEY);
  const savedDemoMode = localStorage.getItem(DEMO_MODE_KEY);
  let data = null;
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) data = parsed;
    } catch (e) { data = null; }
  }
  if (saved === null && demoInit !== "1") {
    companies = buildDemoApplications();
    setDemoMode(true);
    save();
    return;
  }
  if (!data) {
    companies = [];
    demoMode = false;
    if (savedDemoMode === "true") setDemoMode(false);
    return;
  }
  // backfill new fields so older saved data keeps working
  let maxId = data.reduce((m, c) => Math.max(m, Number(c && c.id) || 0), 0);
  companies = data.map(c => {
    const rec = backfillRecord(c);
    if (!rec.id) rec.id = ++maxId;
    return rec;
  });
  demoMode = savedDemoMode === "true" && companies.some(c => Boolean(c.isDemo));
  save();
}
function save() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(companies));
    return true;
  } catch (e) {
    return false;
  }
}

/* ---- theme ---- */
const SVG_PATHS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><line x1="12" y1="3" x2="12" y2="12"/>',
  chevronDown: '<polyline points="6 9 12 15 18 9"/>',
};
function svgIcon(name, size = 14, filled = false) {
  const path = SVG_PATHS[name] || "";
  const fill = filled ? "currentColor" : "none";
  return `<svg class="icon-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

function initTheme() {
  const mode = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(mode);
}
function applyTheme(mode) {
  document.documentElement.setAttribute("data-theme", mode);
  localStorage.setItem(THEME_KEY, mode);
  const btn = document.getElementById("themeBtn");
  if (btn) {
    btn.innerHTML = mode === "dark" ? svgIcon("sun", 16) : svgIcon("moon", 16);
    btn.setAttribute("aria-label", mode === "dark" ? "Switch to light mode" : "Switch to dark mode");
  }
}
function toggleTheme() {
  const now = document.documentElement.getAttribute("data-theme");
  applyTheme(now === "dark" ? "light" : "dark");
}

/* ---- helpers ---- */
function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function nextId() { return companies.reduce((m, c) => Math.max(m, c.id), 0) + 1; }
function parseLocalDate(dateStr) {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), day = Number(m[3]);
    const d = new Date(y, mo - 1, day);
    return d.getFullYear() === y && d.getMonth() === mo - 1 && d.getDate() === day ? d : null;
  }
  const d = new Date(s);
  return isNaN(d) ? null : d;
}
function daysSince(dateStr) {
  const d = parseLocalDate(dateStr);
  if (!d) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.floor((today - target) / 86400000);
}
function daysUntil(dateStr) {
  const d = daysSince(dateStr);
  return d === null ? null : -d;
}
function fmtShortDate(dateStr) {
  const d = parseLocalDate(dateStr);
  if (!d) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
function fmtLongDate(dateStr) {
  const d = parseLocalDate(dateStr);
  if (!d) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => { el.remove(); }, 3200);
}
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
function appDedupKey(company, role) {
  return String(company || "").trim().toLowerCase() + "::" + String(role || "").trim().toLowerCase();
}

/* ---- mutations ---- */
function setStatus(id, key) {
  if (!statusByKey[key]) return;
  const c = companies.find(x => x.id === id);
  if (!c || c.statusKey === key) return;
  c.history.unshift({ from: c.statusKey, to: key, date: new Date().toISOString() });
  c.statusKey = key;
  if (key === "sent" && !c.sentDate) c.sentDate = todayStr();
  save(); render();
}
function toggleMatch(id) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  c.match = !c.match;
  save(); render();
}
function toggleStar(id) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  c.star = !c.star;
  save(); render();
}
function toggleChecklist(id, key) {
  const c = companies.find(x => x.id === id);
  if (!c || !CHECKLIST_ITEMS.some(([k]) => k === key)) return;
  c.checklist = normalizeChecklist(c.checklist);
  c.checklist[key] = !c.checklist[key];
  save(); render();
}
const EDITABLE = ["company", "role", "city", "tech", "notes", "email", "website"];
function editField(id, field, value) {
  if (!EDITABLE.includes(field)) return;
  const c = companies.find(x => x.id === id);
  if (!c) return;
  const v = String(value || "").trim();
  if (field === "company" && !v) { render(); return; }
  if (c[field] === v) return;
  c[field] = v;
  if (field === "city") c.region = resolveCountry(c.region, c.city);
  save(); render();
}
function removeCompany(id) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  const label = c.role ? `${c.company} — ${c.role}` : c.company;
  if (!confirm(`Delete "${label}" permanently?`)) return;
  companies = companies.filter(x => x.id !== id);
  if (demoMode && !companies.some(x => Boolean(x.isDemo))) {
    setDemoMode(false);
  }
  save(); render();
}
function clearDemoData() {
  const demoCount = companies.filter(c => Boolean(c.isDemo)).length;
  const realCount = companies.length - demoCount;
  const msg = realCount
    ? `Remove ${demoCount} sample ${demoCount === 1 ? "application" : "applications"}? Your ${realCount} genuine ${realCount === 1 ? "application" : "applications"} will be preserved.`
    : "Clear all sample demo applications and start with an empty workspace?";
  if (!confirm(msg)) return;
  companies = companies.filter(c => !c.isDemo);
  setDemoMode(false);
  Object.keys(followupDraftState).forEach(k => delete followupDraftState[k]);
  radarStepEditorOpen.clear();
  save(); render();
  showToast(
    realCount ? "Demo data cleared — your applications were preserved" : "Demo data cleared — workspace ready for your applications",
    "success"
  );
}
function addCompany(data) {
  const statusKey = data.statusKey && statusByKey[data.statusKey] ? data.statusKey : "not_sent";
  const sentDate = data.sentDate || (statusKey === "sent" ? todayStr() : "");
  companies.unshift({
    id: nextId(),
    company: data.company,
    role: data.role || "",
    term: data.term || "",
    workMode: normalizeWorkMode(data.workMode),
    deadline: data.deadline || "",
    compensation: data.compensation || "",
    jobUrl: data.jobUrl || "",
    nextStepDate: data.nextStepDate || "",
    nextStepType: normalizeNextStepType(data.nextStepType, statusKey),
    contactName: data.contactName || "",
    lastFollowupAt: data.lastFollowupAt || "",
    checklist: normalizeChecklist(data.checklist),
    city: data.city || "",
    region: resolveCountry(data.region, data.city),
    mobile: "",
    match: Boolean(data.match),
    tech: data.tech || "",
    star: false,
    website: data.website || "",
    linkedin: data.linkedin || "",
    email: data.email || "",
    emailSource: "",
    sentDate,
    notes: data.notes || "",
    status: "",
    statusKey,
    history: [],
    isDemo: false,
  });
  save(); render();
}
function updateCompany(id, data) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  const nextStatus = data.statusKey && statusByKey[data.statusKey] ? data.statusKey : c.statusKey;
  if (nextStatus !== c.statusKey) {
    c.history.unshift({ from: c.statusKey, to: nextStatus, date: new Date().toISOString() });
    c.statusKey = nextStatus;
  }
  c.company = data.company;
  c.role = data.role || "";
  c.term = data.term || "";
  c.workMode = normalizeWorkMode(data.workMode);
  c.city = data.city || "";
  c.region = resolveCountry(data.region, data.city);
  c.deadline = data.deadline || "";
  c.sentDate = data.sentDate || (c.statusKey === "sent" && !c.sentDate ? todayStr() : "");
  c.nextStepDate = data.nextStepDate || "";
  c.nextStepType = normalizeNextStepType(data.nextStepType, c.statusKey);
  c.contactName = data.contactName || "";
  c.compensation = data.compensation || "";
  c.match = Boolean(data.match);
  c.tech = data.tech || "";
  c.jobUrl = data.jobUrl || "";
  c.website = data.website || "";
  c.linkedin = data.linkedin || "";
  c.email = data.email || "";
  c.checklist = normalizeChecklist(data.checklist);
  c.notes = data.notes || "";
  save(); render();
}
function updateNextStep(id, dateVal, typeVal) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  c.nextStepDate = String(dateVal || "").trim();
  c.nextStepType = normalizeNextStepType(typeVal, c.statusKey);
  radarStepEditorOpen.delete(id);
  save(); render();
  showToast(`Updated ${effectiveNextStepType(c)} for ${c.company}`, "info");
}
function toggleRadarStepEditor(id) {
  if (radarStepEditorOpen.has(id)) radarStepEditorOpen.delete(id);
  else radarStepEditorOpen.add(id);
  render();
}
function markFollowedUp(id) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  const nowIso = new Date().toISOString();
  const prevFollowupAt = c.lastFollowupAt;
  c.lastFollowupAt = nowIso;
  c.history.unshift({
    type: "followup",
    from: c.statusKey,
    to: c.statusKey,
    date: nowIso,
    note: "Follow-up completed",
  });
  if (!save()) {
    c.lastFollowupAt = prevFollowupAt;
    c.history.shift();
    showToast("Could not save follow-up state — storage error", "info");
    return;
  }
  delete followupDraftState[id];
  if (!c.isDemo) {
    trackFollowupConversion();
  }
  render();
  showToast(`Marked ${c.company} as followed up`, "success");
}

/* ---- filtering ---- */
function matches(c) {
  if (filterRegion !== "all" && c.region !== filterRegion) return false;
  if (filterStatus !== "all" && c.statusKey !== filterStatus) return false;
  if (filterMatch && !c.match) return false;
  if (filterStar && !c.star) return false;
  if (searchTerm) {
    const hay = [
      c.company, c.role, c.term, c.workMode,
      c.city, c.region, c.tech, c.compensation, c.notes,
    ].join(" ").toLowerCase();
    if (!hay.includes(searchTerm.toLowerCase())) return false;
  }
  return true;
}

const statusOrder = Object.fromEntries(STATUSES.map((s, i) => [s.key, i]));
function lastActivity(c) {
  if (c.history && c.history.length) return new Date(c.history[0].date).getTime();
  if (c.sentDate) {
    const d = parseLocalDate(c.sentDate);
    return d ? d.getTime() : 0;
  }
  return 0;
}
function deadlineTime(c) {
  const d = parseLocalDate(c.deadline);
  return d ? d.getTime() : Number.POSITIVE_INFINITY;
}
function sortList(list) {
  const arr = [...list];
  // starred always float to the top, then the chosen sort within each group
  const cmp = {
    deadline: (a, b) => deadlineTime(a) - deadlineTime(b) || a.company.localeCompare(b.company),
    name:     (a, b) => a.company.localeCompare(b.company),
    status:   (a, b) => statusOrder[a.statusKey] - statusOrder[b.statusKey],
    recent:   (a, b) => lastActivity(b) - lastActivity(a),
    oldest:   (a, b) => lastActivity(a) - lastActivity(b),
    default:  () => 0,
  }[sortBy] || (() => 0);
  arr.sort((a, b) => (b.star - a.star) || cmp(a, b));
  return arr;
}
// applications that need a follow-up: applied 7+ days ago, no reply yet, and not followed up in the last 7 days
const FOLLOWUP_DAYS = 7;
const CLOSED_STATUSES = new Set(["offer", "rejected", "no_response"]);
function isFollowupEligible(c) {
  if (c.statusKey !== "sent") return false;
  const sinceSent = daysSince(c.sentDate);
  if (sinceSent === null || sinceSent < FOLLOWUP_DAYS) return false;
  if (c.lastFollowupAt) {
    const sinceLast = daysSince(c.lastFollowupAt);
    if (sinceLast !== null && sinceLast < FOLLOWUP_DAYS) return false;
  }
  return true;
}
function needsFollowup(c) {
  return isFollowupEligible(c);
}

/* ---- render pieces ---- */
function statusPill(key) {
  const s = statusByKey[key] || statusByKey.not_sent;
  return `<span class="pill" style="--c:${s.color}">${esc(s.label)}</span>`;
}
function statusSelect(c) {
  const opts = STATUSES.map(s =>
    `<option value="${s.key}" ${s.key === c.statusKey ? "selected" : ""}>${esc(s.label)}</option>`
  ).join("");
  const color = (statusByKey[c.statusKey] || statusByKey.not_sent).color;
  return `<select class="status-select" style="--c:${color}"
            onchange="setStatus(${c.id}, this.value)">${opts}</select>`;
}
function fmtDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return esc(iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) +
         " · " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}
function historyHtml(c) {
  if (!c.history.length) return `<div class="hist empty">No activity yet.</div>`;
  return `<div class="hist">` + c.history.map(h => {
    if (h.type === "followup") {
      return `<div class="hist-row"><span class="hist-date">${fmtDate(h.date)}</span>
         <span class="pill" style="--c:var(--success)">Follow-up sent</span>
         <span class="hist-note">${esc(h.note || "Marked as followed up")}</span></div>`;
    }
    return `<div class="hist-row"><span class="hist-date">${fmtDate(h.date)}</span>
       ${statusPill(h.from)} <span class="arrow">→</span> ${statusPill(h.to)}</div>`;
  }).join("") + `</div>`;
}

const UNSAFE_SCHEME_RE = /^\s*(javascript|data|vbscript|file):/i;
function isRealUrl(v) {
  const s = String(v || "").trim();
  if (!s || UNSAFE_SCHEME_RE.test(s) || /↗|\s/.test(s)) return false;
  if (/^https?:\/\/[a-z0-9.-]+(:\d+)?([/?#].*)?$/i.test(s)) return true;
  return !/^[a-z][a-z0-9+.-]*:/i.test(s) && /^[a-z0-9.-]+\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(s);
}
function normUrl(url) {
  const s = String(url || "").trim();
  if (!isRealUrl(s)) return "";
  return /^https?:\/\//i.test(s) ? s : "https://" + s;
}
function linkedinUrl(c) {
  if (isRealUrl(c.linkedin)) return normUrl(c.linkedin);
  return "https://www.linkedin.com/search/results/companies/?keywords=" + encodeURIComponent(c.company);
}
function linksCell(c) {
  const out = [];
  if (isRealUrl(c.jobUrl)) {
    const safeJob = normUrl(c.jobUrl);
    out.push(`<a class="lnk" href="${esc(safeJob)}" target="_blank" rel="noopener noreferrer" title="${esc(c.jobUrl)}">${svgIcon("file", 13)} Job Post</a>`);
  }
  if (isRealUrl(c.website)) {
    const safeSite = normUrl(c.website);
    out.push(`<a class="lnk" href="${esc(safeSite)}" target="_blank" rel="noopener noreferrer" title="${esc(c.website)}">${svgIcon("globe", 13)} Website</a>`);
  }
  const email = String(c.email || "").trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    out.push(`<a class="lnk" href="mailto:${esc(email)}" title="${esc(email)}">${svgIcon("mail", 13)} Email</a>`);
  }
  const li = linkedinUrl(c);
  if (li) {
    out.push(`<a class="lnk" href="${esc(li)}" target="_blank" rel="noopener noreferrer">${svgIcon("link", 13)} LinkedIn</a>`);
  }
  return out.join("");
}
function metaPillsHtml(c) {
  const pills = [];
  if (c.workMode) pills.push(`<span class="meta-pill mode">${esc(c.workMode)}</span>`);
  if (c.term) pills.push(`<span class="meta-pill">${esc(c.term)}</span>`);
  if (c.compensation) pills.push(`<span class="meta-pill comp">${esc(c.compensation)}</span>`);
  if (c.deadline && !["offer", "rejected", "no_response"].includes(c.statusKey)) {
    const du = daysUntil(c.deadline);
    if (du !== null) {
      let cls = "";
      let txt = `Due ${fmtShortDate(c.deadline)}`;
      if (du < 0) { cls = "deadline-urgent"; txt = `Deadline passed (${fmtShortDate(c.deadline)})`; }
      else if (du === 0) { cls = "deadline-urgent"; txt = "Due today"; }
      else if (du <= 3) { cls = "deadline-urgent"; txt = `Due in ${du}d (${fmtShortDate(c.deadline)})`; }
      else if (du <= 7) { cls = "deadline-soon"; txt = `Due in ${du}d (${fmtShortDate(c.deadline)})`; }
      pills.push(`<span class="meta-pill ${cls}">${svgIcon("clock", 12)} ${esc(txt)}</span>`);
    }
  } else if (c.deadline) {
    pills.push(`<span class="meta-pill">${svgIcon("clock", 12)} Due ${esc(fmtShortDate(c.deadline))}</span>`);
  }
  if (c.nextStepDate) {
    const du = daysUntil(c.nextStepDate);
    const stepLabel = effectiveNextStepType(c);
    const label = du === 0 ? `${stepLabel} today` : (du > 0 ? `${stepLabel} in ${du}d (${fmtShortDate(c.nextStepDate)})` : `${stepLabel} ${fmtShortDate(c.nextStepDate)}`);
    pills.push(`<span class="meta-pill next-step">${svgIcon("calendar", 12)} ${esc(label)}</span>`);
  }
  return pills.length ? `<div class="meta-pills">${pills.join("")}</div>` : "";
}
function checklistBarHtml(c) {
  const chk = normalizeChecklist(c.checklist);
  return `<div class="checklist-bar">` + CHECKLIST_ITEMS.map(([key, label]) => {
    const on = chk[key];
    return `<button type="button" class="chk-pill ${on ? "done" : ""}" onclick="toggleChecklist(${c.id}, '${key}')" title="Toggle ${esc(label)}">${svgIcon(on ? "check" : "circle", 12)} ${esc(label)}</button>`;
  }).join("") + `</div>`;
}

// contenteditable field; saves on blur, Enter commits (blurs)
function editable(id, field, value, placeholder, cls) {
  const rtl = field === "notes" || field === "city";
  const multiline = field === "notes";
  return `<span class="editable ${cls || ""}" contenteditable="true" spellcheck="false"
    data-ph="${esc(placeholder)}" ${multiline ? 'data-multiline="1"' : ""} ${rtl ? 'dir="auto"' : ""}
    onkeydown="if(event.key==='Enter'&&this.dataset.multiline!=='1'){event.preventDefault();this.blur();}"
    onblur="editField(${id},'${field}',this.innerText)">${esc(value)}</span>`;
}

/* ---- Action Radar & Follow-up Message Assistant ---- */
const PRIORITY_RANK = { critical: 0, high: 1, normal: 2 };
const PRIORITY_LABEL = { critical: "Critical", high: "High", normal: "Normal" };

function buildActionRadarItems(list) {
  const actions = [];
  list.forEach(c => {
    if (CLOSED_STATUSES.has(c.statusKey)) return;
    const candidates = [];

    // C. Upcoming interviews and OA / assessments
    if (c.nextStepDate) {
      const du = daysUntil(c.nextStepDate);
      if (du !== null && du >= 0) {
        const stepType = effectiveNextStepType(c);
        const priority = du <= 1 ? "critical" : (du <= 3 ? "high" : "normal");
        const whenTxt = du === 0 ? "today" : (du === 1 ? "tomorrow" : `in ${du} days`);
        candidates.push({
          app: c,
          kind: "next_step",
          categoryLabel: stepType,
          priority,
          urgencyOrder: du,
          daysValue: du,
          reason: `${stepType} scheduled ${whenTxt} (${fmtShortDate(c.nextStepDate)}).`,
          suggestedAction: stepType === "OA / Assessment"
            ? "Verify test platform details, schedule uninterrupted time, and review core topics."
            : "Review role notes, prepare questions for the interviewer, and confirm the meeting link.",
        });
      }
    }

    // B. Deadline alerts (active unsubmitted applications: overdue, today, or within 3 days)
    if (c.statusKey === "not_sent" && c.deadline) {
      const du = daysUntil(c.deadline);
      if (du !== null && du <= 3) {
        const priority = du <= 0 ? "critical" : "high";
        let reason;
        if (du < 0) {
          const overdueDays = Math.abs(du);
          reason = `Application deadline overdue by ${overdueDays} ${overdueDays === 1 ? "day" : "days"} (${fmtShortDate(c.deadline)}).`;
        } else if (du === 0) {
          reason = `Application deadline is today (${fmtShortDate(c.deadline)}) — 0 days remaining.`;
        } else {
          reason = `${du} ${du === 1 ? "day" : "days"} remaining until application deadline (${fmtShortDate(c.deadline)}).`;
        }
        candidates.push({
          app: c,
          kind: "deadline",
          categoryLabel: "Deadline",
          priority,
          urgencyOrder: du,
          daysValue: du,
          reason,
          suggestedAction: du < 0
            ? "Check whether the portal is still accepting submissions and apply now or mark closed."
            : "Complete remaining readiness items and submit your application before the deadline.",
        });
      }
    }

    // A. Follow-up required (submitted >= 7 days ago, still awaiting response, not recently followed up)
    if (isFollowupEligible(c)) {
      const sinceSent = daysSince(c.sentDate);
      const priority = sinceSent >= 14 ? "critical" : "high";
      const sentFormatted = fmtShortDate(c.sentDate);
      const priorText = c.lastFollowupAt ? ` (last followed up ${daysSince(c.lastFollowupAt)}d ago)` : "";
      candidates.push({
        app: c,
        kind: "followup",
        categoryLabel: "Follow-up",
        priority,
        urgencyOrder: 100 - Math.min(sinceSent, 99),
        sinceSent,
        reason: `Submitted ${sinceSent} days ago (${sentFormatted}) with no response yet${priorText}.`,
        suggestedAction: "Send a polite follow-up checking on your application status and mark it completed.",
      });
    }

    if (!candidates.length) return;
    // Pick the single highest-priority / most urgent action per application so we never emit duplicate cards
    candidates.sort((a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      a.urgencyOrder - b.urgencyOrder
    );
    actions.push(candidates[0]);
  });

  actions.sort((a, b) =>
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
    a.urgencyOrder - b.urgencyOrder ||
    (b.app.star - a.app.star) ||
    a.app.company.localeCompare(b.app.company)
  );
  return actions;
}

function buildFollowupDraft(c) {
  const company = (c.company || "").trim();
  const role = (c.role || "").trim();
  const rolePhrase = role ? `the ${role} position` : "the internship position";
  const appliedDate = fmtLongDate(c.sentDate) || c.sentDate;
  const contact = (c.contactName || "").trim();
  const greeting = contact ? `Hi ${contact},` : `Hello ${company} Hiring Team,`;

  const noteLines = String(c.notes || "")
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean);
  const noteSnippet = noteLines.length ? noteLines[0].slice(0, 140) : "";
  const noteParagraph = noteSnippet
    ? `As noted in my application (${noteSnippet}), I am especially enthusiastic about the opportunity to contribute to ${company}.\n\n`
    : "";

  const subject = `Follow-up: ${role ? role + " Application" : "Internship Application"} — ${company}`;
  const body =
    `${greeting}\n\n` +
    `I hope you are doing well. I am writing to follow up on my application for ${rolePhrase} at ${company}, submitted on ${appliedDate}.\n\n` +
    noteParagraph +
    `I remain very interested in joining the team and would be glad to share any additional details or materials that might assist with your review.\n\n` +
    `Thank you for your time and consideration.\n\n` +
    `Best regards,\n[Your Name]`;

  return { subject, body };
}

function getFollowupDraft(c) {
  if (!followupDraftState[c.id]) {
    const initial = buildFollowupDraft(c);
    followupDraftState[c.id] = { subject: initial.subject, body: initial.body, editing: false };
  }
  return followupDraftState[c.id];
}

function updateFollowupDraftField(id, field, value) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  const draft = getFollowupDraft(c);
  if (field === "subject" || field === "body") draft[field] = value;
}

function toggleFollowupEdit(id) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  const draft = getFollowupDraft(c);
  draft.editing = !draft.editing;
  render();
  if (draft.editing) {
    const bodyEl = document.getElementById(`fu-body-${id}`);
    if (bodyEl) {
      bodyEl.focus();
      bodyEl.setSelectionRange(bodyEl.value.length, bodyEl.value.length);
    }
  }
}

function copyFollowupDraft(id) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  const draft = getFollowupDraft(c);
  const fullText = `Subject: ${draft.subject}\n\n${draft.body}`;
  const fallbackCopy = () => {
    const ta = document.createElement("textarea");
    ta.value = fullText;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(fullText).then(
      () => showToast(`Copied follow-up email for ${c.company}`, "info"),
      () => {
        if (fallbackCopy()) showToast(`Copied follow-up email for ${c.company}`, "info");
        else showToast("Could not access clipboard — select and copy manually", "info");
      }
    );
  } else {
    if (fallbackCopy()) showToast(`Copied follow-up email for ${c.company}`, "info");
    else showToast("Could not access clipboard — select and copy manually", "info");
  }
}

// Experiment-ready Variant A: Basic follow-up reminder
function renderFollowupVariantA(item) {
  const c = item.app;
  const emailLink = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c.email || "").trim())
    ? `<a class="btn-soft btn-xs" href="mailto:${esc(c.email.trim())}">${svgIcon("mail", 13)} Email contact</a>`
    : "";
  return `
    <div class="followup-box" data-followup-variant="basic">
      <div class="followup-basic-note">
        Reminder: You applied on <b>${esc(fmtShortDate(c.sentDate))}</b> (${item.sinceSent} days ago). Send a brief check-in email to stay top of mind.
      </div>
      <div class="followup-btns">
        ${emailLink}
        <button type="button" class="btn-success" onclick="markFollowedUp(${c.id})">${svgIcon("check", 13)} Mark as followed up</button>
      </div>
    </div>`;
}

// Experiment-ready Variant B: Personalised follow-up message assistant
function renderFollowupVariantB(item) {
  const c = item.app;
  const draft = getFollowupDraft(c);
  const ro = draft.editing ? "" : "readonly";
  const editLabel = draft.editing ? `${svgIcon("check", 13)} Done editing` : `${svgIcon("edit", 13)} Edit message`;
  const emailLink = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c.email || "").trim())
    ? `<a class="btn-soft btn-xs" href="mailto:${esc(c.email.trim())}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}">${svgIcon("mail", 13)} Open in email</a>`
    : "";
  return `
    <div class="followup-box" data-followup-variant="personalised">
      <div class="followup-draft-head">
        <span class="followup-draft-label">Personalised follow-up draft</span>
        ${c.contactName ? `<span class="hist-note">Contact: <b>${esc(c.contactName)}</b></span>` : ""}
      </div>
      <input type="text" class="followup-subject" id="fu-subject-${c.id}" ${ro}
        value="${esc(draft.subject)}"
        oninput="updateFollowupDraftField(${c.id}, 'subject', this.value)"
        aria-label="Follow-up email subject">
      <textarea class="followup-body" id="fu-body-${c.id}" ${ro}
        oninput="updateFollowupDraftField(${c.id}, 'body', this.value)"
        aria-label="Follow-up email body">${esc(draft.body)}</textarea>
      <div class="followup-btns">
        <button type="button" class="btn-soft btn-xs" onclick="toggleFollowupEdit(${c.id})">${editLabel}</button>
        <button type="button" class="btn-soft btn-xs" onclick="copyFollowupDraft(${c.id})">${svgIcon("copy", 13)} Copy message</button>
        ${emailLink}
        <button type="button" class="btn-success" onclick="markFollowedUp(${c.id})">${svgIcon("check", 13)} Mark as followed up</button>
      </div>
    </div>`;
}

// Experiment dispatcher — evaluates Flagsmith assignment or explicit variant
function renderFollowupExperience(item, variant = resolveFollowupVariant()) {
  return variant === "basic" ? renderFollowupVariantA(item) : renderFollowupVariantB(item);
}

function setFollowupPreviewVariant(variant) {
  if (variant === "basic" || variant === "personalised") {
    followupPreviewVariant = variant;
  } else {
    followupPreviewVariant = "auto";
  }
  try { localStorage.setItem(FOLLOWUP_PREVIEW_KEY, followupPreviewVariant); } catch (e) {}
  render();
}

function saveInlineNextStep(id) {
  const dateEl = document.getElementById(`radar-step-date-${id}`);
  const typeEl = document.getElementById(`radar-step-type-${id}`);
  if (!dateEl || !typeEl) return;
  updateNextStep(id, dateEl.value, typeEl.value);
}

function renderActionRadar() {
  const el = document.getElementById("actionRadar");
  if (!el) return;
  const items = buildActionRadarItems(companies);
  const criticalCount = items.filter(i => i.priority === "critical").length;
  const followupCount = items.filter(i => i.kind === "followup").length;
  const deadlineCount = items.filter(i => i.kind === "deadline").length;
  const stepCount = items.filter(i => i.kind === "next_step").length;

  const activeFollowupVariant = resolveFollowupVariant();
  recordFollowupExposureIfEligible(followupCount > 0);

  const previewToggle = (followupCount && isDevPreviewAllowed()) ? `
    <div class="dev-preview-bar" title="Development-only local preview for follow-up UI variants">
      <span class="dev-preview-label">Dev preview</span>
      <button type="button" class="dev-preview-btn ${followupPreviewVariant === "auto" ? "active" : ""}" onclick="setFollowupPreviewVariant('auto')">Auto</button>
      <button type="button" class="dev-preview-btn ${followupPreviewVariant === "basic" ? "active" : ""}" onclick="setFollowupPreviewVariant('basic')">Version A: Basic</button>
      <button type="button" class="dev-preview-btn ${followupPreviewVariant === "personalised" ? "active" : ""}" onclick="setFollowupPreviewVariant('personalised')">Version B: Personalised</button>
    </div>` : "";

  const headerHtml = `
    <div class="radar-header">
      <div class="radar-title-wrap">
        <h2 class="radar-title">${svgIcon("radar", 18)} Action Radar</h2>
        <span class="radar-count">${items.length} ${items.length === 1 ? "action" : "actions"}</span>
        <div class="radar-summary">
          ${criticalCount ? `<span><b>${criticalCount}</b> Critical</span>` : ""}
          ${deadlineCount ? `<span><b>${deadlineCount}</b> Deadlines</span>` : ""}
          ${stepCount ? `<span><b>${stepCount}</b> Upcoming steps</span>` : ""}
          ${followupCount ? `<span><b>${followupCount}</b> Follow-ups</span>` : ""}
        </div>
      </div>
      ${previewToggle}
    </div>`;

  if (!items.length) {
    el.innerHTML = headerHtml + `<div class="radar-empty">${
      companies.length
        ? "All caught up — no overdue deadlines, upcoming interviews/OAs, or follow-ups due right now."
        : "Add or import internship applications to activate deadlines, interview/OA alerts, and follow-up guidance."
    }</div>`;
    return;
  }

  const cardsHtml = items.map(item => {
    const c = item.app;
    const roleText = c.role ? ` — <span class="radar-role">${esc(c.role)}</span>` : "";
    let extraHtml = "";
    if (item.kind === "followup") {
      extraHtml = renderFollowupExperience(item, activeFollowupVariant);
    } else if (item.kind === "next_step") {
      const editorOpen = radarStepEditorOpen.has(c.id);
      const curType = effectiveNextStepType(c);
      extraHtml = `
        <div class="radar-actions">
          <button type="button" class="btn-soft btn-xs" onclick="toggleRadarStepEditor(${c.id})">${svgIcon("calendar", 13)} ${editorOpen ? "Close schedule" : "Update date / type"}</button>
          <button type="button" class="btn-soft btn-xs" onclick="openEdit(${c.id})">${svgIcon("edit", 13)} Edit application</button>
        </div>
        ${editorOpen ? `
          <div class="radar-inline-editor">
            <label>Date <input type="date" id="radar-step-date-${c.id}" value="${esc(c.nextStepDate)}"></label>
            <label>Type
              <select id="radar-step-type-${c.id}">
                <option value="Interview" ${curType === "Interview" ? "selected" : ""}>Interview</option>
                <option value="OA / Assessment" ${curType === "OA / Assessment" ? "selected" : ""}>OA / Assessment</option>
              </select>
            </label>
            <button type="button" class="btn-primary btn-xs" onclick="saveInlineNextStep(${c.id})">Save</button>
          </div>` : ""}`;
    } else if (item.kind === "deadline") {
      const jobLink = isRealUrl(c.jobUrl)
        ? `<a class="btn-soft btn-xs" href="${esc(normUrl(c.jobUrl))}" target="_blank" rel="noopener noreferrer">${svgIcon("file", 13)} Open posting</a>`
        : "";
      extraHtml = `
        <div class="radar-actions">
          ${jobLink}
          <button type="button" class="btn-primary btn-xs" onclick="setStatus(${c.id}, 'sent')">${svgIcon("check", 13)} Mark applied</button>
          <button type="button" class="btn-soft btn-xs" onclick="openEdit(${c.id})">${svgIcon("edit", 13)} Edit</button>
        </div>`;
    }

    return `
      <article class="radar-card priority-${item.priority}" data-radar-id="${c.id}" data-radar-kind="${item.kind}">
        <div class="radar-card-top">
          <div class="radar-badges">
            <span class="prio-badge ${item.priority}">${PRIORITY_LABEL[item.priority]}</span>
            <span class="cat-badge">${esc(item.categoryLabel)}</span>
          </div>
        </div>
        <div class="radar-target">${esc(c.company)}${roleText}</div>
        <div class="radar-reason">${esc(item.reason)}</div>
        <div class="radar-next">Next: ${esc(item.suggestedAction)}</div>
        ${extraHtml}
      </article>`;
  }).join("");

  el.innerHTML = headerHtml + `<div class="radar-grid">${cardsHtml}</div>`;
}

const PAGE_SIZE = 80;
let visibleCount = PAGE_SIZE;
let lastViewSig = null;
function showMore() { visibleCount += PAGE_SIZE; render(); }

function render() {
  const list = sortList(companies.filter(matches));

  // reset paging to the top whenever the view (filters/search/sort) changes,
  // but NOT on data mutations like starring or changing a status
  const sig = [filterRegion, filterStatus, filterMatch, filterStar, sortBy, searchTerm].join(" ");
  if (sig !== lastViewSig) { visibleCount = PAGE_SIZE; lastViewSig = sig; }

  // counts
  const counts = {};
  STATUSES.forEach(s => counts[s.key] = 0);
  companies.forEach(c => counts[c.statusKey] = (counts[c.statusKey] || 0) + 1);
  const total = companies.length;
  const matchCount = companies.filter(c => c.match).length;
  const starCount = companies.filter(c => c.star).length;
  const followupCount = companies.filter(needsFollowup).length;

  // pipeline segmented bar
  document.getElementById("pipeline").innerHTML = STATUSES
    .filter(s => counts[s.key])
    .map(s => `<span class="seg" style="--c:${s.color};flex:${counts[s.key]}"
                 title="${esc(s.label)}: ${counts[s.key]}"></span>`).join("");

  // overview statistics (restrained 5-card summary)
  document.getElementById("stats").innerHTML =
    `<div class="stat-card"><span class="stat-label">Total applications</span><span class="stat-value">${total}</span></div>` +
    `<div class="stat-card stat-applied"><span class="stat-label">Applied</span><span class="stat-value">${counts.sent || 0}</span></div>` +
    `<div class="stat-card stat-interview"><span class="stat-label">Interviews</span><span class="stat-value">${counts.interview || 0}</span></div>` +
    `<div class="stat-card stat-offer"><span class="stat-label">Offers</span><span class="stat-value">${counts.offer || 0}</span></div>` +
    `<div class="stat-card stat-rejected"><span class="stat-label">Rejected</span><span class="stat-value">${counts.rejected || 0}</span></div>`;

  // status filter chips
  document.getElementById("statusFilters").innerHTML =
    [{ key: "all", label: "All", color: "var(--primary)" }, ...STATUSES].map(s =>
      `<button type="button" class="chip ${filterStatus === s.key ? "active" : ""}"
        style="--c:${s.color}" onclick="filterStatus='${s.key}';render()">${esc(s.label)}${s.key !== "all" && counts[s.key] ? " " + counts[s.key] : ""}</button>`
    ).join("");

  // country/region tabs — built dynamically from whatever countries are in the data
  const regionCounts = {};
  companies.forEach(c => { const r = c.region || "Other"; regionCounts[r] = (regionCounts[r] || 0) + 1; });
  const rank = k => (k === "Remote" ? 0 : k === "Jordan" ? 1 : k === "Gulf" ? 2 : k === "Other" ? 9 : 5);
  const regionKeys = Object.keys(regionCounts).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const rt = document.getElementById("regionTabs");
  if (rt) {
    const items = [{ key: "all", label: "All regions", n: total }, ...regionKeys.map(k => ({ key: k, label: k, n: regionCounts[k] }))];
    const cur = items.find(t => t.key === filterRegion) || items[0];
    const curMenu = document.getElementById("regionDDMenu");
    const wasOpen = Boolean(curMenu && !curMenu.hidden);
    rt.innerHTML =
      `<div class="dropdown" id="regionDD">
        <button type="button" class="dd-btn" id="regionDDBtn">
          <span>${esc(cur.label)} <span class="dd-count">${cur.n}</span></span>
          <span class="dd-caret">${svgIcon("chevronDown", 13)}</span>
        </button>
        <div class="dd-menu" id="regionDDMenu" ${wasOpen ? "" : "hidden"}>` +
          items.map(t =>
            `<button type="button" class="dd-item ${filterRegion === t.key ? "active" : ""}" data-region="${esc(t.key)}">
              <span>${esc(t.label)}</span><span class="dd-count">${t.n}</span>
            </button>`).join("") +
        `</div>
      </div>`;
  }

  // toggle button states + counts
  const fb = document.getElementById("matchToggle");
  if (fb) { fb.classList.toggle("active", filterMatch); fb.innerHTML = `${svgIcon(filterMatch ? "check" : "circle", 13)} <span>${esc(MATCH_LABEL)}${matchCount ? " " + matchCount : ""}</span>`; }
  const sb = document.getElementById("starToggle");
  if (sb) { sb.classList.toggle("active", filterStar); sb.innerHTML = `${svgIcon("star", 13, filterStar)} <span>Starred${starCount ? " " + starCount : ""}</span>`; }
  const sel = document.getElementById("sortSelect");
  if (sel && sel.value !== sortBy) sel.value = sortBy;

  // Demo workspace banner
  const db = document.getElementById("demoBanner");
  if (db) db.hidden = !isDemoModeActive();

  // Action Radar (follow-ups, deadlines, upcoming interviews & OAs)
  renderActionRadar();

  // rows — only render a page at a time so large lists stay fast
  const page = list.slice(0, visibleCount);
  document.getElementById("list").innerHTML = list.length ? page.map(c => {
    const s = statusByKey[c.statusKey] || statusByKey.not_sent;
    const dsince = c.statusKey !== "not_sent" ? daysSince(c.sentDate) : null;
    const ago = dsince !== null ? ` · ${dsince === 0 ? "today" : dsince + "d ago"}` : "";
    const flag = needsFollowup(c) ? `<span class="followup-flag" title="Applied ${FOLLOWUP_DAYS}+ days ago, no reply">${svgIcon("bell", 11)} Follow up</span>` : "";
    return `
    <article class="row ${c.star ? "starred" : ""}" style="--spine:${s.color}">
      <div class="row-main">
        <div class="row-top">
          <button type="button" class="star-btn ${c.star ? "on" : ""}" onclick="toggleStar(${c.id})" title="${c.star ? "Unstar" : "Star (priority target)"}" aria-label="${c.star ? "Unstar application" : "Star application"}">${svgIcon("star", 16, c.star)}</button>
          <h3 class="c-name">${editable(c.id, "company", c.company, "Company")}</h3>
          <button type="button" class="badge flutter ${c.match ? "on" : "off"}"
            onclick="toggleMatch(${c.id})" title="Toggle ${esc(MATCH_LABEL)}">
            ${svgIcon(c.match ? "check" : "circle", 12)} <span>${esc(MATCH_LABEL)}</span></button>
        </div>
        <div class="role-line">${editable(c.id, "role", c.role, "add internship role…", "c-role")}</div>
        <div class="c-sub">${editable(c.id, "city", c.city, "City", "inline")} <span class="dot">·</span> ${esc(c.region)}<span class="meta">${ago}</span>${flag}</div>
        ${metaPillsHtml(c)}
        <div class="tech-line"><span class="tech-label">Tech</span> ${editable(c.id, "tech", c.tech, "add technology…", "tech")}</div>
        ${checklistBarHtml(c)}
        <div class="notes-line">${editable(c.id, "notes", c.notes, "add a note…", "notes")}</div>
        <div class="links">${linksCell(c)}</div>
      </div>
      <div class="row-side">
        ${statusSelect(c)}
        <div class="side-actions">
          <button type="button" class="icon-btn" onclick="openEdit(${c.id})" title="Edit details" aria-label="Edit application">${svgIcon("edit", 13)}</button>
          <button type="button" class="icon-btn" onclick="toggleHist(${c.id})" title="Activity history" aria-label="Toggle activity history">${svgIcon("history", 13)}${c.history.length ? ` <span>${c.history.length}</span>` : ""}</button>
          <button type="button" class="icon-btn danger" onclick="removeCompany(${c.id})" title="Delete application" aria-label="Delete application">${svgIcon("trash", 13)}</button>
        </div>
      </div>
      <div class="row-hist" id="hist-${c.id}" hidden></div>
    </article>`;
  }).join("") : `<div class="empty-state">${
    total
      ? `<p class="empty-state-title">No matching applications</p><p class="empty-state-desc">Try adjusting your search terms or clearing active filters.</p>`
      : `<p class="empty-state-title">No internship applications yet</p><p class="empty-state-desc">Add your first internship or import an Excel/CSV tracker to activate Action Radar and follow-up guidance.</p><button type="button" class="btn-primary" onclick="openAdd()">Add internship</button>`
  }</div>`;

  // "Show more" when there are additional matches beyond the current page
  if (list.length > page.length) {
    document.getElementById("list").insertAdjacentHTML("beforeend",
      `<button class="show-more" onclick="showMore()">Show ${Math.min(PAGE_SIZE, list.length - page.length)} more · ${list.length - page.length} remaining</button>`);
  }

  document.getElementById("resultCount").textContent =
    list.length === total ? `${total} ${total === 1 ? "application" : "applications"}` : `${list.length} of ${total} match`;
}

function toggleHist(id) {
  const el = document.getElementById("hist-" + id);
  if (!el) return;
  // build the history log only the first time it's opened (keeps big lists fast)
  if (el.hidden && !el.dataset.filled) {
    const c = companies.find(x => x.id === id);
    if (c) { el.innerHTML = historyHtml(c); el.dataset.filled = "1"; }
  }
  el.hidden = !el.hidden;
}

/* ---- add / edit modal ---- */
function populateModalStatuses() {
  const sel = document.getElementById("modalStatusSelect");
  if (!sel) return;
  sel.innerHTML = STATUSES.map(s => `<option value="${s.key}">${esc(s.label)}</option>`).join("");
}

function openAdd() {
  populateModalStatuses();
  const f = document.getElementById("appForm");
  f.reset();
  f.editId.value = "";
  f.statusKey.value = "not_sent";
  document.getElementById("modalTitle").textContent = "Add internship application";
  document.getElementById("modalSubmitBtn").textContent = "Save";
  document.getElementById("addModal").hidden = false;
  f.company.focus();
}

function openEdit(id) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  populateModalStatuses();
  const f = document.getElementById("appForm");
  f.reset();
  f.editId.value = String(c.id);
  f.company.value = c.company || "";
  f.role.value = c.role || "";
  f.term.value = c.term || "";
  f.workMode.value = c.workMode || "";
  f.city.value = c.city || "";
  f.region.value = c.region || "";
  f.statusKey.value = c.statusKey || "not_sent";
  f.deadline.value = c.deadline || "";
  f.sentDate.value = c.sentDate || "";
  f.nextStepDate.value = c.nextStepDate || "";
  if (f.nextStepType) f.nextStepType.value = c.nextStepType || "";
  f.compensation.value = c.compensation || "";
  f.match.value = c.match ? "yes" : "no";
  f.tech.value = c.tech || "";
  f.jobUrl.value = c.jobUrl || "";
  f.website.value = c.website || "";
  f.linkedin.value = c.linkedin || "";
  if (f.contactName) f.contactName.value = c.contactName || "";
  f.email.value = c.email || "";
  const chk = normalizeChecklist(c.checklist);
  f.chk_resume.checked = chk.resume;
  f.chk_coverLetter.checked = chk.coverLetter;
  f.chk_portfolio.checked = chk.portfolio;
  f.chk_referral.checked = chk.referral;
  f.notes.value = c.notes || "";
  document.getElementById("modalTitle").textContent = "Edit internship application";
  document.getElementById("modalSubmitBtn").textContent = "Save changes";
  document.getElementById("addModal").hidden = false;
  f.company.focus();
}

function closeAdd() { document.getElementById("addModal").hidden = true; }

function submitAdd(e) {
  e.preventDefault();
  const f = e.target;
  const company = f.company.value.trim();
  if (!company) return;
  const payload = {
    company,
    role: f.role.value.trim(),
    term: f.term.value.trim(),
    workMode: f.workMode.value,
    city: f.city.value.trim(),
    region: f.region.value.trim(),
    statusKey: f.statusKey.value,
    deadline: f.deadline.value,
    sentDate: f.sentDate.value,
    nextStepDate: f.nextStepDate.value,
    nextStepType: f.nextStepType ? f.nextStepType.value : "",
    compensation: f.compensation.value.trim(),
    match: f.match.value === "yes",
    tech: f.tech.value.trim(),
    jobUrl: f.jobUrl.value.trim(),
    website: f.website.value.trim(),
    linkedin: f.linkedin.value.trim(),
    contactName: f.contactName ? f.contactName.value.trim() : "",
    email: f.email.value.trim(),
    checklist: {
      resume: f.chk_resume.checked,
      coverLetter: f.chk_coverLetter.checked,
      portfolio: f.chk_portfolio.checked,
      referral: f.chk_referral.checked,
    },
    notes: f.notes.value.trim(),
  };
  const editId = f.editId.value;
  if (editId) updateCompany(Number(editId), payload);
  else addCompany(payload);
  f.reset();
  f.editId.value = "";
  closeAdd();
}

/* ---- export / reset ---- */
function exportJson() {
  const blob = new Blob([JSON.stringify(companies, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "applyflow_backup_" + todayStr() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// wipe everything back to an empty system (you can re-populate via Import)
function clearAll() {
  if (!companies.length) { alert("The system is already empty."); return; }
  if (!confirm(`Delete ALL ${companies.length} applications? This cannot be undone.\n\nTip: use "Backup" or "Export Excel" first if you want a copy.`)) return;
  companies = [];
  if (demoMode) setDemoMode(false);
  save(); render();
}

// Excel export — opens cleanly in Excel/Google Sheets.
const CSV_COLS = [
  ["company", "Company"], ["role", "Role"], ["term", "Term"], ["workMode", "Work mode"],
  ["city", "City"], ["region", "Country"],
  ["match", MATCH_LABEL], ["tech", "Tags"],
  ["statusKey", "Status"], ["deadline", "Deadline"], ["sentDate", "Applied date"],
  ["nextStepDate", "Next step date"], ["nextStepType", "Next step type"],
  ["compensation", "Compensation"], ["star", "Priority"],
  ["jobUrl", "Job URL"], ["website", "Website"], ["contactName", "Contact name"],
  ["email", "Email"], ["linkedin", "LinkedIn"], ["lastFollowupAt", "Last follow-up"],
  ["checklist", "Checklist"], ["notes", "Notes"],
];
// one plain row per application, using the human-readable header labels
function companyRow(c) {
  const o = {};
  CSV_COLS.forEach(([key, label]) => {
    if (key === "match") o[label] = c.match ? "Yes" : "No";
    else if (key === "star") o[label] = c.star ? "Yes" : "";
    else if (key === "statusKey") o[label] = (statusByKey[c.statusKey] || statusByKey.not_sent).label;
    else if (key === "linkedin") o[label] = isRealUrl(c.linkedin) ? c.linkedin : linkedinUrl(c);
    else if (key === "checklist") o[label] = formatChecklist(c.checklist);
    else o[label] = c[key] == null ? "" : c[key];
  });
  return o;
}
function exportXlsx() {
  const headers = CSV_COLS.map(c => c[1]);
  const ws = XLSX.utils.json_to_sheet(companies.map(companyRow), { header: headers });
  ws["!cols"] = headers.map(h => ({ wch: Math.max(12, h.length + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Applications");
  XLSX.writeFile(wb, "applyflow_" + todayStr() + ".xlsx");
}

/* ---- Excel (XLSX) import ---- */
// tolerant header → internal field map (accepts our own export headers and common variants)
const IMPORT_ALIASES = {
  // English (our own export & common variants)
  "company": "company", "company name": "company", "name": "company", "employer": "company",
  "role": "role", "position": "role", "job title": "role", "title": "role", "internship": "role", "internship role": "role",
  "term": "term", "season": "term", "cohort": "term",
  "work mode": "workMode", "workmode": "workMode", "mode": "workMode", "arrangement": "workMode",
  "city": "city", "location": "city",
  "region": "region", "country": "region",
  "match": "match", "flutter": "match", "uses flutter": "match",
  "tech": "tech", "technology": "tech", "tags": "tech", "tag": "tech", "skills": "tech",
  "status": "status",
  "deadline": "deadline", "due date": "deadline", "application deadline": "deadline", "closes": "deadline",
  "applied date": "sentDate", "sent date": "sentDate", "date sent": "sentDate", "sentdate": "sentDate", "applied": "sentDate",
  "next step date": "nextStepDate", "next step": "nextStepDate", "interview date": "nextStepDate", "oa date": "nextStepDate",
  "next step type": "nextStepType", "step type": "nextStepType",
  "compensation": "compensation", "salary": "compensation", "stipend": "compensation", "pay": "compensation",
  "priority": "star", "star": "star", "starred": "star",
  "job url": "jobUrl", "job link": "jobUrl", "posting url": "jobUrl", "posting": "jobUrl", "application link": "jobUrl",
  "website": "website", "site": "website",
  "apply / careers portal": "website", "careers portal": "website", "website / channel": "website", "apply": "website",
  "contact name": "contactName", "recruiter": "contactName", "recruiter name": "contactName", "contact": "contactName",
  "email": "email", "email (if any)": "email",
  "linkedin": "linkedin",
  "last follow-up": "lastFollowupAt", "last followup": "lastFollowupAt",
  "checklist": "checklist",
  "notes": "notes", "note": "notes",
  // Arabic (original sheet layout)
  "الشركة": "company", "الاسم": "company",
  "المدينة": "city", "المدينه": "city",
  "المنطقة": "region", "المنطقه": "region", "البلد": "region", "الدولة": "region", "الدوله": "region",
  "الموقع": "website",
  "الإيميل": "email", "الايميل": "email", "البريد الإلكتروني": "email",
  "الحالة": "status", "الحاله": "status",
  "تاريخ الإرسال": "sentDate", "تاريخ الارسال": "sentDate",
  "ملاحظات": "notes", "الملاحظات": "notes",
  "التقنيات": "tech", "التقنية": "tech",
};
function importTruthy(v) {
  return ["yes", "true", "1", "★", "نعم", "proven"].includes(String(v || "").trim().toLowerCase());
}
function resolveStatus(raw) {
  const t = String(raw || "").trim();
  if (!t) return "not_sent";
  if (statusByKey[t]) return t;                  // already a status key
  return normalizeStatus(t);                     // else match by label / Arabic text
}

// sheets: array of { name, rows } where rows is array-of-arrays (first row = header)
// imports EVERY data row across all sheets; skips (company, role) pairs already in the system
// or duplicated later in the same import, while allowing multiple distinct roles at the same company.
function importRows(sheets, aliasMap = IMPORT_ALIASES) {
  const existing = new Set(companies.map(c => appDedupKey(c.company, c.role)));
  let added = 0, skipped = 0, usableSheets = 0;
  const skippedNames = [];

  sheets.forEach(({ name, rows }) => {
    rows = (rows || []).filter(r => r.some(c => String(c == null ? "" : c).trim() !== ""));
    if (!rows.length) return;

    const header = rows[0].map(h => String(h == null ? "" : h).trim().toLowerCase());
    const idx = {};
    header.forEach((h, i) => { const f = aliasMap[h]; if (f && !(f in idx)) idx[f] = i; });
    if (!("company" in idx)) return;               // sheet has no Company column — skip it
    usableSheets++;
    const cell = (r, f) => (f in idx ? String(r[idx[f]] == null ? "" : r[idx[f]]).trim() : "");

    rows.slice(1).forEach(r => {
      const nm = cell(r, "company");
      if (!nm) return;
      const role = cell(r, "role");
      const dedupKey = appDedupKey(nm, role);
      if (existing.has(dedupKey)) {
        skipped++;
        skippedNames.push(role ? `${nm} (${role})` : nm);
        return;
      }
      existing.add(dedupKey);
      const statusRaw = cell(r, "status");
      companies.unshift({
        id: nextId(),
        company: nm,
        role,
        term: cell(r, "term"),
        workMode: normalizeWorkMode(cell(r, "workMode")),
        deadline: cell(r, "deadline"),
        compensation: cell(r, "compensation"),
        jobUrl: cell(r, "jobUrl"),
        nextStepDate: cell(r, "nextStepDate"),
        nextStepType: normalizeNextStepType(cell(r, "nextStepType"), resolveStatus(statusRaw)),
        contactName: cell(r, "contactName"),
        lastFollowupAt: cell(r, "lastFollowupAt"),
        checklist: parseChecklist(cell(r, "checklist")),
        city: cell(r, "city"),
        region: resolveCountry(cell(r, "region"), cell(r, "city"), name),
        mobile: "",
        match: importTruthy(cell(r, "match")),
        tech: cell(r, "tech"),
        star: importTruthy(cell(r, "star")),
        website: cell(r, "website"),
        linkedin: cell(r, "linkedin"),
        email: cell(r, "email"),
        emailSource: "",
        sentDate: cell(r, "sentDate"),
        notes: cell(r, "notes"),
        status: statusRaw,
        statusKey: resolveStatus(statusRaw),
        history: [],
        isDemo: false,
      });
      added++;
    });
  });

  if (!usableSheets) {
    alert("Couldn't find a \"Company\" column in any sheet. Make sure the first row of each sheet has column headers.");
    return;
  }

  save(); render();

  let msg = `Imported ${added} new ${added === 1 ? "application" : "applications"} from ${usableSheets} sheet${usableSheets === 1 ? "" : "s"}.`;
  if (skipped) {
    msg += `\nSkipped ${skipped} duplicate${skipped === 1 ? "" : "s"}` +
      (skippedNames.length && skippedNames.length <= 12 ? ":\n• " + skippedNames.join("\n• ") : ".");
  }
  alert(msg);
}

function handleXlsxImport(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const wb = XLSX.read(reader.result, { type: "array" });
      const sheets = wb.SheetNames.map(name => ({
        name,
        rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, blankrows: false, raw: false }),
      }));
      startImport(sheets);
    } catch (err) {
      alert("Couldn't read that spreadsheet. Make sure it's a valid .xlsx or .csv file.");
    }
  };
  reader.onerror = () => alert("Couldn't read that file.");
  reader.readAsArrayBuffer(file);
  e.target.value = "";                           // reset so the same file can be re-imported
}

/* ---- column mapping (so ANY spreadsheet works, not just matching headers) ---- */
// app fields the user can map their columns onto; [field, label, required?]
const MAP_FIELDS = [
  ["company", "Company", true], ["role", "Role"], ["term", "Term"], ["workMode", "Work mode"],
  ["city", "City"], ["region", "Country"],
  ["status", "Status"], ["deadline", "Deadline"], ["sentDate", "Date sent"],
  ["nextStepDate", "Next step date"], ["nextStepType", "Next step type"],
  ["compensation", "Compensation"], ["jobUrl", "Job URL"], ["website", "Website"],
  ["contactName", "Contact name"], ["email", "Email"], ["linkedin", "LinkedIn"], ["tech", "Tags"],
  ["match", MATCH_LABEL], ["notes", "Notes"],
];
// header text of the first non-empty row of a sheet
function sheetHeader(rows) {
  const data = (rows || []).filter(r => r.some(c => String(c == null ? "" : c).trim() !== ""));
  return data.length ? data[0].map(h => String(h == null ? "" : h).trim()) : [];
}
// distinct headers across all sheets: [{ low, raw }]
function collectHeaders(sheets) {
  const seen = new Map();
  sheets.forEach(s => sheetHeader(s.rows).forEach(h => {
    const low = h.toLowerCase();
    if (h && !seen.has(low)) seen.set(low, h);
  }));
  return [...seen].map(([low, raw]) => ({ low, raw }));
}

let pendingSheets = null;
function startImport(sheets) {
  pendingSheets = sheets;
  // does at least one sheet already have a recognizable Company column?
  const autoOk = sheets.some(s => sheetHeader(s.rows).some(h => IMPORT_ALIASES[h.toLowerCase()] === "company"));
  if (autoOk) { importRows(sheets); pendingSheets = null; return; }
  openMapModal();
}

function openMapModal() {
  const headers = collectHeaders(pendingSheets);
  if (!headers.length) { alert("That file has no columns to import."); return; }
  // best-guess prefill: reverse the known aliases
  const auto = {};
  headers.forEach(h => { const f = IMPORT_ALIASES[h.low]; if (f && !(f in auto)) auto[f] = h.low; });

  const opts = extra => `<option value="">— none —</option>` +
    headers.map(h => `<option value="${esc(h.low)}" ${extra === h.low ? "selected" : ""}>${esc(h.raw)}</option>`).join("");

  const rows = MAP_FIELDS.map(([field, label, req]) =>
    `<label class="map-row"><span>${esc(label)}${req ? " *" : ""}</span>
       <select data-field="${field}">${opts(auto[field])}</select></label>`).join("");

  const el = document.createElement("div");
  el.className = "modal";
  el.id = "mapModal";
  el.innerHTML =
    `<div class="modal-box">
      <h2>Map your columns</h2>
      <p class="map-hint">We couldn't auto-detect your columns. Match each field to a column from your file. Only <b>Company</b> is required.</p>
      <div class="map-grid">${rows}</div>
      <div class="modal-actions">
        <button type="button" class="btn-primary" id="mapImportBtn">Import</button>
        <button type="button" class="btn-soft" id="mapCancelBtn">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(el);

  const close = () => { el.remove(); pendingSheets = null; };
  el.querySelector("#mapCancelBtn").addEventListener("click", close);
  el.querySelector("#mapImportBtn").addEventListener("click", () => {
    const map = {};
    el.querySelectorAll("select[data-field]").forEach(s => { if (s.value) map[s.value] = s.dataset.field; });
    if (!Object.values(map).includes("company")) { alert("Please choose which column holds the Company name."); return; }
    const sheets = pendingSheets;
    el.remove();
    importRows(sheets, map);
    pendingSheets = null;
  });
}

/* ---- wire up ---- */
window.addEventListener("DOMContentLoaded", () => {
  initTheme();
  const savedPreview = localStorage.getItem(FOLLOWUP_PREVIEW_KEY);
  if (isDevPreviewAllowed() && (savedPreview === "auto" || savedPreview === "basic" || savedPreview === "personalised")) {
    followupPreviewVariant = savedPreview;
  } else {
    followupPreviewVariant = "auto";
  }
  populateModalStatuses();
  load();
  initFlagsmith();
  document.getElementById("themeBtn").addEventListener("click", toggleTheme);
  let searchTimer;
  document.getElementById("search").addEventListener("input", e => {
    searchTerm = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(render, 140);   // debounce so typing doesn't re-render every keystroke
  });
  document.getElementById("matchToggle").addEventListener("click", () => {
    filterMatch = !filterMatch; render();
  });
  document.getElementById("starToggle").addEventListener("click", () => {
    filterStar = !filterStar; render();
  });
  document.getElementById("sortSelect").addEventListener("change", e => {
    sortBy = e.target.value; render();
  });
  document.getElementById("exportXlsxBtn").addEventListener("click", exportXlsx);
  document.getElementById("xlsxFile").addEventListener("change", handleXlsxImport);
  document.getElementById("addModal").addEventListener("click", e => {
    if (e.target.id === "addModal") closeAdd();
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const mapM = document.getElementById("mapModal");
    if (mapM) { mapM.remove(); pendingSheets = null; return; }
    const addM = document.getElementById("addModal");
    if (addM && !addM.hidden) closeAdd();
  });
  document.getElementById("regionTabs").addEventListener("click", e => {
    const opt = e.target.closest("[data-region]");
    if (opt) { filterRegion = opt.dataset.region; render(); return; }
    if (e.target.closest("#regionDDBtn")) {
      const menu = document.getElementById("regionDDMenu");
      if (menu) menu.hidden = !menu.hidden;
    }
  });
  // click anywhere else closes the country dropdown
  document.addEventListener("click", e => {
    if (e.target.closest("#regionTabs")) return;
    const menu = document.getElementById("regionDDMenu");
    if (menu) menu.hidden = true;
  });
  window.addEventListener("pagehide", () => { flushFlagsmithEvents(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushFlagsmithEvents();
  });
  render();
});
