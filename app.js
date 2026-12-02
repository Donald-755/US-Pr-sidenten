/* POTUS Study Guide – App-Logik (Vanilla JS, keine Abhängigkeiten) */
(() => {
  "use strict";

  // ---------- Helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const view = $("#view");
  const byN = Object.fromEntries(PRESIDENTS.map(p => [p.n, p]));
  const TOTAL = PRESIDENTS.length;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const years = p => `${p.from}–${p.to ?? "heute"}`;
  const yearsLabel = p => p.from === p.to ? `${p.from}` : years(p);
  const partyClass = p => p.party.startsWith("Republican") ? "R" : p.party.startsWith("Democratic") ? "D" : "O";
  const dup = p => PRESIDENTS.filter(x => x.pid === p.pid).length > 1;
  const localDay = (offset = 0) => { const d = new Date(Date.now() + offset * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const today = () => localDay(0);
  const yesterday = () => localDay(-1);
  const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  let timers = [];
  const clearTimers = () => { timers.forEach(clearInterval); timers = []; };

  // ---------- Piktogramme (SVG, Farbe folgt dem Text) ----------
  const ICON = {
    backup: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h13l3 3v15H4z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M8 3v6h8V3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><rect x="7.5" y="13" width="9" height="8" fill="currentColor"/></svg>`,
    stats: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18" stroke="currentColor" stroke-width="2.6" stroke-linecap="square"/><rect x="4.5" y="12" width="4" height="7" fill="currentColor"/><rect x="10" y="5" width="4" height="14" fill="currentColor"/><rect x="15.5" y="9" width="4" height="10" fill="currentColor"/></svg>`,
    reset: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="square"/><path d="M4 3v5h5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="miter" stroke-linecap="square"/></svg>`
  };

  // ---------- Persistenz ----------
  const KEY = "potus-study-v1";
  const defaultState = () => ({
    cards: {},                 // n -> { box: 0..5, ok, no, last }
    quiz: { answered: 0, correct: 0, best: 0, rounds: 0, perfect: 0 },
    drill: { perfect: 0, done: 0 },
    sort: { played: 0, perfect: 0 },
    marathon: { finished: 0, perfect: 0, best: {} },
    chain: { best: {}, completed: 0 },   // best: rangeId -> ms (nur fehlerfrei)
    streak: { count: 0, last: null, max: 0 },
    badges: {},                // id -> Datum
    conf: {},                  // n -> { verwechselter Name: Anzahl }
    qstats: {},                // Fragetyp -> { ok, no }
    settings: { range: "all", cardDir: "num2name", sortSize: 5, hints: true, qtypes: ["num2name", "name2num", "fact", "next"] }
  });
  function hydrate(obj) {
    const d = defaultState();
    const s = Object.assign(d, obj || {});
    for (const k of ["quiz", "drill", "sort", "marathon", "chain", "streak", "settings"]) s[k] = Object.assign(defaultState()[k], (obj || {})[k] || {});
    s.cards = (obj && typeof obj.cards === "object" && obj.cards) || {};
    s.badges = (obj && typeof obj.badges === "object" && obj.badges) || {};
    s.conf = (obj && typeof obj.conf === "object" && obj.conf) || {};
    s.qstats = (obj && typeof obj.qstats === "object" && obj.qstats) || {};
    return s;
  }
  let state;
  try { state = hydrate(JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch { state = defaultState(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
  // Migration: alte Abzeichen (Datum) -> Stufen; 10/10-Runden nachtragen
  let migrateBadges = Object.values(state.badges).some(v => typeof v !== "number");
  if (migrateBadges) state.badges = {};
  if (!state.quiz.perfect && state.quiz.best >= 10) state.quiz.perfect = 1;

  const card = n => state.cards[n] || (state.cards[n] = { box: 0, ok: 0, no: 0, last: 0 });
  const boxOf = n => (state.cards[n] ? state.cards[n].box : 0);
  const masteredIn = (a, b) => PRESIDENTS.filter(p => p.n >= a && p.n <= b).every(p => boxOf(p.n) >= 4);

  function touchStreak() {
    const t = today();
    if (state.streak.last === t) return;
    state.streak.count = state.streak.last === yesterday() ? state.streak.count + 1 : 1;
    state.streak.last = t;
    state.streak.max = Math.max(state.streak.max || 0, state.streak.count);
  }
  // Fehler protokollieren: Art des Fehlers und Verwechslungen
  function logMiss(n, type, confusedName) {
    const c = card(n);
    c.errs = c.errs || {};
    c.errs[type] = (c.errs[type] || 0) + 1;
    if (confusedName && confusedName !== byN[n].name) {
      const m = state.conf[n] || (state.conf[n] = {});
      m[confusedName] = (m[confusedName] || 0) + 1;
    }
  }
  function grade(n, ok) {
    const c = card(n);
    if (ok) { c.box = Math.min(5, c.box + 1); c.ok++; }
    else { c.box = 1; c.no++; }
    c.last = Date.now();
    touchStreak(); save(); checkBadges();
  }

  // ---------- Abzeichen ----------
  const reviewed = () => Object.values(state.cards).reduce((s, c) => s + c.ok + c.no, 0);
  const masteredCount = () => PRESIDENTS.filter(p => boxOf(p.n) >= 4).length;
  // Abzeichen mit Stufen: 1 = Bronze, 2 = Silber, 3 = Gold
  const TIERS = ["", "Bronze", "Silber", "Gold"];
  const level5 = () => PRESIDENTS.filter(p => boxOf(p.n) >= 5).length;
  const erasMastered = () => ERAS.filter(x => masteredIn(x.a, x.b)).length;
  const chainBest = () => Math.max(0, ...Object.values((state.chain && state.chain.best) || {}));
  const BADGES = [
    { id: "cards", m: "▣", name: "Fleißig", unit: "Antworten insgesamt", v: () => reviewed(), t: [50, 250, 1000] },
    { id: "mastered", m: "★", name: "Commander in Chief", unit: "Präsidenten sicher (Level 4+)", v: masteredCount, t: [12, 24, 47] },
    { id: "masters", m: "V", name: "Meisterklasse", unit: "Präsidenten auf Level 5", v: level5, t: [10, 25, 47] },
    { id: "eras", m: "Ep", name: "Epochen-Kenner", unit: "Epochen komplett sicher", v: erasMastered, t: [1, 4, 7] },
    { id: "quiz", m: "?", name: "Quizmaster", unit: "Quizfragen beantwortet", v: () => state.quiz.answered, t: [50, 250, 1000] },
    { id: "perfect", m: "10", name: "Hail to the Chief", unit: "Quiz-Runden mit 10/10", v: () => state.quiz.perfect || 0, t: [1, 5, 20] },
    { id: "sort", m: "⇅", name: "Chronist", unit: "perfekte Ordnen-Runden", v: () => state.sort.perfect, t: [3, 10, 30] },
    { id: "mara", m: "»", name: "Marathon", unit: "Marathons beendet", v: () => state.marathon.finished, t: [1, 5, 15] },
    { id: "maraP", m: "M★", name: "Fehlerfrei", unit: "Alle 47 im Marathon ohne Fehler",
      tier: () => { const b = state.marathon.best.all; return !b ? 0 : b < 180000 ? 3 : b < 300000 ? 2 : 1; },
      tiersText: ["fehlerfrei geschafft", "fehlerfrei unter 5:00", "fehlerfrei unter 3:00"],
      show: () => state.marathon.best.all ? `Rekord ${fmtTime(state.marathon.best.all)}` : "noch kein Lauf" },
    { id: "chain", m: "↻", name: "Kettenglied", unit: "längste Kette am Stück", v: chainBest, t: [10, 25, 47] },
    { id: "drill", m: "✗", name: "Fehler-Bezwinger", unit: "Einzeltrainings ohne Fehler", v: () => state.drill.perfect || 0, t: [1, 10, 30] },
    { id: "streak", m: "T", name: "Disziplin", unit: "Tage-Serie (Rekord)", v: () => state.streak.max || 0, t: [7, 30, 100] }
  ];
  const tierOf = b => b.tier ? b.tier() : b.t.filter(x => b.v() >= x).length;
  function badgeProgress(b) {
    if (b.show) return b.show();
    const v = b.v(), t = tierOf(b);
    return t >= 3 ? `${v} · max` : `${v}/${b.t[t]}`;
  }
  function checkBadges(silent) {
    const ups = [];
    BADGES.forEach(b => {
      const t = tierOf(b), had = +state.badges[b.id] || 0;
      if (t > had) { state.badges[b.id] = t; ups.push(`${TIERS[t]}: ${b.name}`); }
    });
    if (!ups.length) return;
    save();
    if (!silent) toast(`★ ${ups.join(" · ")}`, 3000);
  }
  function showBadge(id) {
    const b = BADGES.find(x => x.id === id), t = tierOf(b);
    const rows = [1, 2, 3].map(i => {
      const txt = b.tiersText ? b.tiersText[i - 1] : `${b.t[i - 1]} ${b.unit}`;
      return `<div class="tier-row ${t >= i ? "got" : ""}"><span class="disc t${i}">${b.m}</span><span><b>${TIERS[i]}</b><br><span class="muted small">${esc(txt)}</span></span><span class="tick">${t >= i ? "✓" : ""}</span></div>`;
    }).join("");
    openSheet(`<span class="eyebrow">Orden &amp; Ehrenzeichen</span>
      <h3 class="section-title" style="font-size:22px">${esc(b.name)}</h3>
      <p class="section-sub">${esc(b.unit)} · Stand: <b>${esc(badgeProgress(b))}</b></p>
      <div class="tiers">${rows}</div>`);
  }

  // ---------- Bereich-Filter ----------
  const ERAS = [
    { a: 1, b: 7, label: "Gründerzeit & frühe Republik", short: "Gründerzeit" },
    { a: 8, b: 15, label: "Vor dem Bürgerkrieg", short: "Vorkriegszeit" },
    { a: 16, b: 21, label: "Bürgerkrieg & Reconstruction", short: "Bürgerkrieg" },
    { a: 22, b: 27, label: "Gilded Age & Progressive Era", short: "Gilded Age" },
    { a: 28, b: 33, label: "Weltkriege & Depression", short: "Weltkriege" },
    { a: 34, b: 41, label: "Kalter Krieg", short: "Kalter Krieg" },
    { a: 42, b: 47, label: "Moderne", short: "Moderne" }
  ];
  // Mehrfachauswahl: settings.eras = ["e1","e3",…] (leer = alle), settings.weak = nur Schwächen
  if (!Array.isArray(state.settings.eras)) {
    const r = state.settings.range;
    state.settings.eras = r && /^e\d$/.test(r) ? [r] : [];
    state.settings.weak = r === "weak";
  }
  const eraOf = id => ERAS[+id.slice(1) - 1];
  const selNums = () => {
    const ids = state.settings.eras;
    if (!ids.length) return PRESIDENTS.map(p => p.n);
    return PRESIDENTS.filter(p => ids.some(id => { const x = eraOf(id); return x && p.n >= x.a && p.n <= x.b; })).map(p => p.n);
  };
  const selKey = () => state.settings.eras.length ? [...state.settings.eras].sort().join("+") : "all";
  function pool() {
    const nums = new Set(selNums());
    let list = PRESIDENTS.filter(p => nums.has(p.n));
    if (state.settings.weak) {
      const weak = list.filter(p => boxOf(p.n) < 4);
      list = weak.length >= 4 ? weak : list;
    }
    return list;
  }
  function rangeChips(noWeak) {
    const sel = state.settings.eras;
    const n = selNums().length;
    return `<div class="chips">
      <button class="chip ${sel.length ? "" : "on"}" data-range="all">Alle 47</button>
      ${ERAS.map((x, i) => `<button class="chip ${sel.includes("e" + (i + 1)) ? "on" : ""}" data-range="e${i + 1}">${x.short} · ${x.a}–${x.b}</button>`).join("")}
      ${noWeak ? "" : `<button class="chip ${state.settings.weak ? "on" : ""}" data-range="weak">★ Schwächen</button>`}
    </div>${sel.length > 1 ? `<div class="sel-info">${sel.length} Abschnitte · ${n} Präsidenten</div>` : ""}`;
  }
  function bindRange(rerender) {
    const on = $(".chips .chip.on[data-range]", view); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "center" });
    $$("[data-range]", view).forEach(b => b.onclick = () => {
      const id = b.dataset.range, s = state.settings;
      if (id === "all") s.eras = [];
      else if (id === "weak") s.weak = !s.weak;
      else {
        s.eras = s.eras.includes(id) ? s.eras.filter(x => x !== id) : [...s.eras, id];
        if (s.eras.length === ERAS.length) s.eras = [];
      }
      const sx = $(".chips", view) ? $(".chips", view).scrollLeft : 0;
      save(); rerender();
      const c = $(".chips", view); if (c) c.scrollLeft = sx;
    });
  }

  // Gewichtete Auswahl: schwache Karten häufiger
  function weightedPick(list, avoid) {
    const cand = list.length > 1 ? list.filter(p => p.n !== avoid) : list;
    const w = cand.map(p => { const b = boxOf(p.n); return (6 - b) ** 2 + (b === 0 ? 4 : 0); });
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < cand.length; i++) { r -= w[i]; if (r <= 0) return cand[i]; }
    return cand[cand.length - 1];
  }

  // ---------- Bausteine ----------
  function vpLine(p) {
    const v = (typeof VPS !== "undefined" && VPS[p.n]) || [];
    return `<div class="vp"><span class="vp-l">Vize</span><span>${v.length ? v.map(esc).join(", ") : "<i>unbesetzt</i>"}</span></div>`;
  }
  function presDetail(p, opts = {}) {
    const b = boxOf(p.n);
    return `
      <div class="pres-head">
        <div class="num-badge">${p.n}</div>
        <div>
          <div class="pres-name">${esc(p.name)}</div>
          <div class="pres-meta">
            <span class="tag">${yearsLabel(p)}</span>
            <span class="tag ${partyClass(p)}">${esc(p.party)}</span>
            ${opts.noLevel ? "" : `<span class="tag lvl${b}">Level ${b}/5</span>`}
          </div>
        </div>
      </div>
      <ul class="facts">${p.facts.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
      ${vpLine(p)}`;
  }
  function pips(n) { const b = boxOf(n); return `<span class="pips">${[1,2,3,4,5].map(i => `<i class="${i <= b ? "on" : ""}"></i>`).join("")}</span>`; }

  function openSheet(html) {
    $("#sheet-content").innerHTML = html;
    $("#sheet").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeSheet() { $("#sheet").hidden = true; document.body.style.overflow = ""; }
  $$("#sheet [data-close]").forEach(el => el.addEventListener("click", closeSheet));
  function showPres(n) {
    const p = byN[n];
    const prev = byN[n - 1], next = byN[n + 1];
    openSheet(`${presDetail(p)}
      <div class="btn-row mt">
        <button class="btn sm" ${prev ? `data-goto="${prev.n}"` : "disabled"}>← Nr. ${prev ? prev.n : ""}</button>
        <button class="btn sm" ${next ? `data-goto="${next.n}"` : "disabled"}>Nr. ${next ? next.n : ""} →</button>
      </div>`);
    $$("#sheet-content [data-goto]").forEach(b => b.onclick = () => showPres(+b.dataset.goto));
  }

  let toastT;
  function toast(msg, ms = 1800) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms);
  }

  // ---------- Backup ----------
  function exportCode() {
    const s = JSON.parse(JSON.stringify(state));
    for (const c of Object.values(s.cards)) delete c.last;
    return "POTUS1." + btoa(unescape(encodeURIComponent(JSON.stringify(s))));
  }
  function importCode(code) {
    const raw = String(code).trim().replace(/\s+/g, "");
    if (!raw.startsWith("POTUS1.")) throw new Error("Kein gültiger Backup-Code.");
    const obj = JSON.parse(decodeURIComponent(escape(atob(raw.slice(7)))));
    if (!obj || typeof obj.cards !== "object") throw new Error("Backup-Code ist beschädigt.");
    for (const c of Object.values(obj.cards)) { c.box = Math.max(0, Math.min(5, +c.box || 0)); c.ok = +c.ok || 0; c.no = +c.no || 0; c.last = 0; }
    state = hydrate(obj); save();
  }
  function openBackup() {
    const code = exportCode();
    openSheet(`
      <span class="eyebrow">${ICON.backup} Backup</span>
      <h3 class="section-title" style="font-size:22px">Fortschritt sichern</h3>
      <p class="section-sub">Kopiere den Code und bewahre ihn z. B. in den Notizen auf. Damit kannst du deinen Fortschritt nach dem Löschen der App oder auf einem neuen iPhone wiederherstellen.</p>
      <textarea class="code" id="exp" readonly rows="4">${esc(code)}</textarea>
      <button class="btn navy block mt" id="copy">Code kopieren</button>
      <div class="divider"></div>
      <h3 class="section-title" style="font-size:22px">Wiederherstellen</h3>
      <p class="section-sub">Füge einen Backup-Code ein. Der aktuelle Fortschritt wird dabei ersetzt.</p>
      <textarea class="code" id="imp" rows="4" placeholder="POTUS1.…"></textarea>
      <button class="btn gold block mt" id="doImp">Wiederherstellen</button>`);
    $("#copy").onclick = async () => {
      const ta = $("#exp");
      try { await navigator.clipboard.writeText(code); toast("Code kopiert ✓"); }
      catch { ta.focus(); ta.select(); ta.setSelectionRange(0, code.length); toast("Code markiert – jetzt kopieren"); }
    };
    $("#doImp").onclick = () => {
      try { importCode($("#imp").value); closeSheet(); go("home"); toast("Fortschritt wiederhergestellt ✓"); }
      catch (e) { toast(e.message && e.message.length < 60 ? e.message : "Ungültiger Code", 2600); }
    };
  }
  function openReset() {
    openSheet(`<span class="eyebrow red">Achtung</span>
      <h3 class="section-title" style="font-size:22px">Fortschritt löschen?</h3>
      <p class="section-sub">Alle Level, Quiz-Ergebnisse, Abzeichen und deine Serie werden unwiderruflich zurückgesetzt. Tipp: Vorher ein Backup machen.</p>
      <div class="btn-row"><button class="btn" id="noReset">Abbrechen</button><button class="btn red" id="doReset">Löschen</button></div>`);
    $("#noReset").onclick = closeSheet;
    $("#doReset").onclick = () => {
      const s = state.settings; state = defaultState(); state.settings = s; save(); closeSheet(); renderHome(); toast("Fortschritt gelöscht");
    };
  }

  // ================================================================
  // HOME
  // ================================================================
  function presOfDay() {
    const d = new Date(); const day = Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5);
    const p = byN[((day * 7) % TOTAL) + 1];
    return { p, fact: p.facts[day % p.facts.length] };
  }
  function renderHome() {
    const mastered = masteredCount();
    const seen = PRESIDENTS.filter(p => boxOf(p.n) > 0).length;
    const acc = state.quiz.answered ? Math.round(100 * state.quiz.correct / state.quiz.answered) : 0;
    const points = PRESIDENTS.reduce((s, p) => s + boxOf(p.n), 0);   // je Präsident 0–5 Punkte (= Level)
    const pct = Math.round(100 * points / (TOTAL * 5));
    const streakAlive = state.streak.last === today() || state.streak.last === yesterday();
    const pod = presOfDay();
    const earned = BADGES.reduce((s, b) => s + tierOf(b), 0);

    view.innerHTML = `
      <section class="box hero">
        <div class="stars-bg" aria-hidden="true">★★★★★ ★★★★ ★★★★★ ★★★★ ★★★★★</div>
        <span class="eyebrow gold">1789 – heute</span>
        <h2>47 Präsidenten.<br><em>Eine</em> Mission.</h2>
        <p>Lerne Reihenfolge, Amtszeiten und die wichtigsten Fakten – Karte für Karte.</p>
        <div class="progressbar" aria-label="Gesamtfortschritt"><div style="width:${pct}%"></div></div>
        <div class="small" style="margin-top:6px;font-family:var(--mono)">Gesamtfortschritt ${pct}%</div>
      </section>

      <div class="stats">
        <div class="stat gold"><div class="v">${mastered}</div><div class="l">Gemeistert</div></div>
        <div class="stat"><div class="v">${acc}<span style="font-size:15px">%</span></div><div class="l">Quiz-Quote</div></div>
        <div class="stat red"><div class="v">${streakAlive ? state.streak.count : 0}</div><div class="l">Tage-Serie</div></div>
      </div>

      <button class="box pod mt" data-pres="${pod.p.n}">
        <span class="eyebrow red">Präsident des Tages</span>
        <div class="pres-head">
          <div class="num-badge">${pod.p.n}</div>
          <div style="text-align:left">
            <div class="pres-name">${esc(pod.p.name)}</div>
            <div class="pres-meta"><span class="tag">${yearsLabel(pod.p)}</span><span class="tag ${partyClass(pod.p)}">${esc(pod.p.party)}</span></div>
          </div>
        </div>
        <div class="pod-fact">★ ${esc(pod.fact)}</div>
      </button>

      <div class="modes">
        <button class="mode navy" data-route="cards"><span class="mi">▣</span><span><div class="mt">Karteikarten</div><div class="md">Nummer ↔ Name + Fakten</div></span></button>
        <button class="mode red" data-route="quiz"><span class="mi">?</span><span><div class="mt">Quiz</div><div class="md">10 Fragen, Multiple Choice</div></span></button>
        <button class="mode gold" data-route="sort"><span class="mi">⇅</span><span><div class="mt">Ordnen</div><div class="md">Richtige Reihenfolge finden</div></span></button>
        <button class="mode" data-route="marathon"><span class="mi">»</span><span><div class="mt">Marathon</div><div class="md">Der Reihe nach – Durchlauf oder Kette</div></span></button>
        <button class="mode" data-route="errors"><span class="mi">✗</span><span><div class="mt">Fehler</div><div class="md">Analyse & einzeln lernen</div></span></button>
        <button class="mode" data-route="lexikon"><span class="mi">☰</span><span><div class="mt">Lexikon</div><div class="md">Alle Präsidenten im Überblick</div></span></button>
        <button class="mode navy" data-route="timeline"><span class="mi">┃</span><span><div class="mt">Zeitstrahl</div><div class="md">1776 bis heute mit Ereignissen</div></span></button>
      </div>

      <section class="box mt">
        <span class="eyebrow">Lagebericht</span>
        <h3 class="section-title" style="font-size:20px">Dein Fortschritt</h3>
        <p class="section-sub small" style="margin:0">${seen} von ${TOTAL} gesehen · ${mastered} sicher (Level 4+). Tippe auf eine Nummer für Details.</p>
        <div class="grid47">${PRESIDENTS.map(p => `<button class="tile lvl${boxOf(p.n)}" data-pres="${p.n}" aria-label="Nr. ${p.n}">${p.n}</button>`).join("")}</div>
        <div class="legend">
          <span><i class="lvl0"></i>neu</span><span><i class="lvl1"></i>schwach</span><span><i class="lvl2"></i>lernend</span>
          <span><i class="lvl3"></i>gut</span><span><i class="lvl4"></i>sicher</span><span><i class="lvl5"></i>Meister</span>
        </div>
      </section>

      <section class="box mt">
        <span class="eyebrow">Orden &amp; Ehrenzeichen</span>
        <h3 class="section-title" style="font-size:20px">Abzeichen ${earned}/${BADGES.length * 3}</h3>
        <p class="section-sub small" style="margin:0">Jeder Orden hat drei Stufen: Bronze, Silber, Gold. Tippe für Details.</p>
        <div class="medals">
          ${BADGES.map(b => { const t = tierOf(b); return `<button class="medal ${t ? "won" : ""}" data-badge="${b.id}">
            <span class="disc t${t} ${b.m.length > 2 ? "long" : ""}">${b.m}</span>
            <span class="pips3">${[1, 2, 3].map(i => `<i class="${i <= t ? "on t" + i : ""}"></i>`).join("")}</span>
            <span class="mn">${esc(b.name)}</span>
            <span class="mp">${esc(badgeProgress(b))}</span></button>`; }).join("")}
        </div>
      </section>

      <div class="center mt">
        <span class="small muted">Quiz-Runden: ${state.quiz.rounds} · Bestwert: ${state.quiz.best}/10 · Ordnen perfekt: ${state.sort.perfect}/${state.sort.played}${state.marathon.best.all ? ` · Marathon-Rekord: ${fmtTime(state.marathon.best.all)}` : ""}</span>
        <div class="btn-row mt"><button class="btn sm" id="backup">${ICON.backup} Backup</button><button class="btn sm" id="reset">${ICON.reset} Zurücksetzen</button></div>
      </div>`;

    $$("[data-pres]", view).forEach(b => b.onclick = () => showPres(+b.dataset.pres));
    $$("[data-badge]", view).forEach(b => b.onclick = () => showBadge(b.dataset.badge));
    $("#backup").onclick = openBackup;
    $("#reset").onclick = openReset;
  }

  // ================================================================
  // KARTEIKARTEN
  // ================================================================
  let cur = null, sessionCount = 0;
  function renderCards() {
    const list = pool();
    if (!cur || !list.some(p => p.n === cur.n)) cur = weightedPick(list);
    const p = cur;
    const dir = state.settings.cardDir;
    const front = dir === "num2name"
      ? `<div class="q">Wer war der …</div>
         <div class="big-num">${p.n}.</div>
         <div class="q" style="margin-top:6px">Präsident der USA?</div>`
      : `<div class="q">Nummer &amp; Amtszeit von</div>
         <div class="big-name">${esc(p.name)}</div>
         ${dup(p) ? `<div class="tag">${p.n === 47 || p.n === 24 ? "2. Amtszeit" : "1. Amtszeit"}</div>` : ""}`;

    view.innerHTML = `
      <h2 class="section-title">Karteikarten</h2>
      <div class="seg">
        <button data-dir="num2name" class="${dir === "num2name" ? "on" : ""}">Nr. → Name</button>
        <button data-dir="name2num" class="${dir === "name2num" ? "on" : ""}">Name → Nr.</button>
      </div>
      ${rangeChips()}
      <div class="card-scene">
        <div class="flip" id="flip" role="button" aria-label="Karte umdrehen" style="min-height:400px">
          <div class="face front"><div class="flag-corner"></div>${front}<div class="tap-hint">↻ Tippen zum Umdrehen</div></div>
          <div class="face back">${presDetail(p)}</div>
        </div>
      </div>
      <div class="card-count">Diese Session: ${sessionCount} Karten · ${list.length} im Stapel</div>
      <div class="btn-row" id="gradeRow" style="visibility:hidden">
        <button class="btn red" data-grade="0">✗ Nochmal</button>
        <button class="btn green" data-grade="1">✓ Gewusst</button>
      </div>`;

    const flip = $("#flip");
    requestAnimationFrame(() => {
      const back = $(".face.back", flip);
      flip.style.minHeight = Math.max(400, back.scrollHeight + 6) + "px";
    });
    flip.onclick = () => { flip.classList.toggle("flipped"); $("#gradeRow").style.visibility = "visible"; };
    $$("[data-dir]", view).forEach(b => b.onclick = () => { state.settings.cardDir = b.dataset.dir; save(); renderCards(); });
    bindRange(() => { cur = null; renderCards(); });
    $$("[data-grade]", view).forEach(b => b.onclick = () => {
      if (b.dataset.grade !== "1") logMiss(p.n, "cards");
      grade(p.n, b.dataset.grade === "1");
      sessionCount++;
      cur = weightedPick(pool(), p.n);
      renderCards();
      window.scrollTo({ top: 0 });
    });
  }

  // ================================================================
  // QUIZ
  // ================================================================
  let quiz = null;
  const QLEN = 10;
  const QTYPES = [
    { id: "num2name", label: "Nummer → Name" },
    { id: "name2num", label: "Name → Nummer" },
    { id: "fact", label: "Fakten" },
    { id: "next", label: "Nachfolger" },
    { id: "year", label: "Jahreszahlen" },
    { id: "party", label: "Parteien" },
    { id: "vp", label: "Vizepräsidenten" }
  ];
  const ERR_LABEL = { num2name: "Nummer → Name", name2num: "Name → Nummer", fact: "Fakten", next: "Nachfolger", year: "Jahreszahlen",
    party: "Parteien", vp: "Vizepräsidenten", cards: "Karteikarten", type: "Eintippen" };
  const partyLabel = p => p.party.startsWith("Republican") ? "Republikaner" : p.party.startsWith("Democratic-") ? "Democratic-Republican"
    : p.party.startsWith("Democratic") ? "Demokraten" : p.party.startsWith("National") ? "National Union" : p.party;
  const PARTIES = [...new Set(PRESIDENTS.map(partyLabel))];
  const inOffice = (q, y) => q.from <= y && y <= (q.to ?? new Date().getFullYear());

  function distractors(p, count = 3, prefer = []) {
    const others = PRESIDENTS.filter(x => x.pid !== p.pid);
    const pref = shuffle(others.filter(x => prefer.includes(x.name)));
    const near = shuffle(others.filter(x => Math.abs(x.n - p.n) <= 6));
    const out = [];
    for (const x of [...pref, ...near, ...shuffle(others)]) {
      if (out.length >= count) break;
      if (!out.some(o => o.pid === x.pid)) out.push(x);
    }
    return out;
  }
  const confusedWith = n => Object.entries(state.conf[n] || {}).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  function applicable(p, t) {
    if (t === "next") return !!byN[p.n + 1];
    if (t === "vp") return (VPS[p.n] || []).length > 0;
    if (t === "year") return yearFor(p) !== null;
    return true;
  }
  function yearFor(p) {
    const end = p.to ?? new Date().getFullYear();
    const ys = [];
    for (let y = p.from; y <= end; y++) if (PRESIDENTS.filter(q => inOffice(q, y)).length === 1) ys.push(y);
    return ys.length ? pick(ys) : null;
  }
  const nameOpts = (p, prefer) => shuffle([p, ...distractors(p, 3, prefer)]).map(o => ({ label: o.name, ok: o.pid === p.pid, conf: o.name }));
  function makeQuestion(p, t, prefer = confusedWith(p.n)) {
    if (t === "num2name")
      return { p, type: t, html: `Wer war der <u>${p.n}.</u> Präsident der USA?`, opts: nameOpts(p, prefer) };
    if (t === "name2num") {
      const nums = new Set([p.n]);
      prefer.forEach(nm => { const q = PRESIDENTS.find(x => x.name === nm && x.pid !== p.pid); if (q && nums.size < 3) nums.add(q.n); });
      const cand = shuffle(PRESIDENTS.filter(x => x.pid !== p.pid && Math.abs(x.n - p.n) <= 5).map(x => x.n));
      for (const c of cand) { if (nums.size >= 4) break; nums.add(c); }
      while (nums.size < 4) nums.add(1 + Math.floor(Math.random() * TOTAL));
      const extra = dup(p) ? ` <span class="muted" style="font-size:16px">(${years(p)})</span>` : "";
      return { p, type: t, html: `Welche Nummer hatte <u>${esc(p.name)}</u>${extra}?`, opts: shuffle([...nums]).map(n => ({ label: `Nr. ${n}`, ok: n === p.n, conf: byN[n].name })) };
    }
    if (t === "next") {
      const nx = byN[p.n + 1];
      return { p: nx, type: t, html: `Wer folgte direkt auf <u>${esc(p.name)}</u> (Nr. ${p.n})?`, opts: nameOpts(nx, confusedWith(nx.n)) };
    }
    if (t === "year") {
      const y = yearFor(p);
      const others = PRESIDENTS.filter(x => x.pid !== p.pid && !inOffice(x, y));
      const pref = shuffle(others.filter(x => prefer.includes(x.name)));
      const near = shuffle(others.filter(x => Math.abs(x.n - p.n) <= 4));
      const ds = [];
      for (const x of [...pref, ...near, ...shuffle(others)]) { if (ds.length >= 3) break; if (!ds.some(o => o.pid === x.pid)) ds.push(x); }
      return { p, type: t, html: `Wer war im Jahr <u>${y}</u> Präsident der USA?`, opts: shuffle([p, ...ds]).map(o => ({ label: o.name, ok: o.pid === p.pid, conf: o.name })) };
    }
    if (t === "party") {
      const right = partyLabel(p);
      const opts = shuffle([right, ...shuffle(PARTIES.filter(x => x !== right)).slice(0, 3)]);
      const extra = dup(p) ? ` <span class="muted" style="font-size:16px">(${years(p)})</span>` : "";
      return { p, type: t, html: `Welcher Partei gehörte <u>${esc(p.name)}</u>${extra} an?`, opts: opts.map(o => ({ label: o, ok: o === right })) };
    }
    if (t === "vp") {
      const mine = VPS[p.n];
      const right = pick(mine);
      const pool = shuffle([...new Set(PRESIDENTS.filter(x => Math.abs(x.n - p.n) <= 8 && x.n !== p.n).flatMap(x => VPS[x.n] || []))].filter(v => !mine.includes(v)));
      const all = shuffle([...new Set(Object.values(VPS).flat())].filter(v => !mine.includes(v)));
      const ds = [...new Set([...pool, ...all])].slice(0, 3);
      const extra = dup(p) ? ` <span class="muted" style="font-size:16px">(${years(p)})</span>` : "";
      return { p, type: t, html: `Wer war Vizepräsident unter <u>${esc(p.name)}</u>${extra}?`, opts: shuffle([right, ...ds]).map(o => ({ label: o, ok: o === right })) };
    }
    const ln = p.name.split(" ").pop();
    const fact = pick(p.facts).split(ln).join("▇▇▇"); // Namen im Fakt verbergen
    return { p, type: "fact", html: `Auf welchen Präsidenten trifft das zu?<span class="fact">${esc(fact)}</span>`, opts: nameOpts(p, prefer) };
  }
  function newQuiz(custom) {
    const list = custom || pool();
    const types = state.settings.qtypes.length ? state.settings.qtypes : ["num2name"];
    const qs = [];
    let guard = 0, last;
    while (qs.length < QLEN && guard++ < 800) {
      const p = weightedPick(list, last);
      if (list.length >= QLEN && qs.some(q => q.src === p.n)) continue;
      const ok = types.filter(t => applicable(p, t));
      if (!ok.length) continue;
      const t = pick(ok.includes("fact") ? [...ok, "fact"] : ok);
      const q = makeQuestion(p, t); q.src = p.n;
      qs.push(q); last = p.n;
    }
    if (!qs.length) qs.push(Object.assign(makeQuestion(list[0], "num2name"), { src: list[0].n }));
    quiz = { qs, i: 0, results: [], custom: custom || null, len: qs.length };
  }
  function topicChips() {
    const on = state.settings.qtypes;
    return `<div class="mini-h" style="margin-top:2px">Themen</div><div class="chips wrap">${QTYPES.map(t =>
      `<button class="chip ${on.includes(t.id) ? "on" : ""}" data-qt="${t.id}">${t.label}</button>`).join("")}</div>`;
  }
  function bindTopics() {
    $$("[data-qt]", view).forEach(b => b.onclick = () => {
      const id = b.dataset.qt, s = state.settings;
      if (s.qtypes.includes(id)) { if (s.qtypes.length === 1) { toast("Mindestens ein Thema auswählen"); return; } s.qtypes = s.qtypes.filter(x => x !== id); }
      else s.qtypes = [...s.qtypes, id];
      save(); newQuiz(quiz && quiz.custom); renderQuiz();
    });
  }
  function renderQuiz() {
    if (!quiz) newQuiz();
    if (quiz.i >= quiz.len) return renderQuizResult();
    const q = quiz.qs[quiz.i];
    view.innerHTML = `
      <h2 class="section-title">Quiz</h2>
      ${topicChips()}
      ${quiz.custom ? `<div class="sel-info">Fehler-Training · ${quiz.custom.length} Präsidenten <button class="linkish" id="qNormal">beenden</button></div>` : `<div class="mini-h">Abschnitte</div>${rangeChips()}`}
      <div class="q-top">
        <span>FRAGE ${quiz.i + 1}/${quiz.len}</span>
        <span class="q-dots">${quiz.qs.map((_, k) => `<i class="${k < quiz.results.length ? (quiz.results[k] ? "ok" : "no") : k === quiz.i ? "cur" : ""}"></i>`).join("")}</span>
      </div>
      <div class="box">
        <div class="qtype">${ERR_LABEL[q.type]}</div>
        <div class="question">${q.html}</div>
        <div class="answers" id="answers">
          ${q.opts.map((o, k) => `<button class="answer" data-k="${k}"><span class="k">${"ABCD"[k]}</span><span>${esc(o.label)}</span></button>`).join("")}
        </div>
      </div>
      <div id="fb"></div>`;
    bindTopics();
    if (!quiz.custom) bindRange(() => { newQuiz(); renderQuiz(); });
    const qn = $("#qNormal"); if (qn) qn.onclick = () => { newQuiz(); renderQuiz(); };
    $$(".answer", view).forEach(b => b.onclick = () => answer(+b.dataset.k));
  }
  function recordAnswer(q, k) {
    const ok = q.opts[k].ok;
    const qs = state.qstats[q.type] || (state.qstats[q.type] = { ok: 0, no: 0 });
    if (ok) qs.ok++; else { qs.no++; logMiss(q.p.n, q.type, q.opts[k].conf); }
    grade(q.p.n, ok);
    return ok;
  }
  function markAnswers(q, k) {
    const wrap = $("#answers");
    wrap.classList.add("locked");
    $$(".answer", wrap).forEach((b, j) => {
      if (q.opts[j].ok) b.classList.add("correct");
      else if (j === k) b.classList.add("wrong");
      else b.classList.add("dim");
    });
  }
  function answer(k) {
    const q = quiz.qs[quiz.i];
    markAnswers(q, k);
    state.quiz.answered++;
    const ok = recordAnswer(q, k);
    if (ok) state.quiz.correct++;
    quiz.results.push(ok); save();
    $("#fb").innerHTML = `
      <div class="box feedback ${ok ? "fb-ok" : "fb-no"}">
        <div class="verdict">${ok ? "✓ Richtig!" : "✗ Leider falsch"}</div>
        ${presDetail(q.p, { noLevel: true })}
      </div>
      <button class="btn navy block mt" id="nextQ">${quiz.i + 1 < quiz.len ? "Nächste Frage →" : "Ergebnis ansehen"}</button>`;
    $("#nextQ").onclick = () => { quiz.i++; renderQuiz(); window.scrollTo({ top: 0 }); };
    $("#fb").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function renderQuizResult() {
    const score = quiz.results.filter(Boolean).length;
    if (!quiz.saved) {
      state.quiz.rounds++; if (quiz.len === QLEN) { state.quiz.best = Math.max(state.quiz.best, score); if (score === QLEN) state.quiz.perfect = (state.quiz.perfect || 0) + 1; } quiz.saved = true; save(); checkBadges();
    }
    const msg = score === quiz.len ? "Hail to the Chief! Perfekt." : score >= quiz.len * .8 ? "Stark – fast Kabinettsreife." : score >= quiz.len / 2 ? "Solide. Weiter so!" : "Übung macht den Präsidenten.";
    const wrong = [...new Map(quiz.qs.filter((_, i) => !quiz.results[i]).map(q => [q.p.n, q.p])).values()];
    view.innerHTML = `
      <h2 class="section-title">Ergebnis</h2>
      <div class="box center">
        <span class="eyebrow">Runde abgeschlossen</span>
        <div class="result-big">${score}/${quiz.len}</div>
        <p style="font-weight:800;font-size:18px;margin:12px 0 0">${msg}</p>
      </div>
      ${wrong.length ? `<div class="box"><span class="eyebrow">Einzeln lernen</span><div class="list">${wrong.map(p => `
        <button class="row" data-drill="${p.n}"><span class="num-badge sm">${p.n}</span><span class="info"><div class="nm">${esc(p.name)}</div><div class="yr">${yearsLabel(p)}</div></span><span class="go">Lernen →</span></button>`).join("")}</div></div>` : ""}
      <div class="btn-row mt"><button class="btn" data-route="errors">✗ Fehleranalyse</button><button class="btn red" id="again">Neue Runde</button></div>`;
    $$("[data-drill]", view).forEach(b => b.onclick = () => startDrill(+b.dataset.drill));
    $("#again").onclick = () => { newQuiz(quiz.custom); renderQuiz(); };
  }

  // ================================================================
  // FEHLERANALYSE & EINZELTRAINING
  // ================================================================
  function errorList() {
    return PRESIDENTS.map(p => {
      const c = state.cards[p.n] || { ok: 0, no: 0, box: 0 };
      const score = c.no * 2 - c.ok * 0.5 + (c.box <= 1 && c.no ? 1 : 0);
      return { p, c, score, conf: Object.entries(state.conf[p.n] || {}).sort((a, b) => b[1] - a[1]),
        errs: Object.entries(c.errs || {}).sort((a, b) => b[1] - a[1]) };
    }).filter(x => x.c.no > 0).sort((a, b) => (a.c.box >= 4) - (b.c.box >= 4) || b.score - a.score || b.c.no - a.c.no);
  }
  function renderErrors() {
    const list = errorList();
    const open = list.filter(x => x.c.box < 4);
    const totalNo = list.reduce((s, x) => s + x.c.no, 0);
    const totalAll = Object.values(state.cards).reduce((s, c) => s + c.ok + c.no, 0);
    const typeRows = Object.entries(state.qstats).filter(([, v]) => v.ok + v.no > 0)
      .map(([k, v]) => ({ k, rate: Math.round(100 * v.no / (v.ok + v.no)), n: v.ok + v.no })).sort((a, b) => b.rate - a.rate);
    const eraRows = ERAS.map(x => {
      let ok = 0, no = 0;
      PRESIDENTS.filter(p => p.n >= x.a && p.n <= x.b).forEach(p => { const c = state.cards[p.n]; if (c) { ok += c.ok; no += c.no; } });
      return { k: x.short, rate: ok + no ? Math.round(100 * no / (ok + no)) : 0, n: ok + no };
    }).filter(r => r.n > 0).sort((a, b) => b.rate - a.rate);
    const pairs = [];
    Object.entries(state.conf).forEach(([n, m]) => Object.entries(m).forEach(([nm, cnt]) => pairs.push({ p: byN[n], nm, cnt })));
    pairs.sort((a, b) => b.cnt - a.cnt);
    const rateBars = rows => `<div class="sbars">${rows.map(r => `
      <div class="sbar"><div class="sb-l">${esc(ERR_LABEL[r.k] || r.k)}</div>
      <div class="sb-track"><div class="sb-fill R" style="width:${Math.max(3, r.rate)}%"></div></div><div class="sb-v">${r.rate}%</div></div>`).join("")}</div>`;
    view.innerHTML = `
      <h2 class="section-title">Fehleranalyse</h2>
      <p class="section-sub">Wo hakt es? Tippe einen Präsidenten an, um ihn einzeln zu lernen.</p>
      <div class="stats" style="margin-top:0">
        <div class="stat red"><div class="v">${open.length}</div><div class="l">Baustellen</div></div>
        <div class="stat"><div class="v">${totalNo}</div><div class="l">Fehler gesamt</div></div>
        <div class="stat gold"><div class="v">${totalAll ? Math.round(100 * (totalAll - totalNo) / totalAll) : 0}<span style="font-size:15px">%</span></div><div class="l">Trefferquote</div></div>
      </div>
      ${!list.length ? `<div class="box mt center"><span class="eyebrow">Keine Fehler</span><p class="section-sub" style="margin:8px 0 0">Bisher noch keine Fehler gespeichert. Lerne ein paar Runden – dann zeigt dir diese Seite, welche Präsidenten du verwechselst.</p></div>` : `
      ${open.length ? `<button class="btn red block mt" id="errQuiz">Quiz nur mit meinen Fehlern (${Math.min(open.length, 12)})</button>` : ""}
      <section class="box mt">
        <span class="eyebrow red">Häufigste Fehler</span>
        <div class="list mt">${list.slice(0, 20).map(x => {
          const rate = Math.round(100 * x.c.no / (x.c.ok + x.c.no));
          const fixed = x.c.box >= 4;
          return `<button class="row err-row ${fixed ? "fixed" : ""}" data-drill="${x.p.n}">
            <span class="num-badge sm">${x.p.n}</span>
            <span class="info">
              <div class="nm">${esc(x.p.name)}</div>
              <div class="yr">${x.c.no}× falsch · ${x.c.ok}× richtig · ${rate}% Fehler</div>
              ${x.errs.length ? `<div class="err-tags">${x.errs.slice(0, 3).map(([t, k]) => `<span class="tag">${esc(ERR_LABEL[t] || t)} ${k}×</span>`).join("")}</div>` : ""}
              ${x.conf.length ? `<div class="conf">verwechselt mit: <b>${x.conf.slice(0, 2).map(([nm, k]) => `${esc(nm)} (${k}×)`).join(", ")}</b></div>` : ""}
            </span>
            <span class="go">${fixed ? "✓" : "→"}</span>
          </button>`; }).join("")}</div>
      </section>
      ${pairs.length ? `<section class="box mt"><span class="eyebrow">Verwechslungen</span><h3 class="sub-h">Häufigste Paare</h3>
        <div class="list">${pairs.slice(0, 6).map(x => `<div class="pair"><b>${esc(x.p.name)}</b> <span class="muted">Nr. ${x.p.n}</span><span class="vs">↔</span><b>${esc(x.nm)}</b> <span class="muted">Nr. ${PRESIDENTS.filter(q => q.name === x.nm).map(q => q.n).join("/")}</span><span class="cnt">${x.cnt}×</span></div>`).join("")}</div></section>` : ""}
      ${typeRows.length ? `<section class="box mt"><span class="eyebrow">Fragetypen</span><h3 class="sub-h">Fehlerquote je Thema</h3>${rateBars(typeRows)}</section>` : ""}
      ${eraRows.length ? `<section class="box mt"><span class="eyebrow">Epochen</span><h3 class="sub-h">Fehlerquote je Abschnitt</h3>${rateBars(eraRows)}</section>` : ""}`}`;
    $$("[data-drill]", view).forEach(b => b.onclick = () => startDrill(+b.dataset.drill));
    const eq = $("#errQuiz"); if (eq) eq.onclick = () => { newQuiz(open.slice(0, 12).map(x => x.p)); go("quiz"); };
  }

  // Einzeltraining: Steckbrief → 4 Fragen zu genau diesem Präsidenten
  let drill = null;
  function startDrill(n) {
    const p = byN[n];
    const types = shuffle(["num2name", "name2num", "fact", "year", "party", "vp"].filter(t => applicable(p, t))).slice(0, 4);
    drill = { n, step: "learn", qs: types.map(t => makeQuestion(p, t)), i: 0, results: [] };
    go("drill");
  }
  function renderDrill() {
    if (!drill) return go("errors");
    const p = byN[drill.n];
    const conf = confusedWith(p.n);
    const errLink = `<button class="linkish" data-route="errors">← Fehleranalyse</button>`;
    if (drill.step === "learn") {
      const confHtml = conf.length ? `<div class="box mt fb-warn"><span class="eyebrow red">Nicht verwechseln</span>
        <div class="list">${conf.slice(0, 3).map(nm => { const qs = PRESIDENTS.filter(x => x.name === nm); return `
          <div class="pair"><b>${esc(nm)}</b><span class="muted">Nr. ${qs.map(x => x.n).join(" & ")} · ${qs.map(yearsLabel).join(", ")}</span></div>`; }).join("")}
          <div class="pair"><b>${esc(p.name)}</b><span class="muted">Nr. ${p.n} · ${yearsLabel(p)}</span><span class="cnt">← gesucht</span></div></div></div>` : "";
      const prev = byN[p.n - 1], next = byN[p.n + 1];
      view.innerHTML = `
        ${errLink}
        <h2 class="section-title">Einzeltraining</h2>
        <div class="box">${presDetail(p)}
          <div class="neighbors"><span>${prev ? `← Nr. ${prev.n} ${esc(prev.name)}` : ""}</span><span>${next ? `Nr. ${next.n} ${esc(next.name)} →` : ""}</span></div>
        </div>
        ${confHtml}
        <button class="btn navy block mt" id="dGo">Ich hab's mir gemerkt – abfragen (${drill.qs.length})</button>`;
      $("#dGo").onclick = () => { drill.step = "quiz"; renderDrill(); };
      return;
    }
    if (drill.step === "quiz" && drill.i < drill.qs.length) {
      const q = drill.qs[drill.i];
      view.innerHTML = `
        ${errLink}
        <h2 class="section-title">Einzeltraining</h2>
        <div class="q-top"><span>${esc(p.name).toUpperCase()}</span><span>${drill.i + 1}/${drill.qs.length}</span></div>
        <div class="box">
          <div class="qtype">${ERR_LABEL[q.type]}</div>
          <div class="question">${q.html}</div>
          <div class="answers" id="answers">${q.opts.map((o, k) => `<button class="answer" data-k="${k}"><span class="k">${"ABCD"[k]}</span><span>${esc(o.label)}</span></button>`).join("")}</div>
        </div>
        <div id="fb"></div>`;
      $$(".answer", view).forEach(b => b.onclick = () => {
        const k = +b.dataset.k;
        markAnswers(q, k);
        const ok = recordAnswer(q, k); save();
        drill.results.push(ok);
        $("#fb").innerHTML = `<div class="verdict mt" style="font-weight:900;text-transform:uppercase">${ok ? "✓ Richtig" : "✗ Falsch – " + esc(q.opts.find(o => o.ok).label)}</div>
          <button class="btn navy block mt" id="dNext">${drill.i + 1 < drill.qs.length ? "Weiter →" : "Auswertung"}</button>`;
        $("#dNext").onclick = () => { drill.i++; renderDrill(); window.scrollTo({ top: 0 }); };
      });
      return;
    }
    const score = drill.results.filter(Boolean).length;
    if (!drill.saved) { drill.saved = true; state.drill.done++; if (score === drill.qs.length) state.drill.perfect++; save(); checkBadges(); }
    const nextErr = errorList().find(x => x.c.box < 4 && x.p.n !== p.n);
    view.innerHTML = `
      ${errLink}
      <h2 class="section-title">Einzeltraining</h2>
      <div class="box center ${score === drill.qs.length ? "fb-ok" : ""}">
        <span class="eyebrow">${esc(p.name)}</span>
        <div class="result-big">${score}/${drill.qs.length}</div>
        <p style="font-weight:800;font-size:18px;margin:12px 0 0">${score === drill.qs.length ? "Sitzt! Level jetzt " + boxOf(p.n) + "/5" : "Noch nicht ganz – nochmal?"}</p>
      </div>
      <div class="btn-row mt">
        <button class="btn" id="dAgain">↻ Nochmal</button>
        ${nextErr ? `<button class="btn red" id="dNextErr">Nächster Fehler →</button>` : `<button class="btn green" data-route="errors">Fertig</button>`}
      </div>`;
    $("#dAgain").onclick = () => startDrill(p.n);
    const ne = $("#dNextErr"); if (ne) ne.onclick = () => startDrill(nextErr.p.n);
  }

  // ================================================================
  // TRAINING: ORDNEN
  // ================================================================
  const trainSeg = active => `<div class="seg">
      <button data-route="sort" class="${active === "sort" ? "on" : ""}">⇅ Ordnen</button>
      <button data-route="marathon" class="${active === "marathon" ? "on" : ""}">» Marathon</button></div>`;
  // Marathon-Varianten: Durchlauf (Fehler zählen, weiter) oder Kette (Fehler → nächste 3 zeigen → von vorne)
  const maraModeSeg = () => {
    const m = state.settings.maraMode || "run";
    return `<div class="mini-h">Variante</div><div class="chips">
      <button class="chip ${m === "run" ? "on" : ""}" data-mm="run">» Durchlauf</button>
      <button class="chip ${m === "chain" ? "on" : ""}" data-mm="chain">↻ Kette</button></div>`;
  };
  const bindMaraMode = () => $$("[data-mm]", view).forEach(b => b.onclick = () => {
    state.settings.maraMode = b.dataset.mm; save(); renderMarathon();
  });
  let sortGame = null;
  function newSort() {
    const list = pool();
    const size = Math.min(state.settings.sortSize, new Set(list.map(p => p.pid)).size);
    const chosen = [];
    for (const p of shuffle(list)) {
      if (chosen.length >= size) break;
      if (!chosen.some(c => c.pid === p.pid)) chosen.push(p);
    }
    sortGame = { items: shuffle(chosen), placed: [], checked: false };
  }
  function renderSort() {
    if (!sortGame) newSort();
    const g = sortGame;
    const size = g.items.length;
    const correctOrder = [...g.items].sort((a, b) => a.n - b.n);
    view.innerHTML = `
      <h2 class="section-title">Training</h2>
      ${trainSeg("sort")}
      <p class="section-sub">Tippe die Präsidenten in der richtigen Reihenfolge an – vom frühesten zum spätesten.</p>
      <div class="chips">
        ${[4, 5, 7].map(s => `<button data-size="${s}" class="chip ${state.settings.sortSize === s ? "on" : ""}">${s} Namen</button>`).join("")}
      </div>
      ${rangeChips()}
      <div class="slots">
        ${Array.from({ length: size }, (_, i) => {
          const p = g.placed[i];
          let cls = p ? "filled" : "";
          let real = "";
          if (g.checked && p) { const ok = correctOrder[i].n === p.n; cls += ok ? " ok" : " no"; real = `<span class="real">Nr. ${p.n}</span>`; }
          return `<div class="slot ${cls}" ${p && !g.checked ? `data-unplace="${i}"` : ""}><span class="pos">${i + 1}</span><span class="nm">${p ? esc(p.name) : `<span class="muted" style="font-weight:600">frei</span>`}</span>${real}</div>`;
        }).join("")}
      </div>
      <div class="pool" ${g.checked ? 'style="display:none"' : ""}>
        ${g.items.map(p => `<button class="pill ${g.placed.includes(p) ? "used" : ""}" data-place="${p.n}">${esc(p.name)}</button>`).join("")}
      </div>
      <div id="sortFb" class="mt"></div>
      ${g.checked
        ? `<button class="btn navy block" id="newSort">Neue Runde →</button>`
        : `<div class="btn-row"><button class="btn" id="undo" ${g.placed.length ? "" : "disabled"}>↶ Zurück</button><button class="btn gold" id="check" ${g.placed.length === size ? "" : "disabled"}>Prüfen</button></div>`}`;

    $$("[data-place]", view).forEach(b => b.onclick = () => {
      if (g.checked) return;
      const p = byN[+b.dataset.place];
      if (!g.placed.includes(p)) g.placed.push(p);
      renderSort();
    });
    $$("[data-unplace]", view).forEach(s => s.onclick = () => { g.placed.splice(+s.dataset.unplace, 1); renderSort(); });
    $$("[data-size]", view).forEach(b => b.onclick = () => { state.settings.sortSize = +b.dataset.size; save(); newSort(); renderSort(); });
    bindRange(() => { newSort(); renderSort(); });
    const undo = $("#undo"); if (undo) undo.onclick = () => { g.placed.pop(); renderSort(); };
    const check = $("#check"); if (check) check.onclick = () => {
      g.checked = true;
      const ok = g.placed.every((p, i) => p.n === correctOrder[i].n);
      state.sort.played++; if (ok) state.sort.perfect++;
      g.placed.forEach((p, i) => grade(p.n, p.n === correctOrder[i].n));
      renderSort();
      $("#sortFb").innerHTML = `<div class="box ${ok ? "fb-ok" : "fb-warn"}" style="margin-bottom:16px">
        <div style="font-weight:900;text-transform:uppercase">${ok ? "✓ Perfekte Reihenfolge!" : "Richtige Reihenfolge:"}</div>
        ${ok ? "" : `<ol style="margin:8px 0 0;padding-left:22px;line-height:1.6">${correctOrder.map(p => `<li><b>${esc(p.name)}</b> <span class="muted" style="font-family:var(--mono);font-size:13px">Nr. ${p.n} · ${yearsLabel(p)}</span></li>`).join("")}</ol>`}
      </div>`;
    };
    const ns = $("#newSort"); if (ns) ns.onclick = () => { newSort(); renderSort(); };
  }

  // ================================================================
  // TRAINING: MARATHON
  // ================================================================
  const UNIQUE_NAMES = [...new Set(PRESIDENTS.map(p => p.name))];
  const ALIASES = (() => {
    // Alias -> Set von Namen (für Eingabe "Lincoln", "FDR"-frei, ohne Mittelinitialen usw.)
    const map = new Map();
    const add = (k, name) => { if (!k) return; if (!map.has(k)) map.set(k, new Set()); map.get(k).add(name); };
    for (const name of UNIQUE_NAMES) {
      const full = norm(name);
      const toks = full.split(" ");
      add(full, name);
      add(toks.filter(t => t.length > 1).join(" "), name);         // ohne Initialen
      add(toks[toks.length - 1], name);                              // Nachname
      add(toks[0] + " " + toks[toks.length - 1], name);              // Vor- + Nachname
      add(toks.slice(1).join(" "), name);                            // ohne Vorname ("Van Buren")
      add(toks.slice(1).filter(t => t.length > 1).join(" "), name);
    }
    const nick = { "fdr": "Franklin D. Roosevelt", "jfk": "John F. Kennedy", "lbj": "Lyndon B. Johnson", "ike": "Dwight D. Eisenhower",
      "teddy roosevelt": "Theodore Roosevelt", "teddy": "Theodore Roosevelt", "bush senior": "George H. W. Bush", "bush junior": "George W. Bush",
      "w bush": "George W. Bush", "jimmy carter": "Jimmy Carter", "abe lincoln": "Abraham Lincoln", "john q adams": "John Quincy Adams", "jqa": "John Quincy Adams" };
    for (const [k, v] of Object.entries(nick)) add(k, v);
    return map;
  })();
  // Gemeinsame Namenserkennung
  function matchName(raw) {
    const v = norm(raw);
    if (!v) return { empty: true };
    const exact = UNIQUE_NAMES.find(nm => norm(nm) === v);
    const names = exact ? new Set([exact]) : ALIASES.get(v);
    if (names && names.size > 1) return { amb: true };
    return { name: names ? [...names][0] : null };
  }
  function bindSugg(input, sugg, onPick) {
    const draw = () => {
      const v = norm(input.value);
      if (!state.settings.hints || v.length < 3) { sugg.innerHTML = ""; return; }
      const hits = UNIQUE_NAMES.filter(nm => norm(nm).split(" ").some(t => t.startsWith(v)) || norm(nm).startsWith(v)).slice(0, 4);
      sugg.innerHTML = hits.map(h => `<button class="chip" data-s="${esc(h)}">${esc(h)}</button>`).join("");
      $$("[data-s]", sugg).forEach(b => b.onclick = () => onPick(b.dataset.s));
    };
    input.addEventListener("input", draw);
  }
  const wrongMsg = name => name ? `✗ ${name} war Nr. ${PRESIDENTS.filter(x => x.name === name).map(x => x.n).join(" & ")}` : "✗ Nicht erkannt / falsch";
  const shake = input => { input.value = ""; input.classList.remove("shake"); void input.offsetWidth; input.classList.add("shake"); };

  let mara = null;
  function newMarathon() {
    const seq = selNums();
    mara = { key: selKey(), seq, i: 0, errors: 0, misses: 0, hint: 0, triesHere: 0, start: 0, end: 0, gaveUp: false, log: [] };
  }
  function startClock(m) {
    if (!m.start) m.start = Date.now();
    if (!timers.length) timers.push(setInterval(() => { const t = $("#mTime"); if (t) t.textContent = fmtTime(Date.now() - m.start); }, 1000));
  }
  function renderMarathon() {
    if (state.settings.maraMode === "chain") return renderChain();
    clearTimers();
    if (!mara || mara.key !== selKey()) newMarathon();
    const m = mara;
    if (m.end) return renderMarathonResult();
    const total = m.seq.length, done = m.i;
    const p = byN[m.seq[m.i]];
    const hintTxt = m.hint ? p.name.split(" ").map(w => w.slice(0, m.hint) + "·".repeat(Math.max(0, w.length - m.hint))).join(" ") : "";
    const best = state.marathon.best[m.key];
    view.innerHTML = `
      <h2 class="section-title">Training</h2>
      ${trainSeg("marathon")}
      ${maraModeSeg()}
      <p class="section-sub">Durchlauf: Nenne alle Präsidenten der Reihe nach – Fehler werden gezählt. Nachname reicht, wenn er eindeutig ist.</p>
      ${rangeChips(true)}
      <div class="stats" style="margin-top:0">
        <div class="stat"><div class="v" id="mTime">${m.start ? fmtTime(Date.now() - m.start) : "0:00"}</div><div class="l">Zeit</div></div>
        <div class="stat gold"><div class="v">${done}/${total}</div><div class="l">Geschafft</div></div>
        <div class="stat red"><div class="v">${m.errors}</div><div class="l">Fehler</div></div>
      </div>
      ${best ? `<div class="small muted center" style="margin-top:8px;font-family:var(--mono)">Fehlerfrei-Rekord: ${fmtTime(best)}</div>` : ""}
      <div class="box mt">
        <div class="mara-q"><span class="num-badge">${p.n}</span><span>Wer war der <b>${p.n}.</b> Präsident?</span></div>
        ${hintTxt ? `<div class="hint">${esc(hintTxt)}</div>` : ""}
        <form id="mForm" autocomplete="off">
          <input class="search" id="mIn" type="text" placeholder="Name eingeben…" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go">
        </form>
        <div class="sugg" id="sugg"></div>
        <div class="btn-row">
          <button class="btn sm" id="mHint">Tipp</button>
          <button class="btn sm" id="mSkip">Auflösen</button>
          <button class="btn sm ${state.settings.hints ? "gold" : ""}" id="mSug">Vorschläge ${state.settings.hints ? "an" : "aus"}</button>
        </div>
        <button class="btn sm red block mt" id="mQuit">⚑ Aufgeben</button>
      </div>
      ${m.log.length ? `<div class="box mt"><span class="eyebrow">Bisher</span><div class="mlog">${m.log.slice().reverse().map(e =>
        `<span class="mchip ${e.ok ? "" : "miss"}"><b>${e.n}</b> ${esc(byN[e.n].name)}</span>`).join("")}</div></div>` : ""}`;

    const input = $("#mIn");
    bindMaraMode();
    bindSugg(input, $("#sugg"), submit);
    $("#mForm").onsubmit = e => { e.preventDefault(); submit(input.value); };
    $("#mHint").onclick = () => { m.hint = Math.min(m.hint + 1, 12); renderMarathon(); };
    $("#mSkip").onclick = () => advance(false, true);
    $("#mSug").onclick = () => { state.settings.hints = !state.settings.hints; save(); renderMarathon(); };
    $("#mQuit").onclick = () => {
      openSheet(`<span class="eyebrow red">Marathon</span>
        <h3 class="section-title" style="font-size:22px">Wirklich aufgeben?</h3>
        <p class="section-sub">Du hast ${m.i} von ${m.seq.length} geschafft. Der Lauf wird beendet und zählt nicht als abgeschlossen.</p>
        <div class="btn-row"><button class="btn" id="qNo">Weiterlaufen</button><button class="btn red" id="qYes">Aufgeben</button></div>`);
      $("#qNo").onclick = closeSheet;
      $("#qYes").onclick = () => { closeSheet(); m.gaveUp = true; m.end = Date.now(); if (!m.start) m.start = m.end; renderMarathon(); };
    };
    bindRange(() => { newMarathon(); renderMarathon(); });
    setTimeout(() => input.focus(), 50);
    if (m.start) startClock(m);

    function submit(raw) {
      const r = matchName(raw);
      if (r.empty) return;
      startClock(m);
      if (r.amb) { toast("Mehrdeutig – bitte Vornamen ergänzen", 2200); return; }
      if (r.name === p.name) return advance(true);
      m.errors++; m.triesHere++;
      logMiss(p.n, "type", r.name);
      toast(wrongMsg(r.name), 2200);
      shake(input); $("#sugg").innerHTML = "";
      $$(".stat.red .v", view).forEach(x => x.textContent = m.errors);
    }
    function advance(ok, revealed) {
      startClock(m);
      const clean = ok && m.triesHere === 0 && m.hint === 0;
      if (revealed) { m.errors++; m.misses++; logMiss(p.n, "type"); toast(`Nr. ${p.n} war ${p.name}`, 2200); }
      else if (m.hint) m.misses++;
      m.log.push({ n: p.n, ok: clean });
      grade(p.n, clean);
      m.i++; m.hint = 0; m.triesHere = 0;
      if (m.i >= m.seq.length) m.end = Date.now();
      renderMarathon();
    }
  }
  function renderMarathonResult() {
    const m = mara;
    const time = m.end - m.start;
    const perfect = !m.gaveUp && m.errors === 0 && m.misses === 0;
    if (!m.saved) {
      m.saved = true;
      if (!m.gaveUp) {
        state.marathon.finished++;
        if (perfect) {
          state.marathon.perfect++;
          if (!state.marathon.best[m.key] || time < state.marathon.best[m.key]) { state.marathon.best[m.key] = time; m.record = true; }
        }
      }
      save(); checkBadges();
    }
    const missed = m.log.filter(e => !e.ok).map(e => byN[e.n]);
    const rest = m.gaveUp ? m.seq.slice(m.i).map(n => byN[n]) : [];
    const row = p => `<button class="row" data-pres="${p.n}"><span class="num-badge sm">${p.n}</span><span class="info"><div class="nm">${esc(p.name)}</div><div class="yr">${yearsLabel(p)}</div></span></button>`;
    view.innerHTML = `
      <h2 class="section-title">Training</h2>
      ${trainSeg("marathon")}
      <div class="box center">
        <span class="eyebrow ${m.gaveUp ? "red" : ""}">${m.gaveUp ? "Aufgegeben" : "Marathon beendet"}</span>
        <div class="result-big">${m.gaveUp ? `${m.i}/${m.seq.length}` : fmtTime(time)}</div>
        <p style="font-weight:800;font-size:18px;margin:12px 0 0">${m.gaveUp ? `Nach ${fmtTime(time)} · ${m.errors} Fehler` : perfect ? (m.record ? "Fehlerfrei – neuer Rekord!" : "Fehlerfrei! Respekt.") : `${m.errors} Fehler · ${missed.length} nicht auf Anhieb`}</p>
      </div>
      ${missed.length ? `<div class="box"><span class="eyebrow">Üben</span><div class="list">${missed.map(row).join("")}</div></div>` : ""}
      ${rest.length ? `<div class="box"><span class="eyebrow">Noch offen</span><div class="list">${rest.slice(0, 8).map(row).join("")}</div>${rest.length > 8 ? `<p class="note">… und ${rest.length - 8} weitere</p>` : ""}</div>` : ""}
      <button class="btn red block mt" id="maraAgain">Nochmal laufen</button>`;
    $$("[data-pres]", view).forEach(b => b.onclick = () => showPres(+b.dataset.pres));
    $("#maraAgain").onclick = () => { newMarathon(); renderMarathon(); };
  }

  // ================================================================
  // TRAINING: KETTE – so weit wie möglich, bei Lücke 3 zeigen, von vorne
  // ================================================================
  let chain = null;
  function newChain() {
    chain = { key: selKey(), seq: selNums(), i: 0, round: 1, far: 0, reveal: null, done: false, total: 0 };
  }
  function renderChain() {
    clearTimers();
    if (!chain || chain.key !== selKey()) newChain();
    const g = chain;
    if (!state.chain) state.chain = { best: {}, completed: 0 };
    const best = state.chain.best[g.key] || 0;
    const head = `
      <h2 class="section-title">Training</h2>
      ${trainSeg("marathon")}
      ${maraModeSeg()}
      <p class="section-sub">Kette: So weit du kommst. Beim ersten Fehler siehst du die nächsten 3 – dann geht's von vorne los.</p>
      ${rangeChips(true)}
      <div class="stats" style="margin-top:0">
        <div class="stat"><div class="v">${g.round}</div><div class="l">Runde</div></div>
        <div class="stat gold"><div class="v">${g.i}/${g.seq.length}</div><div class="l">Diese Runde</div></div>
        <div class="stat red"><div class="v">${Math.max(best, g.far)}</div><div class="l">Rekord</div></div>
      </div>`;
    const chainSoFar = g.i ? `<div class="box mt"><span class="eyebrow">Deine Kette</span><div class="mlog">${g.seq.slice(0, g.i).map(n =>
      `<span class="mchip"><b>${n}</b> ${esc(byN[n].name)}</span>`).join("")}</div></div>` : "";

    if (g.done) {
      view.innerHTML = head + `
        <div class="box mt center fb-ok">
          <span class="eyebrow">Kette komplett</span>
          <div class="result-big">${g.seq.length}/${g.seq.length}</div>
          <p style="font-weight:800;font-size:18px;margin:12px 0 0">${g.round === 1 ? "Im ersten Anlauf – stark!" : `Geschafft in ${g.round} Runden.`}</p>
        </div>
        <button class="btn red block mt" id="cAgain">Neue Kette</button>`;
      bindMaraMode();
      $("#cAgain").onclick = () => { newChain(); renderChain(); };
      bindRange(() => { newChain(); renderChain(); });
      return;
    }
    if (g.reveal !== null) {
      const next = g.seq.slice(g.reveal, g.reveal + 3).map(n => byN[n]);
      view.innerHTML = head + `
        <div class="box mt fb-warn">
          <span class="eyebrow red">Hier hakt's</span>
          <h3 class="sub-h">Merke dir die nächsten ${next.length}:</h3>
          <div class="list">${next.map((p, k) => `
            <div class="row chain-next ${k === 0 ? "first" : ""}"><span class="num-badge sm">${p.n}</span>
              <span class="info"><div class="nm">${esc(p.name)}</div><div class="yr">${yearsLabel(p)} · ${esc(p.party)}</div></span></div>`).join("")}</div>
        </div>
        <button class="btn navy block mt" id="cRestart">↻ Von vorne beginnen</button>
        ${chainSoFar}`;
      bindMaraMode();
      $("#cRestart").onclick = () => { g.i = 0; g.reveal = null; g.round++; renderChain(); window.scrollTo({ top: 0 }); };
      bindRange(() => { newChain(); renderChain(); });
      return;
    }
    const p = byN[g.seq[g.i]];
    view.innerHTML = head + `
      <div class="box mt">
        <div class="mara-q"><span class="num-badge">${p.n}</span><span>Wer war der <b>${p.n}.</b> Präsident?</span></div>
        <form id="cForm" autocomplete="off">
          <input class="search" id="cIn" type="text" placeholder="Name eingeben…" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go">
        </form>
        <div class="sugg" id="sugg"></div>
        <div class="btn-row">
          <button class="btn sm red" id="cDunno">Weiß nicht</button>
          <button class="btn sm ${state.settings.hints ? "gold" : ""}" id="cSug">Vorschläge ${state.settings.hints ? "an" : "aus"}</button>
        </div>
      </div>
      ${chainSoFar}`;
    const input = $("#cIn");
    bindMaraMode();
    const fail = () => {
      grade(p.n, false);
      g.reveal = g.i;
      renderChain();
    };
    const submit = raw => {
      const r = matchName(raw);
      if (r.empty) return;
      if (r.amb) { toast("Mehrdeutig – bitte Vornamen ergänzen", 2200); return; }
      if (r.name === p.name) {
        if (g.i >= g.far) grade(p.n, true);           // nur neues Terrain zählt für den Lernstand
        g.i++; g.far = Math.max(g.far, g.i);
        if (g.far > (state.chain.best[g.key] || 0)) state.chain.best[g.key] = g.far;
        if (g.i >= g.seq.length) { g.done = true; state.chain.completed++; }
        save(); checkBadges(); renderChain();
        const ni = $("#cIn"); if (ni) ni.focus();
        return;
      }
      toast(wrongMsg(r.name), 2400);
      logMiss(p.n, "type", r.name);
      fail();
    };
    bindSugg(input, $("#sugg"), submit);
    $("#cForm").onsubmit = e => { e.preventDefault(); submit(input.value); };
    $("#cDunno").onclick = () => { logMiss(p.n, "type"); fail(); };
    $("#cSug").onclick = () => { state.settings.hints = !state.settings.hints; save(); renderChain(); };
    bindRange(() => { newChain(); renderChain(); });
    setTimeout(() => input.focus(), 50);
  }

  // ================================================================
  // LEXIKON & ZEITSTRAHL
  // ================================================================
  const lexSeg = active => `<div class="seg">
      <button data-route="lexikon" class="${active === "lexikon" ? "on" : ""}">☰ Liste</button>
      <button data-route="timeline" class="${active === "timeline" ? "on" : ""}">┃ Zeitstrahl</button>
      <button data-route="stats" class="${active === "stats" ? "on" : ""}">${ICON.stats} Statistik</button></div>`;
  let lexQuery = "";
  function renderLexikon() {
    view.innerHTML = `
      <h2 class="section-title">Lexikon</h2>
      ${lexSeg("lexikon")}
      <input class="search" id="q" type="search" placeholder="Name, Nummer, Jahr, Stichwort…" value="${esc(lexQuery)}" autocomplete="off">
      <div class="list" id="lexList"></div>`;
    const draw = () => {
      const q = lexQuery.trim().toLowerCase();
      const match = p => !q || p.name.toLowerCase().includes(q) || String(p.n) === q || p.party.toLowerCase().includes(q) ||
        (/^\d{4}$/.test(q) && +q >= p.from && +q <= (p.to ?? 9999)) || p.facts.some(f => f.toLowerCase().includes(q)) ||
        (VPS[p.n] || []).some(v => v.toLowerCase().includes(q));
      let html = "";
      for (const era of ERAS) {
        const items = PRESIDENTS.filter(p => p.n >= era.a && p.n <= era.b && match(p));
        if (!items.length) continue;
        const ei = ERAS.indexOf(era) + 1;
        html += `<div class="era-sep"><span>${era.label}</span></div>
          <div class="era-act"><span class="muted small">Nr. ${era.a}–${era.b}</span>
            <button class="chip" data-era-go="cards" data-era="e${ei}">▣ Lernen</button>
            <button class="chip" data-era-go="quiz" data-era="e${ei}">? Quiz</button></div>`;
        html += items.map(p => `
          <button class="row" data-pres="${p.n}">
            <span class="num-badge sm">${p.n}</span>
            <span class="info"><div class="nm">${esc(p.name)}</div><div class="yr">${yearsLabel(p)} · ${esc(p.party)}</div></span>
            ${pips(p.n)}
          </button>`).join("");
      }
      $("#lexList").innerHTML = html || `<p class="muted center">Nichts gefunden.</p>`;
      $$("[data-era-go]", view).forEach(b => b.onclick = () => {
        state.settings.eras = [b.dataset.era]; state.settings.weak = false; save();
        if (b.dataset.eraGo === "quiz") quiz = null; else cur = null;
        go(b.dataset.eraGo);
      });
      $$("[data-pres]", view).forEach(b => b.onclick = () => showPres(+b.dataset.pres));
    };
    $("#q").addEventListener("input", e => { lexQuery = e.target.value; draw(); });
    draw();
  }

  function renderTimeline() {
    const nowY = new Date().getFullYear() + new Date().getMonth() / 12;
    const maxDur = 12.2;
    const ev = y => `<div class="tl-ev"><span class="tl-dia"></span><span class="tl-y">${y.y}</span><span class="tl-t">${esc(y.t)}</span></div>`;
    let html = EVENTS.filter(e => e.y < 1789).map(ev).join("");
    let era = -1;
    PRESIDENTS.forEach((p, i) => {
      const e = ERAS.findIndex(x => p.n >= x.a && p.n <= x.b);
      if (e !== era) { era = e; html += `<div class="tl-era"><span>${ERAS[e].label}</span></div>`; }
      const to = p.to ?? nowY;
      const dur = Math.max(0.15, to - p.from);
      html += `
        <button class="tl-p" data-pres="${p.n}">
          <span class="num-badge sm">${p.n}</span>
          <span class="tl-body">
            <span class="tl-name">${esc(p.name)}</span>
            <span class="tl-years">${yearsLabel(p)}</span>
            <span class="tl-bar ${partyClass(p)}" style="width:${Math.min(100, 100 * dur / maxDur).toFixed(1)}%"></span>
          </span>
        </button>`;
      // Ereignis gehört zum letzten Präsidenten, der bis zu diesem Jahr ins Amt kam
      html += EVENTS.filter(x => x.y >= 1789 && PRESIDENTS.filter(q => q.from <= x.y).pop().n === p.n).map(ev).join("");
    });
    view.innerHTML = `
      <h2 class="section-title">Zeitstrahl</h2>
      ${lexSeg("timeline")}
      <p class="section-sub">Balkenlänge = Dauer der Amtszeit. <span class="tag R">R</span> <span class="tag D">D</span> <span class="tag O">andere</span></p>
      <div class="tl">${html}<div class="tl-end">★ heute</div></div>`;
    $$("[data-pres]", view).forEach(b => b.onclick = () => showPres(+b.dataset.pres));
  }


  // ================================================================
  // STATISTIK
  // ================================================================
  let givenMode = false;
  function renderStats() {
    const persons = [...new Map(PRESIDENTS.map(p => [p.pid, p])).values()];   // 45 Personen
    const first = p => givenMode && GIVEN[p.pid] ? GIVEN[p.pid] : p.name.split(" ")[0];
    const last = p => p.name.split(" ").pop() === "Buren" ? "Van Buren" : p.name.split(" ").pop();
    const count = (arr, key) => {
      const m = new Map();
      arr.forEach(x => { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
      return [...m.entries()].map(([k, v]) => ({ k, v, n: v.length })).sort((a, b) => b.n - a.n || a.k.localeCompare(b.k));
    };
    const bars = (rows, opts = {}) => {
      const max = Math.max(...rows.map(r => r.n));
      return `<div class="sbars">${rows.map(r => `
        <div class="sbar">
          <div class="sb-l">${esc(r.k)}</div>
          <div class="sb-track"><div class="sb-fill ${opts.cls ? opts.cls(r) : ""}" style="width:${Math.max(4, 100 * r.n / max)}%"></div></div>
          <div class="sb-v">${opts.fmt ? opts.fmt(r.n) : r.n}</div>
          ${opts.names ? `<div class="sb-names">${r.v.map(p => esc(p.name)).join(" · ")}</div>` : ""}
        </div>`).join("")}</div>`;
    };
    const nowY = new Date().getFullYear() + new Date().getMonth() / 12;
    const dur = p => (p.to ?? nowY) - p.from;
    const partyKey = p => p.party.startsWith("Republican") ? "Republikaner" : p.party.startsWith("Democratic-") ? "Dem.-Rep."
      : p.party.startsWith("Democratic") ? "Demokraten" : p.party.startsWith("National") ? "Nat. Union" : p.party === "Parteilos" ? "Parteilos" : p.party;
    const pcls = r => r.k === "Republikaner" ? "R" : r.k === "Demokraten" ? "D" : "O";

    const firstNames = count(persons, first).filter(r => r.n > 1);
    const lastNames = count(persons, last).filter(r => r.n > 1);
    const parties = count(PRESIDENTS, partyKey);
    const partyYears = parties.map(r => ({ k: r.k, v: r.v, n: Math.round(r.v.reduce((s, p) => s + dur(p), 0)) })).sort((a, b) => b.n - a.n);
    const states = count(persons, p => BIRTHSTATE[p.pid]);
    const topStates = states.filter(r => r.n > 1);
    const oneStates = states.filter(r => r.n === 1).map(r => r.k).sort();
    const ages = PRESIDENTS.map(p => ({ p, a: AGES[p.n] }));
    const avgAge = (ages.reduce((s, x) => s + x.a, 0) / ages.length).toFixed(1);
    const youngest = [...ages].sort((a, b) => a.a - b.a).slice(0, 3);
    const oldest = [...ages].sort((a, b) => b.a - a.a || b.p.n - a.p.n).slice(0, 3);
    const ageBuckets = [["40–49", 40, 49], ["50–59", 50, 59], ["60–69", 60, 69], ["70+", 70, 99]]
      .map(([k, lo, hi]) => ({ k, v: ages.filter(x => x.a >= lo && x.a <= hi).map(x => x.p), n: ages.filter(x => x.a >= lo && x.a <= hi).length }));
    const centuries = [["18. Jh.", 1700], ["19. Jh.", 1800], ["20. Jh.", 1900], ["21. Jh.", 2000]]
      .map(([k, c]) => { const v = PRESIDENTS.filter(p => p.from >= c && p.from < c + 100); return { k, v, n: v.length }; });
    const presNames = new Set(PRESIDENTS.map(p => p.name));
    const vpToPres = [...new Set(Object.values(VPS).flat())].filter(v => presNames.has(v));
    const successors = ["John Tyler", "Millard Fillmore", "Andrew Johnson", "Chester A. Arthur", "Theodore Roosevelt", "Calvin Coolidge", "Harry S. Truman", "Lyndon B. Johnson", "Gerald Ford"];
    const longestName = [...persons].sort((a, b) => b.name.replace(/[^A-Za-z]/g, "").length - a.name.replace(/[^A-Za-z]/g, "").length)[0];
    const letters = count(persons, p => last(p)[0]).slice(0, 5);
    const pChip = p => `<button class="chip" data-pres="${p.n}">${p.n} · ${esc(p.name)}</button>`;
    const kpi = (v, l, cls = "") => `<div class="stat ${cls}"><div class="v">${v}</div><div class="l">${l}</div></div>`;

    view.innerHTML = `
      <h2 class="section-title">Statistik</h2>
      ${lexSeg("stats")}
      <div class="stats" style="margin-top:0">
        ${kpi(TOTAL, "Amtszeiten", "gold")}${kpi(persons.length, "Personen")}${kpi(avgAge, "Ø Alter", "red")}
      </div>

      <section class="box mt">
        <span class="eyebrow">Vornamen</span>
        <h3 class="sub-h">Häufigste Vornamen</h3>
        <div class="seg sm-seg">
          <button data-gm="0" class="${givenMode ? "" : "on"}">Rufname</button>
          <button data-gm="1" class="${givenMode ? "on" : ""}">Taufname</button>
        </div>
        ${bars(firstNames, { names: true })}
        <p class="note">${givenMode ? "Taufnamen: z. B. Jimmy Carter = James, Bill Clinton = William, Calvin Coolidge = John, Woodrow Wilson = Thomas." : "So, wie die Präsidenten bekannt sind. Tippe auf „Taufname“ für die offiziellen Vornamen."}</p>
      </section>

      <section class="box mt">
        <span class="eyebrow">Nachnamen</span>
        <h3 class="sub-h">Doppelte Nachnamen</h3>
        ${bars(lastNames, { names: true })}
        <p class="note">Adams: Vater & Sohn · Bush: Vater & Sohn · Harrison: Großvater & Enkel · Roosevelt: entfernte Cousins (5. Grades) · Johnson: nicht verwandt.</p>
      </section>

      <section class="box mt">
        <span class="eyebrow">Parteien</span>
        <h3 class="sub-h">Amtszeiten nach Partei</h3>
        ${bars(parties, { cls: pcls })}
        <h3 class="sub-h mt">Jahre im Weißen Haus</h3>
        ${bars(partyYears, { cls: pcls, fmt: n => n + " J." })}
      </section>

      <section class="box mt">
        <span class="eyebrow">Alter</span>
        <h3 class="sub-h">Alter bei Amtsantritt</h3>
        ${bars(ageBuckets, { fmt: n => n + "×" })}
        <div class="two mt">
          <div><div class="mini-h">Jüngste</div>${youngest.map(x => `<div class="rec"><b>${x.a}</b> ${esc(x.p.name)}</div>`).join("")}</div>
          <div><div class="mini-h">Älteste</div>${oldest.map(x => `<div class="rec"><b>${x.a}</b> ${esc(x.p.name)}${dup(x.p) ? ` <span class="muted">(${x.p.from})</span>` : ""}</div>`).join("")}</div>
        </div>
        <p class="note">Jüngster gewählter Präsident: John F. Kennedy (43). Theodore Roosevelt (42) rückte nach McKinleys Tod nach.</p>
      </section>

      <section class="box mt">
        <span class="eyebrow">Herkunft</span>
        <h3 class="sub-h">Geburtsstaaten</h3>
        ${bars(topStates, { names: true })}
        <p class="note"><b>Je einer:</b> ${oneStates.join(", ")}. Andrew Jacksons Geburtsort an der Grenze North/South Carolina ist umstritten (hier: South Carolina).</p>
      </section>

      <section class="box mt">
        <span class="eyebrow">Amtszeit</span>
        <h3 class="sub-h">Rekorde</h3>
        <div class="recs">
          <div class="rec-box"><div class="rv">12 J.</div><div class="rl">Längste Amtszeit<br><b>Franklin D. Roosevelt</b></div></div>
          <div class="rec-box"><div class="rv">31 T.</div><div class="rl">Kürzeste Amtszeit<br><b>William Henry Harrison</b></div></div>
          <div class="rec-box"><div class="rv">100</div><div class="rl">Am längsten gelebt<br><b>Jimmy Carter</b></div></div>
          <div class="rec-box"><div class="rv">2</div><div class="rl">Nicht aufeinanderfolgende Amtszeiten<br><b>Cleveland & Trump</b></div></div>
        </div>
        <h3 class="sub-h mt">Amtsantritte pro Jahrhundert</h3>
        ${bars(centuries)}
      </section>

      <section class="box mt">
        <span class="eyebrow">Schicksal</span>
        <h3 class="sub-h">Im Amt gestorben: 8</h3>
        <div class="chipwrap">${[9, 12, 16, 20, 25, 29, 32, 35].map(n => pChip(byN[n])).join("")}</div>
        <p class="note">Davon 4 ermordet: Lincoln, Garfield, McKinley, Kennedy. Einziger Rücktritt: Richard Nixon (1974).</p>
      </section>

      <section class="box mt">
        <span class="eyebrow">Vizepräsidenten</span>
        <h3 class="sub-h">Vom Vize zum Präsidenten: ${vpToPres.length}</h3>
        <div class="chipwrap">${vpToPres.map(v => pChip(PRESIDENTS.find(p => p.name === v))).join("")}</div>
        <p class="note">${successors.length} davon rückten ohne Wahl nach (Tod oder Rücktritt des Präsidenten). Gerald Ford wurde nie gewählt – weder als Vize noch als Präsident.</p>
      </section>

      <section class="box mt">
        <span class="eyebrow">Kurioses</span>
        <h3 class="sub-h">Buchstaben & mehr</h3>
        <div class="mini-h">Häufigste Anfangsbuchstaben (Nachname)</div>
        ${bars(letters, { names: true })}
        <ul class="facts">
          <li>Längster Name: <b>${esc(longestName.name)}</b></li>
          <li>Friedensnobelpreis: 4 Präsidenten – T. Roosevelt, Wilson, Carter, Obama</li>
          <li>Unverheiratet: nur James Buchanan</li>
          <li>Später Oberster Richter: nur William Howard Taft</li>
          <li>Ohne politisches Amt oder Militärlaufbahn zuvor: nur Donald Trump</li>
        </ul>
      </section>`;
    $$("[data-pres]", view).forEach(b => b.onclick = () => showPres(+b.dataset.pres));
    $$("[data-gm]", view).forEach(b => b.onclick = () => { givenMode = b.dataset.gm === "1"; const y = window.scrollY; renderStats(); window.scrollTo(0, y); });
  }

  // ================================================================
  // Router
  // ================================================================
  const routes = { home: renderHome, cards: renderCards, quiz: renderQuiz, sort: renderSort, marathon: renderMarathon, chain: () => { state.settings.maraMode = "chain"; save(); go("marathon"); }, lexikon: renderLexikon, errors: renderErrors, drill: renderDrill, timeline: renderTimeline, stats: renderStats };
  const tabOf = { errors: "home", drill: "home", sort: "sort", marathon: "sort", chain: "sort", lexikon: "lexikon", timeline: "lexikon", stats: "lexikon" };
  function go(route) {
    if (!routes[route]) route = "home";
    clearTimers();
    $$(".tab").forEach(t => t.classList.toggle("on", t.dataset.route === (tabOf[route] || route)));
    closeSheet();
    routes[route]();
    window.scrollTo({ top: 0 });
    if (location.hash !== "#" + route) history.replaceState(null, "", "#" + route);
  }
  document.addEventListener("click", e => {
    const r = e.target.closest("[data-route]");
    if (!r) return;
    e.preventDefault();
    // Tab "Training" merkt sich den zuletzt genutzten Modus
    let route = r.dataset.route;
    if (r.classList.contains("tab") && route === "sort" && lastTrain) route = lastTrain;
    if (r.classList.contains("tab") && route === "lexikon" && lastLex) route = lastLex;
    if (route === "chain") route = "marathon";
    if (route === "sort" || route === "marathon") lastTrain = route;
    if (route === "lexikon" || route === "timeline" || route === "stats") lastLex = route;
    go(route);
  });
  let lastTrain = null, lastLex = null;
  window.addEventListener("hashchange", () => { const r = location.hash.slice(1); if (routes[r]) go(r); });
  go(location.hash.slice(1) || "home");
  checkBadges(migrateBadges);

  // ---------- Gedrückt-Effekt für Touch (iOS zeigt :active sonst kaum) ----------
  (function pressFx() {
    const SEL = ".btn, .mode, .answer, .pill, .row, .pod, .chip, .tile, .tab, .seg button, .medal, .tl-p, .sheet-close, .slot[data-unplace]";
    let el = null, t0 = 0, x0 = 0, y0 = 0;
    const release = () => {
      if (!el) return;
      const e = el; el = null;
      setTimeout(() => e.classList.remove("pressed"), Math.max(0, 130 - (Date.now() - t0)));
    };
    document.addEventListener("pointerdown", ev => {
      const t = ev.target.closest(SEL);
      if (!t || t.disabled) return;
      el = t; t0 = Date.now(); x0 = ev.clientX; y0 = ev.clientY;
      t.classList.add("pressed");
    }, { passive: true });
    document.addEventListener("pointermove", ev => { if (el && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) { el.classList.remove("pressed"); el = null; } }, { passive: true });
    ["pointerup", "pointercancel"].forEach(n => document.addEventListener(n, release, { passive: true }));
    document.addEventListener("touchstart", () => {}, { passive: true });   // aktiviert :active in iOS Safari
  })();

  // ---------- Feste Kopfzeile: Höhe messen ----------
  const topbar = $(".topbar");
  const setHead = () => document.documentElement.style.setProperty("--head-h", topbar.offsetHeight + "px");
  setHead(); window.addEventListener("resize", setHead); window.addEventListener("load", setHead);
  window.addEventListener("orientationchange", () => setTimeout(setHead, 300));
  if (window.ResizeObserver) { try { new ResizeObserver(setHead).observe(topbar, { box: "border-box" }); } catch { new ResizeObserver(setHead).observe(topbar); } }
  setTimeout(setHead, 600);

  // ---------- Intro-Animation (~5 s, Tippen überspringt) ----------
  (function intro() {
    const el = $("#intro");
    if (!el) return;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const T0 = performance.now();
    const C_START = 2550, C_END = 3950, OUT = reduce ? 1200 : 4400, GONE = OUT + 600;
    const num = $("#inNum"), name = $("#inName"), yrs = $("#inYears");
    let raf, done = false, last = 0;
    const tick = now => {
      const t = now - T0;
      if (t >= C_START && !done) {
        const k = Math.min(1, (t - C_START) / (C_END - C_START));
        const e = 1 - Math.pow(1 - k, 3);                 // ease-out: am Ende langsamer
        const n = Math.max(1, Math.min(TOTAL, Math.round(1 + e * (TOTAL - 1))));
        if (n !== last) {
          last = n; const p = byN[n];
          num.textContent = n; name.textContent = p.name; yrs.textContent = yearsLabel(p);
        }
        if (k >= 1) { done = true; $(".in-counter").classList.add("done"); }
      }
      if (t < OUT) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    let finished = false;
    const finish = fast => {
      if (finished) return; finished = true;
      cancelAnimationFrame(raf);
      if (fast) el.style.transitionDuration = ".35s";
      el.classList.add("out");
      setTimeout(() => { el.remove(); document.body.classList.remove("intro-on"); }, fast ? 380 : 620);
    };
    const t1 = setTimeout(() => finish(false), OUT);
    el.addEventListener("click", () => { clearTimeout(t1); finish(true); });
    void GONE;
  })();

  // ---------- Offline (Service Worker) ----------
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
