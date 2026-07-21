/* ===== Job Tracker logic ===== */
const STATUSES = [
  { key: "not_sent",    label: "Not sent",    color: "#94a3b8" },
  { key: "sent",        label: "Applied",     color: "#2f6df6" },
  { key: "replied",     label: "Replied",     color: "#8b5cf6" },
  { key: "interview",   label: "Interview",   color: "#f59e0b" },
  { key: "offer",       label: "Offer",       color: "#16a34a" },
  { key: "rejected",    label: "Rejected",    color: "#ef4444" },
  { key: "no_response", label: "No response", color: "#6b7280" },
];
const statusByKey = Object.fromEntries(STATUSES.map(s => [s.key, s]));

function normalizeStatus(raw) {
  if (!raw) return "not_sent";
  const t = raw.trim();
  if (t === "لسا ما بعثت") return "not_sent";
  const found = STATUSES.find(s => s.label === t);
  return found ? found.key : "not_sent";
}
// ── Customize me ──────────────────────────────────────────────────────────
// The app has one generic yes/no "match" flag per company (originally "Flutter").
// Rename it here to whatever you track: "Remote", "Senior", "React", "Dream job"…
const MATCH_LABEL = "Match";
// ──────────────────────────────────────────────────────────────────────────

// interpret a truthy-ish text value from a sheet ("yes", "true", "1"…) as the match flag
function deriveMatch(v) {
  return ["yes", "true", "1", "★", "نعم", "proven"].includes((v || "").trim().toLowerCase());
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
  const t = (v || "").trim();
  if (!t) return "";
  return COUNTRY_CANON[t.toLowerCase()] || COUNTRY_CANON[t] || t;
}
function countryFromCity(city) {
  const c = (city || "").trim().toLowerCase();
  return CITY_COUNTRY[c] || CITY_COUNTRY[(city || "").trim()] || "";
}
// a city cell that is actually a country name (e.g. "Jordan") counts as that country
function cityAsCountry(city) {
  const t = (city || "").trim();
  return COUNTRY_CANON[t.toLowerCase()] || COUNTRY_CANON[t] || "";
}
// only return a sheet/tab name if it maps to a real known country (so "Banks & Fintech" is ignored)
function knownCountry(v) {
  const t = (v || "").trim();
  return COUNTRY_CANON[t.toLowerCase()] || COUNTRY_CANON[t] || "";
}
// pick the best country: explicit value → city → sheet name → "Other"
function resolveCountry(regionRaw, city, sheetName) {
  return canonCountry(regionRaw) || countryFromCity(city) || cityAsCountry(city) || knownCountry(sheetName) || "Other";
}

const LS_KEY = "job_tracker_state_v1";
const THEME_KEY = "job_tracker_theme";
let companies = [];
let filterRegion = "all";
let filterStatus = "all";
let filterMatch = false;
let filterStar = false;
let sortBy = "default"; // default | name | status | recent | oldest
let searchTerm = "";

/* ---- persistence + migration ---- */
function load() {
  const saved = localStorage.getItem(LS_KEY);
  let data;
  if (saved) {
    try { data = JSON.parse(saved); } catch (e) { data = null; }
  }
  // start empty on a fresh install — add companies manually or via Import
  if (!data) data = [];
  // backfill new fields so older saved data keeps working
  companies = data.map(c => ({
    ...c,
    statusKey: c.statusKey || normalizeStatus(c.status),
    history: c.history || [],
    match: typeof c.match === "boolean" ? c.match
      : (typeof c.flutter === "boolean" ? c.flutter : deriveMatch(c.flutter)),
    tech: typeof c.tech === "string" ? c.tech : "",
    star: typeof c.star === "boolean" ? c.star : false,
    region: resolveCountry(c.region, c.city),
  }));
  save();
}
function save() { localStorage.setItem(LS_KEY, JSON.stringify(companies)); }

/* ---- theme ---- */
function initTheme() {
  const mode = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(mode);
}
function applyTheme(mode) {
  document.documentElement.setAttribute("data-theme", mode);
  localStorage.setItem(THEME_KEY, mode);
  const btn = document.getElementById("themeBtn");
  if (btn) btn.textContent = mode === "dark" ? "☀︎" : "🌙";
}
function toggleTheme() {
  const now = document.documentElement.getAttribute("data-theme");
  applyTheme(now === "dark" ? "light" : "dark");
}

/* ---- helpers ---- */
function todayStr() { return new Date().toISOString().slice(0, 10); }
function nextId() { return companies.reduce((m, c) => Math.max(m, c.id), 0) + 1; }
function daysSince(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d)) return null;
  return Math.floor((Date.now() - d) / 86400000);
}
function esc(s) { return (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

/* ---- mutations ---- */
function setStatus(id, key) {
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
const EDITABLE = ["company", "city", "tech", "notes", "email", "website"];
function editField(id, field, value) {
  if (!EDITABLE.includes(field)) return;
  const c = companies.find(x => x.id === id);
  if (!c) return;
  const v = (value || "").trim();
  if (c[field] === v) return;
  c[field] = v;
  save(); render();
}
function removeCompany(id) {
  const c = companies.find(x => x.id === id);
  if (!c) return;
  if (!confirm(`Delete "${c.company}" permanently?`)) return;
  companies = companies.filter(x => x.id !== id);
  save(); render();
}
function addCompany(data) {
  companies.unshift({
    id: nextId(),
    company: data.company, city: data.city, region: resolveCountry(data.region, data.city),
    mobile: "", match: data.match, tech: data.tech, star: false,
    website: data.website, linkedin: data.linkedin,
    email: data.email, emailSource: "", sentDate: "", notes: data.notes,
    status: "", statusKey: "not_sent", history: [],
  });
  save(); render();
}

/* ---- filtering ---- */
function matches(c) {
  if (filterRegion !== "all" && c.region !== filterRegion) return false;
  if (filterStatus !== "all" && c.statusKey !== filterStatus) return false;
  if (filterMatch && !c.match) return false;
  if (filterStar && !c.star) return false;
  if (searchTerm) {
    const hay = (c.company + " " + c.city + " " + c.tech + " " + c.notes).toLowerCase();
    if (!hay.includes(searchTerm.toLowerCase())) return false;
  }
  return true;
}

const statusOrder = Object.fromEntries(STATUSES.map((s, i) => [s.key, i]));
function lastActivity(c) {
  if (c.history && c.history.length) return new Date(c.history[0].date).getTime();
  if (c.sentDate) return new Date(c.sentDate).getTime();
  return 0;
}
function sortList(list) {
  const arr = [...list];
  // starred always float to the top, then the chosen sort within each group
  const cmp = {
    name:   (a, b) => a.company.localeCompare(b.company),
    status: (a, b) => statusOrder[a.statusKey] - statusOrder[b.statusKey],
    recent: (a, b) => lastActivity(b) - lastActivity(a),
    oldest: (a, b) => lastActivity(a) - lastActivity(b),
    default: () => 0,
  }[sortBy] || (() => 0);
  arr.sort((a, b) => (b.star - a.star) || cmp(a, b));
  return arr;
}
// companies that need a follow-up: applied a while ago, no reply yet
const FOLLOWUP_DAYS = 7;
function needsFollowup(c) {
  if (c.statusKey !== "sent") return false;
  const d = daysSince(c.sentDate);
  return d !== null && d >= FOLLOWUP_DAYS;
}

/* ---- render pieces ---- */
function statusPill(key) {
  const s = statusByKey[key] || statusByKey.not_sent;
  return `<span class="pill" style="--c:${s.color}">${s.label}</span>`;
}
function statusSelect(c) {
  const opts = STATUSES.map(s =>
    `<option value="${s.key}" ${s.key === c.statusKey ? "selected" : ""}>${s.label}</option>`
  ).join("");
  const color = (statusByKey[c.statusKey] || statusByKey.not_sent).color;
  return `<select class="status-select" style="--c:${color}"
            onchange="setStatus(${c.id}, this.value)">${opts}</select>`;
}
function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) +
         " · " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}
function historyHtml(c) {
  if (!c.history.length) return `<div class="hist empty">No status changes yet.</div>`;
  return `<div class="hist">` + c.history.map(h =>
    `<div class="hist-row"><span class="hist-date">${fmtDate(h.date)}</span>
       ${statusPill(h.from)} <span class="arrow">→</span> ${statusPill(h.to)}</div>`
  ).join("") + `</div>`;
}
function normUrl(url) { return url.startsWith("http") ? url : "https://" + url; }
function isRealUrl(v) { return v && /https?:\/\/|www\.|\.[a-z]{2,}/i.test(v) && !/↗/.test(v); }
function linkedinUrl(c) {
  if (isRealUrl(c.linkedin)) return normUrl(c.linkedin);
  return "https://www.linkedin.com/search/results/companies/?keywords=" + encodeURIComponent(c.company);
}
function linksCell(c) {
  const out = [];
  if (isRealUrl(c.website))
    out.push(`<a class="lnk" href="${normUrl(c.website)}" target="_blank" rel="noopener" title="${esc(c.website)}">🌐 Website</a>`);
  if (c.email && c.email.includes("@"))
    out.push(`<a class="lnk" href="mailto:${esc(c.email)}" title="${esc(c.email)}">✉︎ Email</a>`);
  out.push(`<a class="lnk" href="${linkedinUrl(c)}" target="_blank" rel="noopener">in LinkedIn</a>`);
  return out.join("");
}
// contenteditable field; saves on blur, Enter commits (blurs)
function editable(id, field, value, placeholder, cls) {
  const rtl = field === "notes" || field === "city";
  const multiline = field === "notes";
  return `<span class="editable ${cls || ""}" contenteditable="true" spellcheck="false"
    data-ph="${placeholder}" ${multiline ? 'data-multiline="1"' : ""} ${rtl ? 'dir="auto"' : ""}
    onkeydown="if(event.key==='Enter'&&this.dataset.multiline!=='1'){event.preventDefault();this.blur();}"
    onblur="editField(${id},'${field}',this.innerText)">${esc(value)}</span>`;
}

const PAGE_SIZE = 80;
let visibleCount = PAGE_SIZE;
let lastViewSig = null;
function showMore() { visibleCount += PAGE_SIZE; render(); }

function render() {
  const list = sortList(companies.filter(matches));

  // reset paging to the top whenever the view (filters/search/sort) changes,
  // but NOT on data mutations like starring or changing a status
  const sig = [filterRegion, filterStatus, filterMatch, filterStar, sortBy, searchTerm].join("");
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
                 title="${s.label}: ${counts[s.key]}"></span>`).join("");

  // stats line
  document.getElementById("stats").innerHTML =
    `<span class="stat"><b>${total}</b> companies</span>` +
    `<span class="stat"><b>${matchCount}</b> ${esc(MATCH_LABEL)}</span>` +
    STATUSES.filter(s => counts[s.key]).map(s =>
      `<span class="stat" style="color:${s.color}"><b>${counts[s.key]}</b> ${s.label}</span>`
    ).join("");

  // status filter chips
  document.getElementById("statusFilters").innerHTML =
    [{ key: "all", label: "All", color: "var(--accent)" }, ...STATUSES].map(s =>
      `<button class="chip ${filterStatus === s.key ? "active" : ""}"
        style="--c:${s.color}" onclick="filterStatus='${s.key}';render()">${s.label}${s.key !== "all" && counts[s.key] ? " " + counts[s.key] : ""}</button>`
    ).join("");

  // country/region tabs — built dynamically from whatever countries are in the data
  const regionCounts = {};
  companies.forEach(c => { const r = c.region || "Other"; regionCounts[r] = (regionCounts[r] || 0) + 1; });
  const rank = k => (k === "Jordan" ? 0 : k === "Gulf" ? 1 : k === "Other" ? 9 : 5);
  const regionKeys = Object.keys(regionCounts).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const rt = document.getElementById("regionTabs");
  if (rt) {
    const items = [{ key: "all", label: "All", n: total }, ...regionKeys.map(k => ({ key: k, label: k, n: regionCounts[k] }))];
    const cur = items.find(t => t.key === filterRegion) || items[0];
    const wasOpen = !document.getElementById("regionDDMenu")?.hidden;
    rt.innerHTML =
      `<div class="dropdown" id="regionDD">
        <button type="button" class="dd-btn" id="regionDDBtn">
          <span>${esc(cur.label)} <span class="dd-count">${cur.n}</span></span>
          <span class="dd-caret">▾</span>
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
  if (fb) { fb.classList.toggle("active", filterMatch); fb.textContent = `● ${MATCH_LABEL}${matchCount ? " " + matchCount : ""}`; }
  const sb = document.getElementById("starToggle");
  if (sb) { sb.classList.toggle("active", filterStar); sb.textContent = `★ Starred${starCount ? " " + starCount : ""}`; }
  const sel = document.getElementById("sortSelect");
  if (sel && sel.value !== sortBy) sel.value = sortBy;

  // follow-up banner
  const fu = document.getElementById("followup");
  if (fu) {
    if (followupCount) {
      fu.hidden = false;
      fu.innerHTML = `<span>🔔 <b>${followupCount}</b> ${followupCount === 1 ? "company" : "companies"} applied ${FOLLOWUP_DAYS}+ days ago with no reply — time to follow up.</span>
        <button onclick="filterStatus='sent';sortBy='oldest';render()">Review</button>`;
    } else { fu.hidden = true; }
  }

  // rows — only render a page at a time so large lists stay fast
  const page = list.slice(0, visibleCount);
  document.getElementById("list").innerHTML = list.length ? page.map(c => {
    const s = statusByKey[c.statusKey] || statusByKey.not_sent;
    const dsince = c.statusKey !== "not_sent" ? daysSince(c.sentDate) : null;
    const ago = dsince !== null ? ` · ${dsince === 0 ? "today" : dsince + "d ago"}` : "";
    const flag = needsFollowup(c) ? `<span class="followup-flag" title="Applied ${FOLLOWUP_DAYS}+ days ago, no reply">🔔 follow up</span>` : "";
    return `
    <article class="row ${c.star ? "starred" : ""}" style="--spine:${s.color}">
      <div class="row-main">
        <div class="row-top">
          <button class="star-btn ${c.star ? "on" : ""}" onclick="toggleStar(${c.id})" title="${c.star ? "Unstar" : "Star (priority target)"}">${c.star ? "★" : "☆"}</button>
          <h3 class="c-name">${editable(c.id, "company", c.company, "Company")}</h3>
          <button class="badge flutter ${c.match ? "on" : "off"}"
            onclick="toggleMatch(${c.id})" title="Toggle ${esc(MATCH_LABEL)}">
            ${c.match ? "● " + esc(MATCH_LABEL) : "○ " + esc(MATCH_LABEL)}</button>
        </div>
        <div class="c-sub">${editable(c.id, "city", c.city, "City", "inline")} <span class="dot">·</span> ${esc(c.region)}<span class="meta">${ago}</span>${flag}</div>
        <div class="tech-line"><span class="tech-label">Tech</span> ${editable(c.id, "tech", c.tech, "add technology…", "tech")}</div>
        <div class="notes-line">${editable(c.id, "notes", c.notes, "add a note…", "notes")}</div>
        <div class="links">${linksCell(c)}</div>
      </div>
      <div class="row-side">
        ${statusSelect(c)}
        <div class="side-actions">
          <button class="icon-btn" onclick="toggleHist(${c.id})" title="History">📜${c.history.length ? " " + c.history.length : ""}</button>
          <button class="icon-btn danger" onclick="removeCompany(${c.id})" title="Delete">🗑︎</button>
        </div>
      </div>
      <div class="row-hist" id="hist-${c.id}" hidden></div>
    </article>`;
  }).join("") : `<div class="empty-state">No matching companies. Try clearing filters or search.</div>`;

  // "Show more" when there are additional matches beyond the current page
  if (list.length > page.length) {
    document.getElementById("list").insertAdjacentHTML("beforeend",
      `<button class="show-more" onclick="showMore()">Show ${Math.min(PAGE_SIZE, list.length - page.length)} more · ${list.length - page.length} remaining</button>`);
  }

  document.getElementById("resultCount").textContent =
    list.length === total ? `${total} companies` : `${list.length} of ${total} match`;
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

/* ---- add modal ---- */
function openAdd() { document.getElementById("addModal").hidden = false; }
function closeAdd() { document.getElementById("addModal").hidden = true; }
function submitAdd(e) {
  e.preventDefault();
  const f = e.target;
  if (!f.company.value.trim()) return;
  addCompany({
    company: f.company.value.trim(), city: f.city.value.trim(),
    region: f.region.value, website: f.website.value.trim(),
    linkedin: f.linkedin.value.trim(), email: f.email.value.trim(),
    tech: f.tech.value.trim(), match: f.match.value === "yes",
    notes: f.notes.value.trim(),
  });
  f.reset();
  closeAdd();
}

/* ---- export / reset ---- */
function exportJson() {
  const blob = new Blob([JSON.stringify(companies, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "companies_backup.json";
  a.click();
}
// wipe everything back to an empty system (you can re-populate via Import)
function clearAll() {
  if (!companies.length) { alert("The system is already empty."); return; }
  if (!confirm(`Delete ALL ${companies.length} companies? This cannot be undone.\n\nTip: use "Backup" or "Export Excel" first if you want a copy.`)) return;
  companies = [];
  save(); render();
}

// CSV export — opens cleanly in Excel/Google Sheets. UTF-8 BOM keeps Arabic intact.
const CSV_COLS = [
  ["company", "Company"], ["city", "City"], ["region", "Country"],
  ["match", MATCH_LABEL], ["tech", "Tags"],
  ["statusKey", "Status"], ["sentDate", "Applied date"], ["star", "Priority"],
  ["website", "Website"], ["email", "Email"], ["linkedin", "LinkedIn"],
  ["notes", "Notes"],
];
// one plain row per company, using the human-readable header labels
function companyRow(c) {
  const o = {};
  CSV_COLS.forEach(([key, label]) => {
    if (key === "match") o[label] = c.match ? "Yes" : "No";
    else if (key === "star") o[label] = c.star ? "Yes" : "";
    else if (key === "statusKey") o[label] = (statusByKey[c.statusKey] || statusByKey.not_sent).label;
    else if (key === "linkedin") o[label] = isRealUrl(c.linkedin) ? c.linkedin : linkedinUrl(c);
    else o[label] = c[key] == null ? "" : c[key];
  });
  return o;
}
function exportXlsx() {
  const headers = CSV_COLS.map(c => c[1]);
  const ws = XLSX.utils.json_to_sheet(companies.map(companyRow), { header: headers });
  ws["!cols"] = headers.map(h => ({ wch: Math.max(10, h.length + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Companies");
  XLSX.writeFile(wb, "companies_" + todayStr() + ".xlsx");
}

/* ---- Excel (XLSX) import ---- */
// tolerant header → internal field map (accepts our own export headers and common variants)
const IMPORT_ALIASES = {
  // English (our own export)
  "company": "company", "company name": "company", "name": "company",
  "city": "city",
  "region": "region", "country": "region",
  "match": "match", "flutter": "match", "uses flutter": "match",
  "tech": "tech", "technology": "tech", "tags": "tech", "tag": "tech", "skills": "tech",
  "status": "status",
  "applied date": "sentDate", "sent date": "sentDate", "date sent": "sentDate", "sentdate": "sentDate", "applied": "sentDate",
  "priority": "star", "star": "star", "starred": "star",
  "website": "website", "site": "website",
  "apply / careers portal": "website", "careers portal": "website", "website / channel": "website", "apply": "website",
  "email": "email", "email (if any)": "email",
  "linkedin": "linkedin",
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
  return ["yes", "true", "1", "★", "نعم", "proven"].includes((v || "").trim().toLowerCase());
}
function resolveStatus(raw) {
  const t = (raw || "").trim();
  if (!t) return "not_sent";
  if (statusByKey[t]) return t;                  // already a status key
  return normalizeStatus(t);                     // else match by label / Arabic text
}

// sheets: array of { name, rows } where rows is array-of-arrays (first row = header)
// imports EVERY data row across all sheets; only skips companies already in the system
// (so a company appearing on multiple sheets is imported once per row, but re-importing
//  the same file later won't create duplicates).
function importRows(sheets, aliasMap = IMPORT_ALIASES) {
  const existing = new Set(companies.map(c => (c.company || "").trim().toLowerCase()));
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
      if (existing.has(nm.toLowerCase())) { skipped++; skippedNames.push(nm); return; }
      const statusRaw = cell(r, "status");
      companies.unshift({
        id: nextId(),
        company: nm, city: cell(r, "city"), region: resolveCountry(cell(r, "region"), cell(r, "city"), name),
        mobile: "", match: importTruthy(cell(r, "match")), tech: cell(r, "tech"),
        star: importTruthy(cell(r, "star")),
        website: cell(r, "website"), linkedin: cell(r, "linkedin"),
        email: cell(r, "email"), emailSource: "", sentDate: cell(r, "sentDate"),
        notes: cell(r, "notes"),
        status: statusRaw, statusKey: resolveStatus(statusRaw), history: [],
      });
      added++;
    });
  });

  if (!usableSheets) {
    alert("Couldn't find a \"Company\" column in any sheet. Make sure the first row of each sheet has column headers.");
    return;
  }

  save(); render();

  let msg = `Imported ${added} new ${added === 1 ? "company" : "companies"} from ${usableSheets} sheet${usableSheets === 1 ? "" : "s"}.`;
  if (skipped) {
    msg += `\nSkipped ${skipped} already in the system` +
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
      alert("Couldn't read that spreadsheet. Make sure it's a valid .xlsx file.");
    }
  };
  reader.onerror = () => alert("Couldn't read that file.");
  reader.readAsArrayBuffer(file);
  e.target.value = "";                           // reset so the same file can be re-imported
}

/* ---- column mapping (so ANY spreadsheet works, not just matching headers) ---- */
// app fields the user can map their columns onto; [field, label, required?]
const MAP_FIELDS = [
  ["company", "Company", true], ["city", "City"], ["region", "Country"],
  ["status", "Status"], ["sentDate", "Date sent"], ["website", "Website"],
  ["email", "Email"], ["linkedin", "LinkedIn"], ["tech", "Tags"],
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
  load();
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
  render();
});
