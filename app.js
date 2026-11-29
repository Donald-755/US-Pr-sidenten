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

  // ---------- Persistenz ----------
  const KEY = "potus-study-v1";
  const defaultState = () => ({
    cards: {},                 // n -> { box: 0..5, ok, no, last }
    quiz: { answered: 0, correct: 0, best: 0, rounds: 0 },
    sort: { played: 0, perfect: 0 },
    marathon: { finished: 0, perfect: 0, best: {} },   // best: rangeId -> ms (nur fehlerfrei)
    streak: { count: 0, last: null, max: 0 },
    badges: {},                // id -> Datum
    settings: { range: "all", cardDir: "num2name", sortSize: 5, hints: true }
  });
  function hydrate(obj) {
    const d = defaultState();
    const s = Object.assign(d, obj || {});
    for (const k of ["quiz", "sort", "marathon", "streak", "settings"]) s[k] = Object.assign(defaultState()[k], (obj || {})[k] || {});
    s.cards = (obj && typeof obj.cards === "object" && obj.cards) || {};
    s.badges = (obj && typeof obj.badges === "object" && obj.badges) || {};
    return s;
  }
  let state;
  try { state = hydrate(JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch { state = defaultState(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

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
  const BADGES = [
    { id: "first", m: "★", name: "Vereidigt", desc: "Die erste Karte gelernt", test: () => reviewed() >= 1 },
    { id: "cards100", m: "100", name: "Fleißig", desc: "100 Karten beantwortet", test: () => reviewed() >= 100 },
    { id: "founders", m: "1–7", name: "Gründerväter", desc: "Nr. 1–7 sicher (Level 4+)", test: () => masteredIn(1, 7) },
    { id: "union", m: "1861", name: "Union bewahrt", desc: "Nr. 15–21 sicher", test: () => masteredIn(15, 21) },
    { id: "coldwar", m: "1947", name: "Kalter Krieger", desc: "Nr. 33–41 sicher", test: () => masteredIn(33, 41) },
    { id: "modern", m: "2000", name: "Moderne Zeiten", desc: "Nr. 42–47 sicher", test: () => masteredIn(42, 47) },
    { id: "half", m: "24", name: "Halbzeit", desc: "24 Präsidenten sicher", test: () => masteredCount() >= 24 },
    { id: "all", m: "47", name: "Commander in Chief", desc: "Alle 47 sicher", test: () => masteredCount() >= TOTAL },
    { id: "quiz10", m: "10/10", name: "Hail to the Chief", desc: "Ein Quiz mit 10/10", test: () => state.quiz.best >= 10 },
    { id: "quiz100", m: "?100", name: "Quizmaster", desc: "100 Quizfragen beantwortet", test: () => state.quiz.answered >= 100 },
    { id: "sort10", m: "⇅10", name: "Chronist", desc: "10 perfekte Ordnen-Runden", test: () => state.sort.perfect >= 10 },
    { id: "mara", m: "M", name: "Marathon", desc: "Einen Marathon beendet", test: () => state.marathon.finished >= 1 },
    { id: "maraP", m: "M★", name: "Fehlerfrei", desc: "Alle 47 im Marathon ohne Fehler", test: () => !!state.marathon.best.all },
    { id: "streak7", m: "7T", name: "Eine Woche", desc: "7-Tage-Serie", test: () => (state.streak.max || 0) >= 7 },
    { id: "streak30", m: "30T", name: "Disziplin", desc: "30-Tage-Serie", test: () => (state.streak.max || 0) >= 30 }
  ];
  function checkBadges() {
    const fresh = BADGES.filter(b => !state.badges[b.id] && b.test());
    if (!fresh.length) return;
    fresh.forEach(b => state.badges[b.id] = today());
    save();
    toast(`★ Abzeichen: ${fresh.map(b => b.name).join(", ")}`, 2800);
  }

  // ---------- Bereich-Filter ----------
  const RANGES = [
    { id: "all", label: "Alle 47", a: 1, b: 47 },
    { id: "r1", label: "1–12", a: 1, b: 12 },
    { id: "r2", label: "13–24", a: 13, b: 24 },
    { id: "r3", label: "25–36", a: 25, b: 36 },
    { id: "r4", label: "37–47", a: 37, b: 47 },
    { id: "weak", label: "★ Schwächen", a: 1, b: 47 }
  ];
  const curRange = (noWeak) => {
    const r = RANGES.find(x => x.id === state.settings.range) || RANGES[0];
    return noWeak && r.id === "weak" ? RANGES[0] : r;
  };
  function pool() {
    const r = curRange();
    let list = PRESIDENTS.filter(p => p.n >= r.a && p.n <= r.b);
    if (r.id === "weak") {
      const weak = list.filter(p => boxOf(p.n) < 4);
      list = weak.length >= 4 ? weak : list;
    }
    return list;
  }
  function rangeChips(noWeak) {
    const active = curRange(noWeak).id;
    return `<div class="chips">${RANGES.filter(r => !(noWeak && r.id === "weak")).map(r =>
      `<button class="chip ${active === r.id ? "on" : ""}" data-range="${r.id}">${r.label}</button>`).join("")}</div>`;
  }
  function bindRange(rerender) {
    $$("[data-range]", view).forEach(b => b.onclick = () => { state.settings.range = b.dataset.range; save(); rerender(); });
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
      <span class="eyebrow">Backup</span>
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
    const pct = Math.round(100 * PRESIDENTS.reduce((s, p) => s + boxOf(p.n), 0) / (TOTAL * 5));
    const streakAlive = state.streak.last === today() || state.streak.last === yesterday();
    const pod = presOfDay();
    const earned = BADGES.filter(b => state.badges[b.id]).length;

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
        <button class="mode" data-route="marathon"><span class="mi">⏱</span><span><div class="mt">Marathon</div><div class="md">Alle 47 der Reihe nach</div></span></button>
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
        <h3 class="section-title" style="font-size:20px">Abzeichen ${earned}/${BADGES.length}</h3>
        <div class="medals">
          ${BADGES.map(b => `<button class="medal ${state.badges[b.id] ? "won" : ""}" data-badge="${b.id}">
            <span class="disc">${b.m}</span><span class="mn">${esc(b.name)}</span></button>`).join("")}
        </div>
      </section>

      <div class="center mt">
        <span class="small muted">Quiz-Runden: ${state.quiz.rounds} · Bestwert: ${state.quiz.best}/10 · Ordnen perfekt: ${state.sort.perfect}/${state.sort.played}${state.marathon.best.all ? ` · Marathon-Rekord: ${fmtTime(state.marathon.best.all)}` : ""}</span>
        <div class="btn-row mt"><button class="btn sm" id="backup">⇩ Backup</button><button class="btn sm" id="reset">Zurücksetzen</button></div>
      </div>`;

    $$("[data-pres]", view).forEach(b => b.onclick = () => showPres(+b.dataset.pres));
    $$("[data-badge]", view).forEach(b => b.onclick = () => {
      const x = BADGES.find(y => y.id === b.dataset.badge);
      toast(state.badges[x.id] ? `${x.name}: ${x.desc} ✓` : `${x.name}: ${x.desc}`, 2400);
    });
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

  function distractors(p, count = 3) {
    const others = PRESIDENTS.filter(x => x.pid !== p.pid);
    const near = shuffle(others.filter(x => Math.abs(x.n - p.n) <= 6));
    const out = [];
    for (const x of [...near, ...shuffle(others)]) {
      if (out.length >= count) break;
      if (!out.some(o => o.pid === x.pid)) out.push(x);
    }
    return out;
  }
  function makeQuestion(p) {
    let t = pick(["num2name", "name2num", "fact", "fact", "next"]);
    if (t === "next" && !byN[p.n + 1]) t = "fact";
    if (t === "num2name") {
      const opts = shuffle([p, ...distractors(p)]);
      return { p, html: `Wer war der <u>${p.n}.</u> Präsident der USA?`, opts: opts.map(o => ({ label: o.name, ok: o.pid === p.pid })) };
    }
    if (t === "name2num") {
      const nums = new Set([p.n]);
      const cand = shuffle(PRESIDENTS.filter(x => x.pid !== p.pid && Math.abs(x.n - p.n) <= 5).map(x => x.n));
      for (const c of cand) { if (nums.size >= 4) break; nums.add(c); }
      while (nums.size < 4) nums.add(1 + Math.floor(Math.random() * TOTAL));
      const extra = dup(p) ? ` <span class="muted" style="font-size:16px">(${years(p)})</span>` : "";
      return { p, html: `Welche Nummer hatte <u>${esc(p.name)}</u>${extra}?`, opts: shuffle([...nums]).map(n => ({ label: `Nr. ${n}`, ok: n === p.n })) };
    }
    if (t === "next") {
      const nx = byN[p.n + 1];
      const opts = shuffle([nx, ...distractors(nx)]);
      return { p: nx, html: `Wer folgte direkt auf <u>${esc(p.name)}</u> (Nr. ${p.n})?`, opts: opts.map(o => ({ label: o.name, ok: o.pid === nx.pid })) };
    }
    const ln = p.name.split(" ").pop();
    const fact = pick(p.facts).split(ln).join("▇▇▇"); // Namen im Fakt verbergen
    const opts = shuffle([p, ...distractors(p)]);
    return { p, html: `Auf welchen Präsidenten trifft das zu?<span class="fact">${esc(fact)}</span>`, opts: opts.map(o => ({ label: o.name, ok: o.pid === p.pid })) };
  }
  function newQuiz() {
    const list = pool();
    const chosen = [];
    let guard = 0;
    while (chosen.length < QLEN && guard++ < 500) {
      const p = weightedPick(list, chosen.length ? chosen[chosen.length - 1].n : undefined);
      if (list.length >= QLEN && chosen.some(c => c.n === p.n)) continue;
      chosen.push(p);
    }
    quiz = { qs: chosen.map(makeQuestion), i: 0, results: [] };
  }
  function renderQuiz() {
    if (!quiz) newQuiz();
    if (quiz.i >= QLEN) return renderQuizResult();
    const q = quiz.qs[quiz.i];
    view.innerHTML = `
      <h2 class="section-title">Quiz</h2>
      ${rangeChips()}
      <div class="q-top">
        <span>FRAGE ${quiz.i + 1}/${QLEN}</span>
        <span class="q-dots">${quiz.qs.map((_, k) => `<i class="${k < quiz.results.length ? (quiz.results[k] ? "ok" : "no") : k === quiz.i ? "cur" : ""}"></i>`).join("")}</span>
      </div>
      <div class="box">
        <div class="question">${q.html}</div>
        <div class="answers" id="answers">
          ${q.opts.map((o, k) => `<button class="answer" data-k="${k}"><span class="k">${"ABCD"[k]}</span><span>${esc(o.label)}</span></button>`).join("")}
        </div>
      </div>
      <div id="fb"></div>`;
    bindRange(() => { newQuiz(); renderQuiz(); });
    $$(".answer", view).forEach(b => b.onclick = () => answer(+b.dataset.k));
  }
  function answer(k) {
    const q = quiz.qs[quiz.i];
    const ok = q.opts[k].ok;
    const wrap = $("#answers");
    wrap.classList.add("locked");
    $$(".answer", wrap).forEach((b, j) => {
      if (q.opts[j].ok) b.classList.add("correct");
      else if (j === k) b.classList.add("wrong");
      else b.classList.add("dim");
    });
    quiz.results.push(ok);
    state.quiz.answered++; if (ok) state.quiz.correct++;
    grade(q.p.n, ok);
    $("#fb").innerHTML = `
      <div class="box feedback ${ok ? "fb-ok" : "fb-no"}">
        <div class="verdict">${ok ? "✓ Richtig!" : "✗ Leider falsch"}</div>
        ${presDetail(q.p, { noLevel: true })}
      </div>
      <button class="btn navy block mt" id="nextQ">${quiz.i + 1 < QLEN ? "Nächste Frage →" : "Ergebnis ansehen"}</button>`;
    $("#nextQ").onclick = () => { quiz.i++; renderQuiz(); window.scrollTo({ top: 0 }); };
    $("#fb").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function renderQuizResult() {
    const score = quiz.results.filter(Boolean).length;
    if (!quiz.saved) {
      state.quiz.rounds++; state.quiz.best = Math.max(state.quiz.best, score); quiz.saved = true; save(); checkBadges();
    }
    const msg = score === 10 ? "Hail to the Chief! Perfekt." : score >= 8 ? "Stark – fast Kabinettsreife." : score >= 5 ? "Solide. Weiter so!" : "Übung macht den Präsidenten.";
    const wrong = quiz.qs.filter((_, i) => !quiz.results[i]).map(q => q.p);
    view.innerHTML = `
      <h2 class="section-title">Ergebnis</h2>
      <div class="box center">
        <span class="eyebrow">Runde abgeschlossen</span>
        <div class="result-big">${score}/${QLEN}</div>
        <p style="font-weight:800;font-size:18px;margin:12px 0 0">${msg}</p>
      </div>
      ${wrong.length ? `<div class="box"><span class="eyebrow">Wiederholen</span><div class="list">${wrong.map(p => `
        <button class="row" data-pres="${p.n}"><span class="num-badge sm">${p.n}</span><span class="info"><div class="nm">${esc(p.name)}</div><div class="yr">${yearsLabel(p)}</div></span></button>`).join("")}</div></div>` : ""}
      <button class="btn red block mt" id="again">Neue Runde</button>`;
    $$("[data-pres]", view).forEach(b => b.onclick = () => showPres(+b.dataset.pres));
    $("#again").onclick = () => { newQuiz(); renderQuiz(); };
  }

  // ================================================================
  // TRAINING: ORDNEN
  // ================================================================
  const trainSeg = active => `<div class="seg">
      <button data-route="sort" class="${active === "sort" ? "on" : ""}">⇅ Ordnen</button>
      <button data-route="marathon" class="${active === "marathon" ? "on" : ""}">⏱ Marathon</button></div>`;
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
  let mara = null;
  function newMarathon() {
    const r = curRange(true);
    mara = { rid: r.id, a: r.a, b: r.b, n: r.a, errors: 0, misses: 0, hint: 0, triesHere: 0, start: 0, end: 0, log: [] };
  }
  function renderMarathon() {
    clearTimers();
    if (!mara || mara.rid !== curRange(true).id) newMarathon();
    const m = mara;
    if (m.end) return renderMarathonResult();
    const total = m.b - m.a + 1, done = m.n - m.a;
    const p = byN[m.n];
    const hintTxt = m.hint ? p.name.split(" ").map(w => w.slice(0, m.hint) + "·".repeat(Math.max(0, w.length - m.hint))).join(" ") : "";
    const best = state.marathon.best[m.rid];
    view.innerHTML = `
      <h2 class="section-title">Training</h2>
      ${trainSeg("marathon")}
      <p class="section-sub">Nenne alle Präsidenten der Reihe nach. Nachname reicht, wenn er eindeutig ist.</p>
      ${rangeChips(true)}
      <div class="stats" style="margin-top:0">
        <div class="stat"><div class="v" id="mTime">${m.start ? fmtTime(Date.now() - m.start) : "0:00"}</div><div class="l">Zeit</div></div>
        <div class="stat gold"><div class="v">${done}/${total}</div><div class="l">Geschafft</div></div>
        <div class="stat red"><div class="v">${m.errors}</div><div class="l">Fehler</div></div>
      </div>
      ${best ? `<div class="small muted center" style="margin-top:8px;font-family:var(--mono)">Fehlerfrei-Rekord: ${fmtTime(best)}</div>` : ""}
      <div class="box mt">
        <div class="mara-q"><span class="num-badge">${m.n}</span><span>Wer war der <b>${m.n}.</b> Präsident?</span></div>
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
      </div>
      ${m.log.length ? `<div class="box mt"><span class="eyebrow">Bisher</span><div class="mlog">${m.log.slice().reverse().map(e =>
        `<span class="mchip ${e.ok ? "" : "miss"}"><b>${e.n}</b> ${esc(byN[e.n].name)}</span>`).join("")}</div></div>` : ""}`;

    const input = $("#mIn");
    const sugg = $("#sugg");
    const drawSugg = () => {
      const v = norm(input.value);
      if (!state.settings.hints || v.length < 3) { sugg.innerHTML = ""; return; }
      const hits = UNIQUE_NAMES.filter(nm => norm(nm).split(" ").some(t => t.startsWith(v)) || norm(nm).startsWith(v)).slice(0, 4);
      sugg.innerHTML = hits.map(h => `<button class="chip" data-s="${esc(h)}">${esc(h)}</button>`).join("");
      $$("[data-s]", sugg).forEach(b => b.onclick = () => submit(b.dataset.s));
    };
    input.addEventListener("input", drawSugg);
    $("#mForm").onsubmit = e => { e.preventDefault(); submit(input.value); };
    $("#mHint").onclick = () => { m.hint = Math.min(m.hint + 1, 12); renderMarathon(); };
    $("#mSkip").onclick = () => advance(false, true);
    $("#mSug").onclick = () => { state.settings.hints = !state.settings.hints; save(); renderMarathon(); };
    bindRange(() => { newMarathon(); renderMarathon(); });
    setTimeout(() => input.focus(), 50);
    if (m.start) timers.push(setInterval(() => { const t = $("#mTime"); if (t) t.textContent = fmtTime(Date.now() - m.start); }, 1000));

    function submit(raw) {
      const v = norm(raw);
      if (!v) return;
      if (!m.start) { m.start = Date.now(); timers.push(setInterval(() => { const t = $("#mTime"); if (t) t.textContent = fmtTime(Date.now() - m.start); }, 1000)); }
      const exact = UNIQUE_NAMES.find(nm => norm(nm) === v);
      const names = exact ? new Set([exact]) : ALIASES.get(v);
      if (names && names.size > 1) { toast("Mehrdeutig – bitte Vornamen ergänzen", 2200); return; }
      const name = names ? [...names][0] : null;
      if (name === p.name) return advance(true);
      m.errors++; m.triesHere++;
      if (name) {
        const others = PRESIDENTS.filter(x => x.name === name).map(x => x.n).join(" & ");
        toast(`✗ ${name} war Nr. ${others}`, 2200);
      } else toast("✗ Nicht erkannt / falsch", 1600);
      input.value = ""; sugg.innerHTML = "";
      input.classList.remove("shake"); void input.offsetWidth; input.classList.add("shake");
      $$(".stat.red .v", view).forEach(x => x.textContent = m.errors);
    }
    function advance(ok, revealed) {
      if (!m.start) m.start = Date.now();
      const clean = ok && m.triesHere === 0 && m.hint === 0;
      if (revealed) { m.errors++; m.misses++; toast(`Nr. ${p.n} war ${p.name}`, 2200); }
      else if (m.hint) m.misses++;
      m.log.push({ n: p.n, ok: clean });
      grade(p.n, clean);
      m.n++; m.hint = 0; m.triesHere = 0;
      if (m.n > m.b) m.end = Date.now();
      renderMarathon();
    }
  }
  function renderMarathonResult() {
    const m = mara;
    const time = m.end - m.start;
    const perfect = m.errors === 0 && m.misses === 0;
    let record = false;
    if (!m.saved) {
      m.saved = true;
      state.marathon.finished++;
      if (perfect) {
        state.marathon.perfect++;
        if (!state.marathon.best[m.rid] || time < state.marathon.best[m.rid]) { state.marathon.best[m.rid] = time; record = true; }
      }
      save(); checkBadges();
      m.record = record;
    }
    const missed = m.log.filter(e => !e.ok).map(e => byN[e.n]);
    view.innerHTML = `
      <h2 class="section-title">Training</h2>
      ${trainSeg("marathon")}
      <div class="box center">
        <span class="eyebrow">Marathon beendet</span>
        <div class="result-big">${fmtTime(time)}</div>
        <p style="font-weight:800;font-size:18px;margin:12px 0 0">${perfect ? (m.record ? "Fehlerfrei – neuer Rekord!" : "Fehlerfrei! Respekt.") : `${m.errors} Fehler · ${missed.length} nicht auf Anhieb`}</p>
      </div>
      ${missed.length ? `<div class="box"><span class="eyebrow">Üben</span><div class="list">${missed.map(p => `
        <button class="row" data-pres="${p.n}"><span class="num-badge sm">${p.n}</span><span class="info"><div class="nm">${esc(p.name)}</div><div class="yr">${yearsLabel(p)}</div></span></button>`).join("")}</div></div>` : ""}
      <button class="btn red block mt" id="maraAgain">Nochmal laufen</button>`;
    $$("[data-pres]", view).forEach(b => b.onclick = () => showPres(+b.dataset.pres));
    $("#maraAgain").onclick = () => { newMarathon(); renderMarathon(); };
  }

  // ================================================================
  // LEXIKON & ZEITSTRAHL
  // ================================================================
  const ERAS = [
    { a: 1, b: 7, label: "Gründerzeit & frühe Republik" },
    { a: 8, b: 15, label: "Vor dem Bürgerkrieg" },
    { a: 16, b: 21, label: "Bürgerkrieg & Reconstruction" },
    { a: 22, b: 27, label: "Gilded Age & Progressive Era" },
    { a: 28, b: 33, label: "Weltkriege & Depression" },
    { a: 34, b: 41, label: "Kalter Krieg" },
    { a: 42, b: 47, label: "Moderne" }
  ];
  const lexSeg = active => `<div class="seg">
      <button data-route="lexikon" class="${active === "lexikon" ? "on" : ""}">☰ Liste</button>
      <button data-route="timeline" class="${active === "timeline" ? "on" : ""}">┃ Zeitstrahl</button></div>`;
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
        html += `<div class="era-sep">${era.label}</div>`;
        html += items.map(p => `
          <button class="row" data-pres="${p.n}">
            <span class="num-badge sm">${p.n}</span>
            <span class="info"><div class="nm">${esc(p.name)}</div><div class="yr">${yearsLabel(p)} · ${esc(p.party)}</div></span>
            ${pips(p.n)}
          </button>`).join("");
      }
      $("#lexList").innerHTML = html || `<p class="muted center">Nichts gefunden.</p>`;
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
  // Router
  // ================================================================
  const routes = { home: renderHome, cards: renderCards, quiz: renderQuiz, sort: renderSort, marathon: renderMarathon, lexikon: renderLexikon, timeline: renderTimeline };
  const tabOf = { sort: "sort", marathon: "sort", lexikon: "lexikon", timeline: "lexikon" };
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
    if (route === "sort" || route === "marathon") lastTrain = route;
    if (route === "lexikon" || route === "timeline") lastLex = route;
    go(route);
  });
  let lastTrain = null, lastLex = null;
  window.addEventListener("hashchange", () => { const r = location.hash.slice(1); if (routes[r]) go(r); });
  go(location.hash.slice(1) || "home");
  checkBadges();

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
