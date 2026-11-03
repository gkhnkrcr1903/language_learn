// Dil Macerası — tek sayfa, bağımlılıksız uygulama
const LANGS = ["es", "de", "it", "fr"];
const state = { lang: load("lang", "es"), mode: "cards", cat: "all", card: null, flipped: false, quiz: null };

// Kelimeleri düz listeye çevir: {id, cat, w, tr, ex, exTr, tip}
const WORDS = {};
for (const code of LANGS) {
  WORDS[code] = [];
  for (const [cat, items] of Object.entries(LANG_DATA[code].cats)) {
    items.forEach(([w, tr, ex, exTr, tip]) => WORDS[code].push({ id: w, cat, w, tr, ex, exTr, tip }));
  }
}

function load(k, d) { try { const v = localStorage.getItem("dm_" + k); return v === null ? d : JSON.parse(v); } catch { return d; } }
function save(k, v) { try { localStorage.setItem("dm_" + k, JSON.stringify(v)); } catch {} }
const boxes = () => load("boxes_" + state.lang, {});
const setBox = (id, n) => { const b = boxes(); b[id] = n; save("boxes_" + state.lang, b); };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LANG_DATA[state.lang].voice;
  u.rate = 0.9;
  speechSynthesis.speak(u);
}
const sayBtn = t => `<button class="say" title="Dinle" data-say="${esc(t)}">🔊</button>`;

const CHEERS = ["Harikasın! 🎉", "Süper! 🚀", "Bravo! 👏", "Tam isabet! 🎯", "Sen bu işi biliyorsun! 😎"];
const OOPS = ["Olsun, bir dahakine! 💪", "Az kaldı! 🙃", "Hata yapmak öğrenmektir 🌱"];
const pick = a => a[Math.floor(Math.random() * a.length)];

function renderLangTabs() {
  document.getElementById("langTabs").innerHTML = LANGS.map(c =>
    `<button data-lang="${c}" class="${c === state.lang ? "active" : ""}">${LANG_DATA[c].flag} <span class="full">${LANG_DATA[c].name}</span></button>`).join("");
}

// --- Oyunlaştırma: XP, unvan, günlük hedef, seri, rozetler (tüm diller ortak) ---
const DAILY_GOAL = 50, XP_PER_LEVEL = 200;
const TITLES = ["Turist 🧳", "Gezgin 🎒", "Kaşif 🧭", "Sohbetçi 💬", "Yerli 🏡", "Dil Ustası 🎓", "Poliglot 🦉", "Efsane 🐉"];
const today = (d = new Date()) => d.toLocaleDateString("sv");
const game = () => load("game", { xp: 0, days: {}, streak: 0, last: "", badges: [], langs: [], bestCombo: 0 });
const knownIn = c => { const b = load("boxes_" + c, {}); return WORDS[c].filter(w => (b[w.id] || 0) >= 3).length; };
const BADGES = [
  ["first", "🌱", "İlk adım", "İlk XP'ni kazan", g => g.xp > 0],
  ["k10", "🧠", "Hafıza", "Bir dilde 10 kelime ezberle", () => LANGS.some(c => knownIn(c) >= 10)],
  ["k50", "📚", "Kelime avcısı", "Bir dilde 50 kelime ezberle", () => LANGS.some(c => knownIn(c) >= 50)],
  ["k250", "🏆", "Sözlük", "Bir dilin 250 kelimesinin hepsini ezberle", () => LANGS.some(c => knownIn(c) >= WORDS[c].length)],
  ["quiz10", "🎯", "Keskin nişancı", "Quiz'den 10/10 al", () => LANGS.some(c => load("best_" + c, 0) >= 10)],
  ["combo10", "⚡", "Kombo kralı", "Quiz'de üst üste 10 doğru", g => g.bestCombo >= 10],
  ["s3", "🔥", "Isınıyoruz", "3 gün üst üste çalış", g => g.streak >= 3],
  ["s7", "🌋", "Durdurulamaz", "7 gün üst üste çalış", g => g.streak >= 7],
  ["goal", "✅", "Hedef tamam", "Günlük hedefe ulaş", g => Object.values(g.days).some(x => x >= DAILY_GOAL)],
  ["poly", "🌍", "Dünya vatandaşı", "4 dilin hepsinde XP kazan", g => LANGS.every(c => g.langs.includes(c))],
  ["lv5", "👑", "Dil ustası", "5. seviyeye ulaş", g => g.xp >= XP_PER_LEVEL * 4]
];

function addXP(n, why) {
  const g = game(), t = today(), y = today(new Date(Date.now() - 864e5));
  const before = Math.floor(g.xp / XP_PER_LEVEL), beforeDay = g.days[t] || 0;
  if (g.last !== t) { g.streak = g.last === y ? g.streak + 1 : 1; g.last = t; }
  g.xp += n; g.days[t] = beforeDay + n;
  if (!g.langs.includes(state.lang)) g.langs.push(state.lang);
  if (state.combo > g.bestCombo) g.bestCombo = state.combo;
  save("game", g);
  floatXP(n);
  if (Math.floor(g.xp / XP_PER_LEVEL) > before) { celebrate(); toast(`🎉 Seviye atladın! Artık <b>${TITLES[Math.min(TITLES.length - 1, before + 1)]}</b>`); }
  else if (beforeDay < DAILY_GOAL && g.days[t] >= DAILY_GOAL) { celebrate(); toast("✅ Günlük hedef tamam! Yarın seriyi sürdür 🔥"); }
  checkBadges();
  renderStats();
}
function checkBadges() {
  const g = game();
  BADGES.forEach(([id, icon, name, desc, test]) => {
    if (!g.badges.includes(id) && test(g)) { g.badges.push(id); save("game", g); setTimeout(() => { celebrate(); toast(`${icon} Yeni rozet: <b>${name}</b>`); }, 600); }
  });
}
function wordOfDay() {
  const all = WORDS[state.lang], seed = [...today()].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  return all[Math.abs(seed) % all.length];
}

function renderStats() {
  const b = boxes(), all = WORDS[state.lang], g = game();
  const known = all.filter(w => (b[w.id] || 0) >= 3).length;
  const pct = Math.round(known / all.length * 100);
  const level = pct < 25 ? "A1 🐣" : pct < 55 ? "A2 🐥" : pct < 85 ? "B1 yolunda 🦅" : "B1 🏆";
  const lv = Math.floor(g.xp / XP_PER_LEVEL), into = g.xp % XP_PER_LEVEL;
  const dayXP = g.days[today()] || 0, goal = Math.min(100, Math.round(dayXP / DAILY_GOAL * 100));
  const streak = g.last === today() || g.last === today(new Date(Date.now() - 864e5)) ? g.streak : 0;
  const wd = wordOfDay();
  document.getElementById("stats").innerHTML = `
    <div class="prog">
      <div class="game">
        <div class="ring" style="--p:${goal}" title="Günlük hedef: ${DAILY_GOAL} XP"><span>${dayXP}<small>/${DAILY_GOAL}</small></span></div>
        <div class="who"><b>${TITLES[Math.min(TITLES.length - 1, lv)]}</b><small>Seviye ${lv + 1} · ${g.xp} XP</small>
          <div class="bar thin"><i style="width:${into / XP_PER_LEVEL * 100}%"></i></div></div>
        <div class="streak ${streak ? "on" : ""}" title="Günlük seri">🔥<b>${streak}</b><small>gün</small></div>
        <button class="sound" data-act="sound" title="Ses efektleri">${load("sound", true) ? "🔔" : "🔕"}</button>
      </div>
      <div class="prog-h"><span>${LANG_DATA[state.lang].name} · <b>${level}</b></span><span class="pct">${known}/${all.length} ezber · rekor ${load("best_" + state.lang, 0)}/10</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="wod">🌟 Günün kelimesi: <b>${esc(wd.w)}</b> ${sayBtn(wd.w)} = ${esc(wd.tr)}</div>
      <div class="badges">${BADGES.map(([id, icon, name, desc]) =>
        `<span class="bd ${g.badges.includes(id) ? "got" : ""}" title="${esc(name)} — ${esc(desc)}">${icon}</span>`).join("")}</div>
    </div>`;
}

// --- Efektler: konfeti, uçan XP, bildirim, ses ---
function toast(html) {
  const t = document.createElement("div");
  t.className = "toast"; t.innerHTML = html; document.body.appendChild(t);
  setTimeout(() => t.classList.add("out"), 2600); setTimeout(() => t.remove(), 3100);
}
function floatXP(n) {
  const f = document.createElement("div");
  f.className = "xpfloat"; f.textContent = `+${n} XP`; document.body.appendChild(f);
  setTimeout(() => f.remove(), 1000);
}
function celebrate() {
  beep([523, 659, 784, 1047]);
  const c = document.createElement("canvas"), ctx = c.getContext("2d");
  c.className = "confetti"; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  const colors = ["#e4572e", "#f59e0b", "#16a34a", "#2563eb", "#7c3aed", "#ec4899"];
  const ps = Array.from({ length: 140 }, () => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * .4,
    vx: (Math.random() - .5) * 4, vy: 2 + Math.random() * 4, r: Math.random() * 6.28, s: 5 + Math.random() * 6, col: pick(colors) }));
  let frames = 0;
  (function tick() {
    ctx.clearRect(0, 0, c.width, c.height);
    ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .05; p.r += .1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.col; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
    if (++frames < 150) requestAnimationFrame(tick); else c.remove();
  })();
}
let audio;
function beep(notes, type = "sine") {
  if (!load("sound", true)) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .09;
      o.type = type; o.frequency.value = f; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .25);
      o.start(t); o.stop(t + .25);
    });
  } catch {}
}
const goodSound = () => beep([660, 880]), badSound = () => beep([220, 180], "triangle");

function catSelect() {
  const cats = Object.keys(LANG_DATA[state.lang].cats);
  return `<select id="catSel"><option value="all">Tüm kategoriler</option>${cats.map(c =>
    `<option ${c === state.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>`;
}
const pool = () => WORDS[state.lang].filter(w => state.cat === "all" || w.cat === state.cat);

// --- Ezber kartları (Leitner kutuları: 0 = yeni/yanlış, 5 = tam ezber) ---
function nextCard() {
  const b = boxes(), p = pool();
  const minBox = Math.min(...p.map(w => b[w.id] || 0));
  // en düşük kutudakiler + biraz rastgelelik (tekrar etkisi)
  const cand = p.filter(w => (b[w.id] || 0) <= minBox + (Math.random() < 0.25 ? 2 : 0));
  let c = pick(cand);
  if (state.card && cand.length > 1) while (c.id === state.card.id) c = pick(cand);
  state.card = c; state.flipped = false;
}

function renderCards() {
  if (!state.card || !pool().includes(state.card)) nextCard();
  const c = state.card, box = boxes()[c.id] || 0;
  return `<div class="toolbar">${catSelect()}<span class="stat">Kutu: <b>${box}</b>/5 ${"⭐".repeat(box)}</span></div>
  <div class="flash" id="flash">
    <div class="cat">${esc(c.cat)}</div>
    <div class="word">${esc(c.w)} ${sayBtn(c.w)}</div>
    ${state.flipped ? `
      <div class="tr">${esc(c.tr)}</div>
      <div class="ex"><div>${esc(c.ex)} ${sayBtn(c.ex)}</div><div class="t">${esc(c.exTr)}</div></div>
      ${c.tip ? `<div class="tip">💡 ${esc(c.tip)}</div>` : ""}` :
      `<div class="hint">Anlamını düşün, sonra karta dokun 👆</div>`}
  </div>
  <div class="btns">${state.flipped ?
    `<button class="btn bad" data-act="again">🔁 Tekrar</button><button class="btn ok" data-act="know">✅ Biliyorum</button>` :
    `<button class="btn acc" data-act="flip">Çevir</button><button class="btn" data-act="skip">Geç ⏭</button>`}</div>`;
}

function cardKnow() {
  const nb = Math.min(5, (boxes()[state.card.id] || 0) + 1);
  setBox(state.card.id, nb); goodSound();
  addXP(nb === 3 ? 15 : 10);
  if (nb === 3) toast(`🧠 <b>${esc(state.card.w)}</b> ezberlendi!`);
  nextCard();
}
function cardAgain() { setBox(state.card.id, 0); addXP(2); nextCard(); }

// --- Liste ---
function renderList() {
  const q = (state.search || "").toLowerCase(), b = boxes();
  const items = pool().filter(w => !q || (w.w + " " + w.tr).toLowerCase().includes(q));
  return `<div class="toolbar">${catSelect()}<input type="search" id="search" placeholder="Ara… (kelime ya da Türkçe)" value="${esc(state.search || "")}"></div>
  <div class="list">${items.map(w => {
    const bx = b[w.id] || 0;
    return `<div class="row"><div class="h"><span><span class="w">${esc(w.w)}</span> ${sayBtn(w.w)} — <span class="m">${esc(w.tr)}</span></span>
    <span class="lv ${bx >= 3 ? "known" : ""}">${bx >= 3 ? "ezber ✓" : "kutu " + bx}</span></div>
    <div>${esc(w.ex)} ${sayBtn(w.ex)}</div><small>${esc(w.exTr)}</small>${w.tip ? `<small>💡 ${esc(w.tip)}</small>` : ""}</div>`;
  }).join("")}</div>`;
}

// --- Quiz: 10 soru, iki yönlü ---
function newQuiz() {
  const p = pool().length >= 4 ? pool() : WORDS[state.lang];
  state.quiz = { qs: shuffle(p).slice(0, 10).map(w => {
    const toTr = Math.random() < 0.5;
    const wrong = shuffle(p.filter(x => x.tr !== w.tr && x.w !== w.w)).slice(0, 3);
    return { w, toTr, opts: shuffle([w, ...wrong]) };
  }), i: 0, score: 0, answered: false };
}
function renderQuiz() {
  if (!state.quiz) newQuiz();
  const z = state.quiz;
  if (z.i >= z.qs.length) {
    if (z.score > load("best_" + state.lang, 0)) save("best_" + state.lang, z.score);
    const msg = z.score >= 9 ? "Efsane! 🏆" : z.score >= 6 ? "Çok iyi! 🌟" : "Kartlara biraz daha çalışalım 📚";
    return `<div class="flash"><div class="word">${z.score}/10</div><div class="tr">${msg}</div></div>
    <div class="btns"><button class="btn acc" data-act="newquiz">Yeni quiz</button></div>`;
  }
  const q = z.qs[z.i];
  return `<div class="toolbar">${catSelect()}<span class="stat">Soru <b>${z.i + 1}</b>/10 · Puan <b>${z.score}</b></span>${state.combo >= 2 ? `<span class="combo">🔥 x${state.combo}</span>` : ""}</div>
  <div class="quiz"><div class="q">${q.toTr ? esc(q.w.w) + " " + sayBtn(q.w.w) : esc(q.w.tr)}</div>
  <div class="opts">${q.opts.map((o, k) => `<button data-opt="${k}">${esc(q.toTr ? o.tr : o.w)}</button>`).join("")}</div>
  <div class="feedback" id="fb"></div></div>`;
}
function answer(k) {
  const z = state.quiz, q = z.qs[z.i];
  if (z.answered) return;
  z.answered = true;
  const ok = q.opts[k] === q.w;
  const btns = document.querySelectorAll(".opts button");
  btns[q.opts.indexOf(q.w)].classList.add("right");
  if (!ok) btns[k].classList.add("wrong");
  if (ok) {
    z.score++; state.combo = (state.combo || 0) + 1; setBox(q.w.id, Math.min(5, (boxes()[q.w.id] || 0) + 1));
    goodSound(); addXP(10 + Math.min(state.combo - 1, 5) * 2);
    if (state.combo % 5 === 0) toast(`⚡ ${state.combo}'li kombo!`);
  } else { state.combo = 0; setBox(q.w.id, 0); badSound(); }
  document.getElementById("fb").innerHTML = (ok ? pick(CHEERS) : pick(OOPS) + ` Doğrusu: ${esc(q.w.w)} = ${esc(q.w.tr)}`) +
    `<div class="ex" style="font-weight:400">${esc(q.w.ex)}<div class="t">${esc(q.w.exTr)}</div></div>`;
  if (ok) speak(q.w.w);
  setTimeout(() => {
    z.i++; z.answered = false;
    if (z.i >= z.qs.length) {
      if (z.score > load("best_" + state.lang, 0)) save("best_" + state.lang, z.score);
      if (z.score === 10) { celebrate(); addXP(30); toast("🎯 Kusursuz! +30 XP bonus"); } else if (z.score >= 8) celebrate();
    }
    render();
  }, ok ? 1400 : 3000);
}

// --- Dersler & diyaloglar ---
// Ders formatı: [seviye, başlık, html, [[soru, [şıklar], doğruIndex, açıklama], ...]]
function renderLessons() {
  const done = load("lessons_" + state.lang, {});
  return LANG_DATA[state.lang].lessons.map(([lv, title, html, test = []], i) =>
    `<details class="lesson" ${i === (state.openLesson ?? 0) ? "open" : ""}><summary><span class="badge ${lv}">${lv}</span>${esc(title)}
      ${done[i] !== undefined ? ` <small>✅ ${done[i]}/${test.length}</small>` : ""}</summary>${html}
    ${test.length ? `<div class="mini"><h4>🧪 Mini test</h4>${test.map(([q, opts], j) =>
      `<div class="mq"><p>${j + 1}. ${esc(q)}</p><div class="opts">${opts.map((o, k) =>
        `<button data-lq="${i}:${j}:${k}">${esc(o)}</button>`).join("")}</div><div class="feedback"></div></div>`).join("")}</div>` : ""}
    </details>`).join("");
}
function lessonAnswer(btn) {
  const [i, j, k] = btn.dataset.lq.split(":").map(Number);
  const box = btn.closest(".mq");
  if (box.dataset.done) return;
  box.dataset.done = "1";
  const [, , , test] = LANG_DATA[state.lang].lessons[i];
  const [, , right, why] = test[j];
  const bs = box.querySelectorAll("button");
  bs[right].classList.add("right");
  if (k !== right) bs[k].classList.add("wrong");
  box.dataset.ok = k === right ? "1" : "";
  if (k === right) { goodSound(); addXP(5); } else badSound();
  box.querySelector(".feedback").textContent = (k === right ? pick(CHEERS) : pick(OOPS)) + (why ? " — " + why : "");
  const all = btn.closest(".mini").querySelectorAll(".mq");
  if ([...all].every(m => m.dataset.done)) {
    const d = load("lessons_" + state.lang, {});
    d[i] = [...all].filter(m => m.dataset.ok).length;
    save("lessons_" + state.lang, d);
    if (d[i] === all.length) { celebrate(); addXP(20); toast("🧪 Mini test tam puan! +20 XP"); }
  }
}
function renderDialogs() {
  return LANG_DATA[state.lang].dialogs.map((d, i) =>
    `<details class="dialog" ${i === 0 ? "open" : ""}><summary>${esc(d.title)}</summary>
    ${d.lines.map(([who, t, tr]) => `<div class="line"><b>${esc(who)}</b><div>${esc(t)} ${sayBtn(t)}<span class="t">${esc(tr)}</span></div></div>`).join("")}</details>`).join("");
}

// Günlük cümleler: [cümle, çeviri, ipucu?] — "ezber modu"nda çeviri gizli, dokununca açılır
function renderPhrases() {
  const hide = load("hidePhrases", false);
  return `<div class="toolbar"><button class="btn ${hide ? "acc" : ""}" data-act="togglePhrases">${hide ? "🙈 Ezber modu açık" : "👀 Ezber modu: çevirileri gizle"}</button></div>
  <div class="list">${LANG_DATA[state.lang].phrases.map(([p, tr, tip], i) =>
    `<div class="row phrase ${hide ? "hidden" : ""}" data-ph="${i}"><div class="h"><span><b>${i + 1}.</b> <span class="w">${esc(p)}</span> ${sayBtn(p)}</span></div>
    <div class="m">${esc(tr)}</div>${tip ? `<small>💡 ${esc(tip)}</small>` : ""}</div>`).join("")}</div>`;
}

// --- Çevirici: MyMemory ücretsiz API (anahtarsız, istek başına ~500 karakter) ---
function renderTranslate() {
  const L = LANG_DATA[state.lang], tr = state.trDir === "tr";
  const from = tr ? "Türkçe" : L.name, to = tr ? L.name : "Türkçe";
  return `<div class="translator">
    <div class="tr-head"><span class="pill">${esc(from)}</span>
      <button class="swap" data-act="swapDir" title="Yönü değiştir">⇄</button><span class="pill">${esc(to)}</span></div>
    <textarea id="trIn" maxlength="500" placeholder="${tr ? "Türkçe bir cümle yaz…" : L.name + " bir cümle yaz… (ör. " + esc(L.phrases[0][0]) + ")"}">${esc(state.trText || "")}</textarea>
    <div class="tr-actions"><small id="trCount">${(state.trText || "").length}/500</small>
      <button class="btn acc" data-act="translate">Çevir ✨</button></div>
    <div id="trOut" class="tr-out">${state.trOut || `<span class="muted">Çeviri burada görünecek.</span>`}</div>
    <small class="muted">Metin çeviri için MyMemory servisine gönderilir. Otomatik çeviri hatalı olabilir; kelime listesindeki örneklerle karşılaştır 😉</small>
  </div>`;
}
async function translate() {
  const text = document.getElementById("trIn").value.trim();
  state.trText = text;
  if (!text) return;
  const code = state.lang, pair = state.trDir === "tr" ? `tr|${code}` : `${code}|tr`;
  const out = document.getElementById("trOut");
  out.innerHTML = `<span class="muted">Çevriliyor… ⏳</span>`;
  try {
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${pair}`).then(r => r.json());
    if (r.responseStatus !== 200) throw new Error(r.responseDetails);
    const res = r.responseData.translatedText, foreign = state.trDir === "tr" ? res : text;
    // Çevrilen cümlede geçen, uygulamadaki kelimeleri göster
    const words = foreign.toLowerCase().split(/[^\p{L}']+/u);
    const ARTICLES = new Set(["el", "la", "los", "las", "der", "die", "das", "il", "lo", "le", "les", "un", "une", "de", "di", "a", "à"]);
    const hits = WORDS[code].filter(w => w.w.toLowerCase().replace(/^l'/, "").split(/[\s/,()…?¿!¡]+/)
      .some(p => p.length > 1 && !ARTICLES.has(p) && words.includes(p)));
    state.trOut = `<div class="tr-res">${esc(res)} ${state.trDir === "tr" ? sayBtn(res) : ""}</div>` +
      (hits.length ? `<div class="tr-hits"><b>Bu cümledeki bildiğin/öğreneceğin kelimeler:</b>${hits.slice(0, 8).map(w =>
        `<span class="chip">${esc(w.w)} = ${esc(w.tr)}</span>`).join("")}</div>` : "");
  } catch (e) {
    state.trOut = `<span class="bad-t">Çeviri şu an yapılamadı (günlük limit dolmuş ya da bağlantı yok). Biraz sonra tekrar dene.</span>`;
  }
  if (state.mode === "translate") out.innerHTML = state.trOut;
}

function render() {
  document.body.dataset.lang = state.lang;
  renderLangTabs(); renderStats();
  document.querySelectorAll("#modeTabs button").forEach(b => b.classList.toggle("active", b.dataset.mode === state.mode));
  const v = { cards: renderCards, list: renderList, quiz: renderQuiz, lessons: renderLessons, dialogs: renderDialogs, phrases: renderPhrases, translate: renderTranslate }[state.mode]();
  document.getElementById("view").innerHTML = v;
}

document.addEventListener("click", e => {
  const ph = e.target.closest(".phrase.hidden");
  if (ph && !e.target.closest("button")) return ph.classList.add("shown");
  const t = e.target.closest("button, #flash");
  if (!t) return;
  if (t.dataset.act === "togglePhrases") { save("hidePhrases", !load("hidePhrases", false)); return render(); }
  if (t.dataset.say !== undefined) { e.stopPropagation(); return speak(t.dataset.say); }
  if (t.dataset.lang) { state.lang = t.dataset.lang; save("lang", state.lang); state.cat = "all"; state.card = null; state.quiz = null; state.trOut = ""; return render(); }
  if (t.dataset.mode) { state.mode = t.dataset.mode; if (state.mode === "quiz") state.quiz = null; render(); return window.scrollTo(0, 0); }
  if (t.dataset.opt !== undefined) return answer(+t.dataset.opt);
  if (t.dataset.lq) return lessonAnswer(t);
  const act = t.id === "flash" ? "flip" : t.dataset.act;
  if (act === "flip") { state.flipped = !state.flipped; if (state.flipped) speak(state.card.w); }
  else if (act === "skip") nextCard();
  else if (act === "know") cardKnow();
  else if (act === "again") cardAgain();
  else if (act === "sound") save("sound", !load("sound", true));
  else if (act === "newquiz") newQuiz();
  else if (act === "translate") return translate();
  else if (act === "swapDir") { state.trDir = state.trDir === "tr" ? "" : "tr"; state.trOut = ""; }
  else return;
  render();
});
document.addEventListener("change", e => {
  if (e.target.id === "catSel") { state.cat = e.target.value; state.card = null; state.quiz = null; render(); }
});
document.addEventListener("input", e => {
  if (e.target.id === "trIn") { state.trText = e.target.value; document.getElementById("trCount").textContent = e.target.value.length + "/500"; return; }
  if (e.target.id === "search") {
    state.search = e.target.value; render();
    const s = document.getElementById("search"); s.focus(); s.setSelectionRange(s.value.length, s.value.length);
  }
});
document.addEventListener("keydown", e => {
  if (e.target.id === "trIn" && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); return translate(); }
  if (state.mode !== "cards" || ["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
  if (e.key === " ") { e.preventDefault(); state.flipped = !state.flipped; render(); }
  else if (state.flipped && e.key === "ArrowRight") { cardKnow(); render(); }
  else if (state.flipped && e.key === "ArrowLeft") { cardAgain(); render(); }
});

render();
