// «Auswertung» (auswertung.html): facets at the top left, five linked views after Voyant —
// 1 Begriffe (list with spelling forms, cloud, key words, comparison A/B), 2 Zeitverlauf, 3 Kontexte (KWIC from the
// letters' data), 4 Umfeld, 5 Schreibformen (shares of the written forms of a word over time and by region).
// Ported from thodel/ssrq_print (site_assets/analysis.js). Data: data/analysis/ (scripts/analysis.py): meta.json,
// docs.json, ix/, tf/, sf/, top/<group|_region_status>.json. A «group» is a partner place × edited or not.
(() => {
const root = document.getElementById("an");
if (!root) return;
const A = "data/analysis/", UPP = "";
// small helpers (in ssrq_print they come from app.js)
const $ = (q) => document.querySelector(q);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const jsonCache = new Map();
const getJSON = (u) => { if (!jsonCache.has(u)) jsonCache.set(u, fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null)); return jsonCache.get(u); };
const volLabel = (v) => { const g = M && M.vols.find((x) => x[0] === v); return g ? g[1].replace(/ · .*/, "") : v; };
// two handles on one track; cb({active, lo, hi}) — the whole range is «no filter»
function dateSlider(host, lo, hi, cb) {
  host.innerHTML = `<div class="an-years"><input type="range" min="${lo}" max="${hi}" step="10" value="${lo}" aria-label="von Jahr">
    <input type="range" min="${lo}" max="${hi}" step="10" value="${hi}" aria-label="bis Jahr"><span class="meta"></span></div>`;
  const [a, b] = host.querySelectorAll("input"), lab = host.querySelector(".meta");
  const fire = (ev) => {
    let x = +a.value, y = +b.value;
    if (x > y) { if (ev && ev.target === a) x = y; else y = x; a.value = x; b.value = y; }
    const active = x > lo || y < hi;
    lab.textContent = active ? `${x}–${Math.min(hi, y + 9)}` : "alle Jahre";
    cb({ active, lo: x, hi: Math.min(hi, y + 9) });
  };
  a.addEventListener("input", fire); b.addEventListener("input", fire);
  lab.textContent = "alle Jahre";
  return true;
}

// ---- spelling: the same rules as ssrq_print/corpus.py (form, norm)
const form = t => t.replace(/ſ/g, "s").toLowerCase().normalize("NFC").replace(/u\u0366/g, "ů").replace(/\u0364/g, "e");
const NORM = [[/[àáâ]/g, "a"], [/[èéê]/g, "e"], [/[ìíî]/g, "i"], [/[òóô]/g, "o"], [/[ùúûůʋ]/g, "u"], [/^i(?=[aeouäöü])/, "j"],
  [/æ/g, "ae"], [/œ/g, "oe"], [/ÿ/g, "y"], [/(?<=[aeiouäöü])h(?=[^aeiouäöü]|$)/g, ""], [/^v(?=[^aeiouäöüy])/, "u"],
  [/(?<=[^aeiouäöü])v(?=[^aeiouäöüy]|$)/g, "u"], [/(?<=[aeiouäöü])u(?=[aeiouäöü])/g, "v"], [/y/g, "i"],
  [/^j(?=[^aeiouäöü])/, "i"], [/(?<=[^aeiouäöü])j(?=[^aeiouäöü]|$)/g, "i"], [/th/g, "t"], [/dt$/, "t"],
  [/([bdfgklmnprtsz])\1+/g, "$1"], [/ů|uo/g, "u"]];
const nrm = f => NORM.reduce((s, [a, b]) => s.replace(a, b), f);
const TOK = /[\p{L}]+(?:['’][\p{L}]+)?/gu;
const key = w => { const k = w.slice(0, 2).toLowerCase().replace(/[^a-z0-9]/g, "_"); return k.length === 2 ? k : k + "_"; };
const STOP_WORDS = ("und der die das den dem des ein eine einen einem eines einer in an uf uff auf von vom zu ze zuo zum zur mit by bi " +
  "so als also oder ald alder aber ouch och auch nit nicht nüt nut wir ir er si sie es sy wie wo was daz dz dass das hie habe haben hand " +
  "hat hatt ist sind sin sie sige sye werden wirt wurde sol sollen solle sollend mag mögen wil all alle aller allen unser unsern iren ire " +
  "sinen sin siner sinem dis disen diser dises der den dem dero deren denen da do dan dann denn wenn wan als nach vor für fur fúr umb um " +
  "durch über uber under unter gen gegen biß bis hin her ietz jetz nun noch wol vil me mer mee kein dhein ain ainen ainem ainer an " +
  "et in de ad cum est quod qui que quae sui suis nos uobis per pro a ab ex non sed uel ac atque sunt esse item eius eis ipse ipsi hoc " +
  "la le les du des en au aux que qui pour par sur ung une son ses leur il ils est sont ce cy dicte dict ledit ladite lesdits " +
  "il lo la li di da del della che per con non sia e o al ai " +
  "sich im ihr ihm ihn ihnen inen innen sein seine seiner seinem seinen uns man bei ob daß dass deß dessen welche welcher welches " +
  "solch solche sölich söllich sollich jeder jede jedes ieder iedes sölle sollend sond sönd söllend mögend wellend wöllend " +
  "nur auch alß als ouch och hinder hinter neben zwüschen zwischen inn uß uss aus usser ausser one ohne sunder sondern dar dar " +
  "darum darumb daruf darauf darvon davon dardurch darin darinn harin herin wider widerumb wan wann ward wurd wurden würde were wäre " +
  "selb selbe selben selber derselb derselbe derselben dieselb dieselben dasselb deheinen deheinem dehein kein keine keinen nicht nichts " +
  "ir iro irer irem iren unß unsre unserer unserm unsers vns vnns unns vnd vnnd unnd dz das dass dhein ainich einich etlich etliche " +
  "damit worden wird wirdt doch wegen ander andere anderen anders alles ales zü zů zue züo mehr daran davon dahin dieweil weil diewil " +
  "sölle solle soll sollte söllent sollent habent hettend hettind hätten hette hatte haben han hand hend sind seind sint gsin gewesen sein sye " +
  "auff vff uber vnder vß vss vnd vf " +
  // the letters' own: pronouns of address and first person
  "ich mir mich min mine minen miner üch uch iuch euch iu iuwer iuver iuwern iuwerm uwer uwern ewer ewern juwer juwern ewr ür ünser").split(" ");
const STOP = new Set(STOP_WORDS.filter(Boolean).map(w => nrm(form(w))));

// ---- state, kept in the URL hash
const S = {coll: "", kt: [], vols: [], y0: null, y1: null, undated: true, parts: ["source"], spell: "norm", stop: true,
           terms: [], m1: "list", dec: null, cmp: null};
// the comparison's side A: a frozen copy of the selection facets (B is always the current selection)
const SNAP = ["coll", "kt", "vols", "y0", "y1", "undated"];
const snap = () => Object.fromEntries(SNAP.map(k => [k, Array.isArray(S[k]) ? S[k].slice() : S[k]]));
const snapStr = a => [a.coll, a.kt.join(";"), a.vols.join(";"), a.y0 == null ? "" : `${a.y0}-${a.y1}`, a.undated ? 1 : 0].join("|");
const snapParse = t => { const [coll, kt, vols, y, u] = t.split("|"), [y0, y1] = y ? y.split("-").map(Number) : [null, null];
  return {coll, kt: kt ? kt.split(";") : [], vols: vols ? vols.split(";") : [], y0, y1, undated: u === "1"}; };
const parseHash = () => {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.has("coll")) S.coll = h.get("coll");
  ["kt", "vols", "parts", "terms"].forEach(k => { if (h.has(k)) S[k] = h.get(k).split(",").filter(Boolean); });
  if (h.has("y")) { const [a, b] = h.get("y").split("-").map(Number); S.y0 = a; S.y1 = b; }
  if (h.has("undated")) S.undated = h.get("undated") === "1";
  if (h.has("spell")) S.spell = h.get("spell");
  if (h.has("stop")) S.stop = h.get("stop") === "1";
  if (h.has("m1")) S.m1 = h.get("m1");
  if (h.has("dec")) S.dec = +h.get("dec");
  if (h.has("a")) S.cmp = snapParse(h.get("a"));
};
const writeHash = () => {
  const h = new URLSearchParams();
  if (S.coll) h.set("coll", S.coll);
  ["kt", "vols", "terms"].forEach(k => S[k].length && h.set(k, S[k].join(",")));
  if (S.parts.join() !== "source") h.set("parts", S.parts.join(","));
  if (S.y0 != null) h.set("y", `${S.y0}-${S.y1}`);
  if (!S.undated) h.set("undated", "0");
  if (S.spell !== "norm") h.set("spell", S.spell);
  if (!S.stop) h.set("stop", "0");
  if (S.m1 !== "list") h.set("m1", S.m1);
  if (S.dec != null) h.set("dec", S.dec);
  if (S.cmp) h.set("a", snapStr(S.cmp));
  history.replaceState(null, "", "#" + h.toString());
};

let M, D, CANTON = {};
const fmt = n => n.toLocaleString("de-CH");
const decYear = d => M.dec0 + 10 * d;

// ---- selection helpers
const selVols = (st = S) => M.vols.map((v, i) => i).filter(i => {
  const [vol, , kt, coll] = M.vols[i];
  return (!st.coll || coll === st.coll) && (!st.kt.length || st.kt.includes(kt)) && (!st.vols.length || st.vols.includes(vol));
});
const decOK = (d, st = S) => d < 0 || d >= M.ndec ? st.undated
  : (st.y0 == null || (decYear(d) + 9 >= st.y0 && decYear(d) <= st.y1));
const yearOK = y => !y ? S.undated : (S.y0 == null || (y >= S.y0 && y <= S.y1));
const partIdx = () => S.parts.map(p => M.parts.indexOf(p)).filter(i => i >= 0);
const tokensIn = (vs, ps, d = null, st = S) => {
  let n = 0;
  for (const v of vs) for (const p of ps) M.tokens[v][p].forEach((c, k) => {
    const dd = k === M.ndec ? -1 : k;
    if ((d == null && decOK(dd, st)) || d === dd) n += c;
  });
  return n;
};

// ---- facets
async function facets() {
  const box = $("#an-facets");
  const cantons = {};
  M.vols.forEach(([vol, lab, kt, coll, n]) => { (cantons[kt] = cantons[kt] || {n: 0, vols: []}).n += n; cantons[kt].vols.push([vol, lab, coll, n]); });
  const kts = Object.keys(cantons).sort((a, b) => (CANTON[a] || a).localeCompare(CANTON[b] || b));
  box.innerHTML = `
    <fieldset><legend>Briefe</legend>${[["", "alle"], ["ed", "ediert"], ["un", "nicht ediert"]].map(([v, t]) =>
      `<label><input type="radio" name="coll" value="${v}"${S.coll === v ? " checked" : ""}> ${t}</label>`).join(" ")}</fieldset>
    <fieldset><legend>Region des Partners</legend><div class="an-list" id="f-kt">${kts.map(k =>
      `<label><input type="checkbox" value="${k}"${S.kt.includes(k) ? " checked" : ""}> ${esc(CANTON[k] || k)} <span class="meta">${fmt(cantons[k].n)}</span></label>`).join("")}</div></fieldset>
    <fieldset><legend>Partnerort</legend><input class="filter" id="f-vq" placeholder="Ort filtern …"><div class="an-list tall" id="f-vol"></div></fieldset>
    <fieldset class="wide"><legend>Zeitraum</legend><svg id="f-hist" viewBox="0 0 220 40" preserveAspectRatio="none"></svg><div class="ctl wide" id="f-years"></div>
      <label><input type="checkbox" id="f-undated"${S.undated ? " checked" : ""}> auch Briefe ohne Jahr</label></fieldset>
    <fieldset><legend>Textteil</legend>${M.parts.map(p => `<label><input type="checkbox" name="part" value="${p}"${S.parts.includes(p) ? " checked" : ""}> ${esc(M.part_de[p])}</label>`).join("")}</fieldset>
    <fieldset><legend>Schreibung</legend><label><input type="radio" name="spell" value="norm"${S.spell === "norm" ? " checked" : ""}> normalisiert</label>
      <label><input type="radio" name="spell" value="print"${S.spell === "print" ? " checked" : ""}> wie geschrieben</label>
      <label><input type="checkbox" id="f-stop"${S.stop ? " checked" : ""}> Funktionswörter ausblenden</label></fieldset>
    <div class="an-summary" id="an-sum"></div>`;
  const drawVols = () => {
    const q = fold($("#f-vq").value);
    $("#f-vol").innerHTML = M.vols.filter(([vol, lab, kt, coll]) => (!S.kt.length || S.kt.includes(kt)) && (!S.coll || coll === S.coll)
        && (!q || fold(lab + " " + vol).includes(q)))
      .map(([vol, lab, , coll, n]) => `<label><input type="checkbox" value="${vol}"${S.vols.includes(vol) ? " checked" : ""}> ${esc(lab)} <span class="meta">${fmt(n)}</span></label>`).join("");
  };
  drawVols();
  $("#f-vq").addEventListener("input", drawVols);
  const yrs = dateSlider($("#f-years"), M.dec0, M.dec0 + 10 * M.ndec - 1, st => {
    S.y0 = st.active ? st.lo : null; S.y1 = st.active ? st.hi : null; changed(); }, "");
  if (S.y0 != null && yrs) {
    const [a, b] = $("#f-years").querySelectorAll("input"); a.value = S.y0; b.value = S.y1; a.dispatchEvent(new Event("input"));
  }
  box.addEventListener("change", ev => {
    const t = ev.target;
    if (t.name === "coll") S.coll = t.value;
    else if (t.closest("#f-kt")) S.kt = [...box.querySelectorAll("#f-kt input:checked")].map(x => x.value);
    else if (t.closest("#f-vol")) S.vols = [...box.querySelectorAll("#f-vol input:checked")].map(x => x.value);
    else if (t.name === "part") S.parts = [...box.querySelectorAll("input[name=part]:checked")].map(x => x.value);
    else if (t.name === "spell") S.spell = t.value;
    else if (t.id === "f-stop") S.stop = t.checked;
    else if (t.id === "f-undated") S.undated = t.checked;
    if (t.name === "coll" || t.closest("#f-kt")) drawVols();
    changed();
  });
}

function summary() {
  const vs = new Set(selVols());
  let n = 0, y0 = 9999, y1 = 0;
  const hist = new Array(M.ndec).fill(0);
  D.forEach(([v, y]) => {
    if (!vs.has(v)) return;
    if (y) { const d = Math.floor((y - M.dec0) / 10); if (d >= 0 && d < M.ndec) hist[d]++; }
    if (!yearOK(y)) return;
    n++; if (y) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  });
  const toks = tokensIn([...vs], partIdx());
  $("#an-sum").innerHTML = `<h3>Auswahl</h3><dl><dt>Briefe</dt><dd>${fmt(n)}</dd><dt>Wörter</dt><dd>${fmt(toks)}</dd>
    <dt>Partnerorte</dt><dd>${new Set([...vs].map((v) => M.vols[v][1].replace(/ · .*/, ""))).size}</dd><dt>Zeitraum</dt><dd>${y1 ? `${y0}–${y1}` : "—"}</dd></dl>`;
  const mx = Math.max(1, ...hist), w = 220 / M.ndec;
  $("#f-hist").innerHTML = hist.map((c, d) => `<rect x="${d * w}" y="${40 - 38 * c / mx}" width="${w * .9}" height="${38 * c / mx}"
    class="${decOK(d) ? "on" : ""}"><title>${decYear(d)}er: ${c} Briefe</title></rect>`).join("");
}

// ---- view 1: Begriffe
async function topCounts(st = S) {
  // the selected volumes' top lists; whole cantons through the summed files
  const vs = selVols(st), sel = new Set(vs), files = [], byGroup = {};
  M.vols.forEach(([vol, , kt, coll], i) => { (byGroup[`_${kt}_${coll}`] = byGroup[`_${kt}_${coll}`] || []).push(i); });
  const done = new Set();
  for (const [g, idx] of Object.entries(byGroup)) {
    if (idx.every(i => sel.has(i))) { files.push(g); idx.forEach(i => done.add(i)); }
  }
  vs.filter(i => !done.has(i)).forEach(i => files.push(M.vols[i][0]));
  const parts = S.parts, cnt = new Map();
  const data = await Promise.all(files.map(f => getJSON(`${A}top/${f}.json`)));
  for (const obj of data) {
    if (!obj) continue;
    for (const p of parts) for (const [w, decs] of obj[p] || []) {
      let c = 0;
      for (const [d, n] of decs) if (decOK(d, st)) c += n;
      if (c) cnt.set(w, (cnt.get(w) || 0) + c);
    }
  }
  return cnt;
}
let ALL = null;
async function allCounts() {
  if (ALL) return ALL;
  const groups = [...new Set(M.vols.map(([, , kt, coll]) => `_${kt}_${coll}`))];
  const data = await Promise.all(groups.map(g => getJSON(`${A}top/${g}.json`)));
  ALL = new Map();
  for (const obj of data) for (const p of S.parts) for (const [w, decs] of (obj || {})[p] || [])
    ALL.set(w, (ALL.get(w) || 0) + decs.reduce((s, [, n]) => s + n, 0));
  return ALL;
}
const ll = (a, b, c, d) => { // log-likelihood: a, b observed in selection / rest; c, d corpus sizes
  const e1 = c * (a + b) / (c + d), e2 = d * (a + b) / (c + d);
  return 2 * ((a ? a * Math.log(a / e1) : 0) + (b ? b * Math.log(b / e2) : 0));
};
async function view1() {
  const body = $("#v1 .body");
  body.innerHTML = '<p class="meta">Lädt …</p>';
  $("#v1").classList.toggle("wide", S.m1 === "cmp");
  if (S.m1 === "cmp") return compare(body);
  const cnt = await topCounts(), total = tokensIn(selVols(), partIdx());
  let rows = [...cnt].filter(([w]) => !(S.stop && STOP.has(w)) && w.length > 1);
  if (S.m1 === "keys") {
    const all = await allCounts(), allTotal = tokensIn(M.vols.map((v, i) => i), partIdx());
    rows = rows.map(([w, c]) => [w, c, ll(c, Math.max(0, (all.get(w) || c) - c), total, Math.max(1, allTotal - total))])
      .filter(([w, c]) => c / total > ((all.get(w) || c) / allTotal)).sort((a, b) => b[2] - a[2]);
  } else rows.sort((a, b) => b[1] - a[1]);
  rows = rows.slice(0, S.m1 === "cloud" ? 120 : 200);
  if (!rows.length) { body.innerHTML = '<p class="meta">Keine Wörter in dieser Auswahl.</p>'; return; }
  const per = c => (c / total * 10000).toFixed(c / total * 10000 < 10 ? 2 : 1);
  if (S.m1 === "cloud") {
    const mx = Math.log(rows[0][1]), mn = Math.log(rows[rows.length - 1][1]);
    const shuffled = rows.slice().sort((a, b) => a[0].localeCompare(b[0]));
    body.innerHTML = `<div class="an-cloud">${shuffled.map(([w, c]) => `<a href="#" data-w="${esc(w)}" title="${fmt(c)} Belege"
      style="font-size:${(0.8 + 1.9 * (Math.log(c) - mn) / Math.max(.01, mx - mn)).toFixed(2)}em">${esc(w)}</a>`).join(" ")}</div>`;
  } else {
    body.innerHTML = `<table class="an-tab"><thead><tr><th>Wort</th><th>Belege</th><th>pro 10'000</th>${S.m1 === "keys" ? "<th>LL</th>" : ""}</tr></thead><tbody>
      ${rows.map(([w, c, g]) => `<tr><td><button class="an-fx" data-fx="${esc(w)}" title="Schreibformen zeigen" aria-expanded="false">▸</button><a href="#" data-w="${esc(w)}">${esc(w)}</a></td><td>${fmt(c)}</td><td>${per(c)}</td>${S.m1 === "keys" ? `<td>${g.toFixed(0)}</td>` : ""}</tr>`).join("")}
      </tbody></table><p class="meta">Normalisierte Formen; ${S.m1 === "keys" ? "Wörter, die in der Auswahl häufiger sind als im ganzen Korpus (Log-Likelihood)" : "die häufigsten Wörter der Auswahl"}. ▸ zeigt die geschriebenen Formen (im ganzen Korpus), ein Klick auf das Wort Zeitverlauf, Kontexte, Umfeld und Schreibformen.</p>`;
  }
}
// ▸ in the list: the printed forms behind a normalised word, with their shares (ix/: the 12 most frequent forms)
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-fx]");
  if (!b || !root.contains(b)) return;
  ev.preventDefault();
  const tr = b.closest("tr"), open = tr.nextElementSibling && tr.nextElementSibling.classList.contains("an-forms");
  if (open) { tr.nextElementSibling.remove(); b.textContent = "▸"; b.setAttribute("aria-expanded", "false"); return; }
  b.textContent = "▾"; b.setAttribute("aria-expanded", "true");
  const ix = await ixEntry(b.dataset.fx), f = ix ? Object.entries(ix.f) : [], n = f.reduce((s, [, c]) => s + c, 0) || 1;
  tr.insertAdjacentHTML("afterend", `<tr class="an-forms"><td colspan="${tr.children.length}">${f.length ? f.map(([x, c]) =>
    `<a href="#" data-pf="${esc(x)}" title="${fmt(c)} Belege; Kontexte in dieser Schreibung">${esc(x)}</a> ${Math.round(100 * c / n) || "<1"} %`).join(" · ")
    : '<span class="meta">keine Angaben</span>'}</td></tr>`);
});

// ---- view 1, mode «Vergleich»: the frozen selection A against the current selection B
async function compare(body) {
  if (!S.cmp) {
    body.innerHTML = `<p>Vergleicht zwei Auswahlen, z. B. die Briefe mit Zürich gegen die mit Lindau, oder vor 1520 gegen nach 1530.</p>
      <ol class="an-steps"><li>Facetten für die erste Auswahl setzen und <button id="v1-a">als A festhalten</button>.</li>
      <li>Facetten für die zweite Auswahl (B) ändern.</li></ol>`;
    return;
  }
  const A = S.cmp, va = selVols(A), vb = selVols(), ps = partIdx();
  const [ca, cb] = await Promise.all([topCounts(A), topCounts()]);
  const ta = tokensIn(va, ps, null, A), tb = tokensIn(vb, ps);
  if (!ta || !tb) { body.innerHTML = `<p class="meta">${!ta ? "A" : "B"} enthält keine Wörter. <a href="#" id="v1-a0">A verwerfen</a></p>`; return; }
  const words = new Set([...ca.keys(), ...cb.keys()]), rows = [];
  for (const w of words) {
    if (w.length < 2 || (S.stop && STOP.has(w))) continue;
    const a = ca.get(w) || 0, b = cb.get(w) || 0;
    if (a + b < 10) continue;
    rows.push({w, a, b, r: Math.log2(((a + .5) / ta) / ((b + .5) / tb)), f: (a + b) / (ta + tb) * 10000, g: ll(a, b, ta, tb)});
  }
  const sig = rows.filter(r => r.g >= 15.13), sideA = sig.filter(r => r.r > 0).sort((x, y) => y.g - x.g),
        sideB = sig.filter(r => r.r < 0).sort((x, y) => y.g - x.g);
  const label = st => { const v = selVols(st);
    const kt = st.kt.length ? st.kt.map(k => CANTON[k] || k).join(", ") : st.vols.length ? `${st.vols.length} Partnergruppen` : "alle Briefe";
    return `${kt}${st.coll ? ` (${st.coll === "ed" ? "ediert" : "nicht ediert"})` : ""}${st.y0 != null ? `, ${st.y0}–${st.y1}` : ""} · ${fmt(tokensIn(v, ps, null, st))} Wörter`; };
  body.innerHTML = `<p class="an-ab"><b class="a">A</b> ${esc(label(A))} <a href="#" id="v1-a0">verwerfen</a> · <a href="#" id="v1-a">aktuelle Auswahl als A</a><br>
    <b class="b">B</b> ${esc(label(S))} <span class="meta">(die Facetten links)</span></p><div id="v1-scatter"></div>
    <div class="an-cols two"><div><h3>typisch für A</h3>${cmpTab(sideA)}</div><div><h3>typisch für B</h3>${cmpTab(sideB)}</div></div>
    <p class="meta">Waagrecht: wie viel häufiger ein Wort in A (rechts) oder B (links) ist, als Zweierlogarithmus des Verhältnisses
    der relativen Häufigkeiten (am Rand: ×64 und mehr, oft Wörter, die nur in einer Auswahl unter den häufigsten sind); senkrecht: Häufigkeit pro 10'000 Wörter in A und B zusammen. Hervorgehoben und in den Listen:
    Unterschiede mit Log-Likelihood ≥ 15,13 (p < 0,0001). Grundlage sind die häufigsten Wörter je Partnerort.</p>`;
  scatter($("#v1-scatter"), rows, sideA.slice(0, 6).concat(sideB.slice(0, 6)));
}
const cmpTab = rs => rs.length ? `<table class="an-tab"><thead><tr><th>Wort</th><th>A</th><th>B</th><th>LL</th></tr></thead><tbody>${rs.slice(0, 40).map(r =>
  `<tr><td><a href="#" data-w="${esc(r.w)}">${esc(r.w)}</a></td><td>${fmt(r.a)}</td><td>${fmt(r.b)}</td><td>${r.g.toFixed(0)}</td></tr>`).join("")}</tbody></table>`
  : '<p class="meta">Keine deutlichen Unterschiede.</p>';
function scatter(host, rows, labelled) {
  if (!host || !window.d3 || !rows.length) return;
  const W = host.clientWidth || 520, H = 340, m = {l: 36, r: 10, t: 14, b: 26};
  // words missing from one side's frequency lists would run off to ×1000: shown at the edge (|log2| ≤ 6, ×64)
  const CAP = 6, rc = r => Math.max(-CAP, Math.min(CAP, r.r)), ext = Math.min(CAP, Math.max(1, d3.max(rows, r => Math.abs(r.r))));
  const x = d3.scaleLinear().domain([-ext, ext]).range([m.l, W - m.r]);
  const y = d3.scaleLog().domain([d3.min(rows, r => r.f), d3.max(rows, r => r.f)]).nice().range([H - m.b, m.t]);
  const svg = d3.select(host).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("class", "an-chart an-scatter");
  svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(7).tickFormat(d => d === 0 ? "0" : `${d > 0 ? "A" : "B"} ×${2 ** Math.abs(d) < 10 ? +(2 ** Math.abs(d)).toFixed(1) : Math.round(2 ** Math.abs(d))}`));
  svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4, "~g"));
  svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", m.t).attr("y2", H - m.b).attr("class", "zero");
  const lab = new Set(labelled.map(r => r.w));
  svg.append("g").selectAll("circle").data(rows).join("circle").attr("cx", r => x(rc(r))).attr("cy", r => y(r.f))
    .attr("r", r => lab.has(r.w) ? 4 : 2.5).attr("class", r => r.g >= 15.13 ? (r.r > 0 ? "a" : "b") : "n")
    .style("cursor", "pointer").on("click", (ev, r) => setTerms([r.w]))
    .append("title").text(r => `${r.w}: A ${fmt(r.a)}, B ${fmt(r.b)} (LL ${r.g.toFixed(0)})`);
  svg.append("g").selectAll("text").data(labelled).join("text").attr("x", r => x(rc(r)) + (r.r > 0 ? -5 : 5)).attr("y", r => y(r.f) - 5)
    .attr("text-anchor", r => r.r > 0 ? "end" : "start").text(r => r.w);
}
document.addEventListener("click", ev => {
  const t = ev.target;
  if (t.id === "v1-a") { ev.preventDefault(); S.cmp = snap(); writeHash(); view1(); }
  else if (t.id === "v1-a0") { ev.preventDefault(); S.cmp = null; writeHash(); view1(); }
  else if (t.closest && t.closest("[data-pf]") && root.contains(t)) {  // a printed form: its contexts in this spelling
    ev.preventDefault(); S.spell = "print"; const r = root.querySelector('input[name=spell][value=print]'); if (r) r.checked = true;
    setTerms([t.closest("[data-pf]").dataset.pf]);
  }
});

// ---- word lookups
async function ixEntry(w) { const sh = await getJSON(`${A}ix/${key(w)}.json`); return sh ? sh[w] : null; }
async function expand(t) { // «zins*» -> the indexed words starting with it (normalised), most frequent first
  const p = nrm(form(t.replace(/\*$/, "")));
  if (!t.endsWith("*")) return [nrm(form(t))];
  const sh = await getJSON(`${A}ix/${key(p)}.json`) || {};
  return Object.entries(sh).filter(([w]) => w.startsWith(p)).sort((a, b) => b[1].n - a[1].n).slice(0, 30).map(([w]) => w);
}
const decode = delta => { let x = 0; return delta.map(d => (x += d)); };

// ---- view 2: Zeitverlauf
async function view2() {
  const body = $("#v2 .body");
  if (!S.terms.length) { body.innerHTML = '<p class="meta">Wörter oben eingeben oder in «Begriffe» anklicken.</p>'; return; }
  body.innerHTML = '<p class="meta">Lädt …</p>';
  const vs = new Set(selVols()), ps = new Set(partIdx()), series = [];
  for (const t of S.terms.slice(0, 6)) {
    const ws = await expand(t), byDec = new Array(M.ndec).fill(0);
    let unit = "tokens";
    for (const w of ws) {
      const tf = (await getJSON(`${A}tf/${key(w)}.json`) || {})[w];
      if (tf) { for (const [v, p, d, c] of tf) if (vs.has(v) && ps.has(p) && d >= 0 && decOK(d)) byDec[d] += c; }
      else {
        const ix = await ixEntry(w);
        if (!ix) continue;
        unit = "pieces";
        for (const i of decode(ix.p)) { const [v, y] = D[i]; if (vs.has(v) && y && yearOK(y)) { const d = Math.floor((y - M.dec0) / 10); if (d >= 0 && d < M.ndec) byDec[d]++; } }
      }
    }
    series.push({t, unit, vals: byDec});
  }
  // relative: per 10'000 words (tokens) or per 100 pieces of the period (pieces, rarer words)
  const piecesDec = new Array(M.ndec).fill(0);
  D.forEach(([v, y]) => { if (vs.has(v) && y) { const d = Math.floor((y - M.dec0) / 10); if (d >= 0 && d < M.ndec) piecesDec[d]++; } });
  const pts = series.map(s => ({t: s.t, unit: s.unit, pts: s.vals.map((c, d) => {
    if (!decOK(d)) return null;
    const base = s.unit === "tokens" ? [...vs].reduce((n, v) => n + [...ps].reduce((m, p) => m + M.tokens[v][p][d], 0), 0) : piecesDec[d];
    // a decade with very little text gives noise (one hit in 300 words): shown from 3000 words / 20 pieces on
    return base >= (s.unit === "tokens" ? 3000 : 20) ? {d, y: decYear(d), c, r: c / base * (s.unit === "tokens" ? 10000 : 100)} : null;
  }).filter(Boolean)}));
  const W = body.clientWidth || 520, H = 240, m = {l: 40, r: 10, t: 10, b: 24};
  const xs = pts.flatMap(s => s.pts.map(p => p.y)), ys = pts.flatMap(s => s.pts.map(p => p.r));
  if (!xs.length) { body.innerHTML = '<p class="meta">Keine datierten Belege in dieser Auswahl.</p>'; return; }
  const x = d3.scaleLinear().domain(d3.extent(xs)).range([m.l, W - m.r]), y = d3.scaleLinear().domain([0, d3.max(ys) || 1]).nice().range([H - m.b, m.t]);
  const col = d3.scaleOrdinal(["#175b5b", "#b5462f", "#3b6fb6", "#8a6d1d", "#6b4c9a", "#2f7d3a"]);
  body.innerHTML = "";
  const svg = d3.select(body).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("class", "an-chart");
  svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(6).tickFormat(d3.format("d")));
  svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5));
  pts.forEach((s, k) => {
    svg.append("path").datum(s.pts).attr("fill", "none").attr("stroke", col(k)).attr("stroke-width", 2)
      .attr("d", d3.line().x(p => x(p.y)).y(p => y(p.r)));
    svg.selectAll(null).data(s.pts).join("circle").attr("cx", p => x(p.y)).attr("cy", p => y(p.r)).attr("r", 3.5).attr("fill", col(k))
      .style("cursor", "pointer").on("click", (ev, p) => { S.dec = S.dec === p.d ? null : p.d; writeHash(); view3(); view4(); })
      .append("title").text(p => `${s.t}: ${p.y}er, ${fmt(p.c)} ${s.unit === "tokens" ? "Belege" : "Briefe"} (${p.r.toFixed(2)} ${s.unit === "tokens" ? "pro 10'000 Wörter" : "pro 100 Briefe"})`);
  });
  body.insertAdjacentHTML("beforeend", `<p class="legend">${pts.map((s, k) => `<span style="color:${col(k)}">■</span> ${esc(s.t)}${s.unit === "pieces" ? " (Briefe pro 100)" : ""}`).join(" ")}
    <span class="meta">pro 10'000 Wörter je Jahrzehnt; ein Klick auf einen Punkt zeigt die Kontexte dieses Jahrzehnts${S.dec != null ? ` — gewählt: ${decYear(S.dec)}er <a href="#" id="v2-clear">aufheben</a>` : ""}</span></p>`);
  const c = $("#v2-clear"); if (c) c.addEventListener("click", ev => { ev.preventDefault(); S.dec = null; writeHash(); view2(); view3(); view4(); });
}

// ---- view 3: Kontexte (KWIC) from the letters' data (data/letters/<id>.json)
const pageCache = new Map();
async function pageParts(id) {
  if (pageCache.has(id)) return pageCache.get(id);
  const pr = getJSON(`data/letters/${id}.json`).then(d => {
    if (!d) return {};
    const join = t => t.replace(/(\p{L})[-‑¬=⸗]\s*\n\s*(?=[a-zäöüſß])/gu, "$1").replace(/\s+/g, " ").trim();
    const src = d.pages.map(p => p.text || ((p.readings || {}).joint || {}).text || "").join("\n");
    const reg = d.regest || ((d.auto_regest || {}).regest || "");
    return {source: join(src), regest: join(reg)};
  });
  pageCache.set(id, pr);
  return pr;
}
let KW = [];  // the current contexts: {w, left, hit, right, i (piece), part}
async function view3() {
  const body = $("#v3 .body");
  KW = [];
  if (!S.terms.length) { body.innerHTML = '<p class="meta">Noch kein Wort gewählt.</p>'; $("#v3-tools").innerHTML = ""; return; }
  const vs = new Set(selVols()), want = new Set(S.parts);
  const targets = new Set(), pieces = new Set();
  let total = 0;
  for (const t of S.terms.slice(0, 6)) for (const w of await expand(t)) {
    const ix = await ixEntry(w);
    if (!ix) continue;
    targets.add(w);
    total += ix.n;
    for (const i of decode(ix.p)) {
      const [v, y] = D[i];
      if (!vs.has(v) || !yearOK(y)) continue;
      if (S.dec != null && !(y && Math.floor((y - M.dec0) / 10) === S.dec)) continue;
      pieces.add(i);
    }
  }
  const printForms = new Set(S.spell === "print" ? S.terms.filter(t => !t.endsWith("*")).map(t => form(t)) : []);
  const all = [...pieces].sort((a, b) => (D[a][1] || 9999) - (D[b][1] || 9999));
  const MAXP = 150, pick = all.length <= MAXP ? all : Array.from({length: MAXP}, (_, k) => all[Math.round(k * (all.length - 1) / (MAXP - 1))]);
  body.innerHTML = `<p class="meta">Lädt ${pick.length} von ${fmt(all.length)} Briefen …</p>`;
  const queue = pick.slice(), workers = Array.from({length: 6}, async () => {
    while (queue.length) {
      const i = queue.shift(), parts = await pageParts(D[i][2]);
      for (const [part, txt] of Object.entries(parts)) {
        if (!want.has(part)) continue;
        const toks = [...txt.matchAll(TOK)];
        toks.forEach((m, k) => {
          const f = form(m[0]);
          const hit = printForms.size ? printForms.has(f) : targets.has(nrm(f));
          if (!hit) return;
          const a = toks[Math.max(0, k - 8)].index, b = toks[Math.min(toks.length - 1, k + 8)];
          KW.push({i, part, w: nrm(f), left: txt.slice(a, m.index), hit: m[0], right: txt.slice(m.index + m[0].length, b.index + b[0].length),
                   lctx: toks.slice(Math.max(0, k - 5), k).map(x => nrm(form(x[0]))), rctx: toks.slice(k + 1, k + 6).map(x => nrm(form(x[0])))});
        });
      }
    }
  });
  await Promise.all(workers);
  drawKwic(all.length, pick.length);
  view4();
}
let kwSort = "date";
function drawKwic(nAll, nLoaded) {
  const body = $("#v3 .body");
  const sorters = {date: (a, b) => (D[a.i][1] || 9999) - (D[b.i][1] || 9999), vol: (a, b) => M.vols[D[a.i][0]][1].localeCompare(M.vols[D[b.i][0]][1]),
    left: (a, b) => a.left.split(" ").reverse().join(" ").toLowerCase().localeCompare(b.left.split(" ").reverse().join(" ").toLowerCase()),
    right: (a, b) => a.right.toLowerCase().localeCompare(b.right.toLowerCase())};
  const rows = KW.slice().sort(sorters[kwSort]);
  $("#v3-tools").innerHTML = `Sortieren: ${[["date", "Datum"], ["vol", "Partner"], ["left", "links"], ["right", "rechts"]].map(([k, t]) =>
    `<a href="#" data-sort="${k}" class="${kwSort === k ? "on" : ""}">${t}</a>`).join(" ")} · <a href="#" id="v3-csv">CSV</a>`;
  if (!rows.length) { body.innerHTML = `<p class="meta">Keine Fundstellen in den geladenen Briefen (${nLoaded} von ${fmt(nAll)}) und Textteilen.</p>`; return; }
  body.innerHTML = `<p class="meta">${fmt(rows.length)} Fundstellen in ${nLoaded} von ${fmt(nAll)} Briefen${nLoaded < nAll ? " (gleichmässig über die Zeit ausgewählt)" : ""}${S.dec != null ? `, nur ${decYear(S.dec)}er` : ""}.</p>
    <div class="an-kwic"><table><tbody>${rows.slice(0, 600).map(r => {
      const [v, y, path] = D[r.i];
      return `<tr><td class="l">${esc(r.left)}</td><td class="k">${esc(r.hit)}</td><td class="r">${esc(r.right)}</td>
        <td class="src"><a href="index.html#/letter/${esc(path)}" target="_blank">Nr. ${esc(+(/(\d+)$/.exec(path) || [0, path])[1])}</a> ${esc(volLabel(M.vols[v][0]))} ${y || ""}${r.part !== "source" ? ` <span class="meta">${esc(M.part_de[r.part])}</span>` : ""}</td></tr>`;
    }).join("")}</tbody></table></div>`;
}
$("#v3-tools") && document.addEventListener("click", ev => {
  const s = ev.target.closest("[data-sort]");
  if (s) { ev.preventDefault(); kwSort = s.dataset.sort; drawKwic(KW.length, KW.length); }
  if (ev.target.id === "v3-csv") {
    ev.preventDefault();
    const q = x => `"${String(x).replace(/"/g, '""')}"`;
    const csv = ["Partner;Brief;Jahr;Textteil;links;Wort;rechts"].concat(KW.map(r => {
      const [v, y, path] = D[r.i];
      return [M.vols[v][1], path, y || "", M.part_de[r.part], r.left, r.hit, r.right].map(q).join(";");
    })).join("\n");
    const a = Object.assign(document.createElement("a"), {href: URL.createObjectURL(new Blob(["﻿" + csv], {type: "text/csv"})),
      download: `kontexte_${S.terms.join("_").replace(/[^\w]+/g, "_")}.csv`});
    a.click();
  }
});

// ---- view 4: Umfeld — collocates (± 5 words) and register entries named in the letters with hits
let REG = null;
async function regIndex() {  // letter id -> register entries it names (edition tags and automatic ones)
  if (REG) return REG;
  const r = await getJSON("data/registers.json") || {};
  REG = {byLetter: new Map(), entries: r};
  for (const [ref, e] of Object.entries(r)) for (const [lid] of [...(e.occ || []), ...(e.occ_auto || [])]) {
    if (!REG.byLetter.has(lid)) REG.byLetter.set(lid, new Set());
    REG.byLetter.get(lid).add(ref);
  }
  return REG;
}
async function view4() {
  const body = $("#v4 .body");
  if (!KW.length) { body.innerHTML = '<p class="meta">Erscheint, sobald Kontexte geladen sind.</p>'; return; }
  const all = await allCounts(), N = [...all.values()].reduce((a, b) => a + b, 0) || 1;
  const col = new Map(), targets = new Set(KW.map(r => r.w));
  let win = 0;
  KW.forEach(r => [...r.lctx, ...r.rctx].forEach(w => {
    win++;
    if (targets.has(w) || w.length < 2 || (S.stop && STOP.has(w))) return;
    col.set(w, (col.get(w) || 0) + 1);
  }));
  const scored = [...col].filter(([, c]) => c >= 2).map(([w, c]) => {
    const p = (all.get(w) || 1) / N, e = win * p;
    return [w, c, ll(c, Math.max(0, (all.get(w) || 1) - c), win, N), c / e];
  }).filter(r => r[3] > 1).sort((a, b) => b[2] - a[2]).slice(0, 25);
  // register entries named in the letters with hits
  const R = await regIndex(), ent = new Map();
  [...new Set(KW.map(r => r.i))].forEach(i => (R.byLetter.get(D[i][2]) || []).forEach(c => ent.set(c, (ent.get(c) || 0) + 1)));
  const topEnt = [...ent].sort((a, b) => b[1] - a[1]).slice(0, 18);
  const labels = topEnt.map(([c]) => (R.entries[c] || {}).name || null);
  const kindOf = c => ({person: "person", place: "place", org: "org"}[(R.entries[c] || {}).kind] || "org");
  body.innerHTML = `<div class="an-cols"><div><h3>Wörter in der Nähe <span class="meta">(± 5 Wörter)</span></h3>
      ${scored.length ? `<table class="an-tab"><thead><tr><th>Wort</th><th>gemeinsam</th><th>LL</th></tr></thead><tbody>${scored.map(([w, c, g]) =>
        `<tr><td><a href="#" data-w="${esc(w)}">${esc(w)}</a></td><td>${c}</td><td>${g.toFixed(0)}</td></tr>`).join("")}</tbody></table>` : '<p class="meta">Zu wenige Fundstellen.</p>'}</div>
    <div><h3>Registereinträge in denselben Briefen</h3>${topEnt.length ? `<ul class="an-ent">${topEnt.map(([c, n], k) => labels[k] ?
      `<li class="${kindOf(c)}"><a href="index.html#/entry/${encodeURIComponent(c)}">${esc(labels[k])}</a> <span class="meta">${n} Briefe</span></li>` : "").join("")}</ul>` : '<p class="meta">Keine Registereinträge.</p>'}</div>
    <div><h3>Netz</h3><div id="v4-net"></div></div></div>`;
  network(scored.slice(0, 12), topEnt.slice(0, 8).map(([c, n], k) => [c, labels[k], n]).filter(x => x[1]));
}
function network(words, ents) {
  const host = $("#v4-net"); if (!host || !window.d3) return;
  const W = host.clientWidth || 320, H = 260;
  const center = {id: "_", label: S.terms.join(", "), kind: "term"};
  const nodes = [center, ...words.map(([w, c]) => ({id: "w:" + w, label: w, kind: "word", n: c})),
                 ...ents.map(([c, l, n]) => ({id: c, label: l, kind: "entry", n}))];
  const links = nodes.slice(1).map(n => ({source: "_", target: n.id, v: n.n}));
  const svg = d3.select(host).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("class", "an-net");
  const sim = d3.forceSimulation(nodes).force("link", d3.forceLink(links).id(d => d.id).distance(70))
    .force("charge", d3.forceManyBody().strength(-120)).force("center", d3.forceCenter(W / 2, H / 2)).force("collide", d3.forceCollide(18));
  const l = svg.append("g").selectAll("line").data(links).join("line").attr("class", "lk");
  const g = svg.append("g").selectAll("g").data(nodes).join("g").attr("class", d => "nd " + d.kind);
  g.append("circle").attr("r", d => d.kind === "term" ? 9 : 4 + Math.sqrt(d.n || 1));
  g.append("text").attr("dx", 8).attr("dy", 4).text(d => d.label.length > 24 ? d.label.slice(0, 23) + "…" : d.label);
  g.style("cursor", "pointer").on("click", (ev, d) => {
    if (d.kind === "word") setTerms([d.label]);
    else if (d.kind === "entry") window.open(`index.html#/entry/${encodeURIComponent(d.id)}`, "_blank");
  });
  sim.on("tick", () => {
    l.attr("x1", d => d.source.x).attr("y1", d => d.source.y).attr("x2", d => d.target.x).attr("y2", d => d.target.y);
    g.attr("transform", d => `translate(${Math.max(10, Math.min(W - 10, d.x))},${Math.max(10, Math.min(H - 10, d.y))})`);
  });
}

// ---- view 5: Schreibformen — shares of a word's printed forms per decade (stacked area) and per canton (bars)
async function view5() {
  const body = $("#v5 .body");
  if (!body) return;
  if (!S.terms.length) { body.innerHTML = '<p class="meta">Zeigt für ein Wort, wie es geschrieben wird: im Zeitverlauf und nach Region des Partners.</p>'; return; }
  const w = (await expand(S.terms[0]))[0] || nrm(form(S.terms[0]));
  const sf = ((await getJSON(`${A}sf/${key(w)}.json`)) || {})[w];
  if (!sf) { body.innerHTML = `<p class="meta">Für «${esc(w)}» gibt es keine Übersicht der Schreibformen: Sie steht für Wörter mit mindestens ${fmt(M.min_sf || 100)} Belegen und mehreren geschriebenen Formen.</p>`; return; }
  const vs = new Set(selVols()), ps = new Set(partIdx()), forms = Object.keys(sf);
  const byDec = Array.from({length: M.ndec}, () => Object.fromEntries(forms.map(f => [f, 0])));
  const byKt = {};
  for (const f of forms) for (const [v, p, d, c] of sf[f]) {
    if (!vs.has(v) || !ps.has(p) || !decOK(d)) continue;
    if (d >= 0 && d < M.ndec) byDec[d][f] += c;
    const kt = M.vols[v][2]; (byKt[kt] = byKt[kt] || Object.fromEntries(forms.map(g => [g, 0])))[f] += c;
  }
  const sum = o => forms.reduce((n, f) => n + o[f], 0);
  const decs = byDec.map((o, d) => ({d, y: decYear(d), n: sum(o), ...o})).filter(o => o.n >= 10);
  const kts = Object.entries(byKt).map(([k, o]) => ({k, n: sum(o), ...o})).filter(o => o.n >= 10).sort((a, b) => b.n - a.n);
  if (!decs.length && !kts.length) { body.innerHTML = `<p class="meta">«${esc(w)}» kommt in dieser Auswahl zu selten vor.</p>`; return; }
  const col = d3.scaleOrdinal(forms, ["#175b5b", "#b5462f", "#3b6fb6", "#8a6d1d", "#6b4c9a", "#2f7d3a", "#9a4c6b", "#5c5c5c"]);
  body.innerHTML = `<p class="legend">«${esc(w)}»: ${forms.map(f => `<a href="#" data-pf="${esc(f)}" title="Kontexte in dieser Schreibung"><span style="color:${col(f)}">■</span> ${esc(f)}</a>`).join(" ")}</p>
    <div class="an-cols two"><div><h3>Im Zeitverlauf <span class="meta">(Anteile je Jahrzehnt)</span></h3><div id="v5-time"></div></div>
    <div><h3>Nach Region des Partners <span class="meta">(Anteile)</span></h3><div id="v5-kt"></div></div></div>
    <p class="meta">Geschriebene Formen mit mindestens 1 % der Belege; Jahrzehnte und Regionen mit mindestens 10 Belegen. Seltene
    Formen sind oft Lesefehler der Maschinen. Ein Klick auf eine Form zeigt ihre Kontexte.</p>`;
  const share = o => Object.fromEntries(forms.map(f => [f, o[f] / o.n]));
  if (decs.length > 1) {
    const host = $("#v5-time"), W = host.clientWidth || 420, H = 220, m = {l: 34, r: 8, t: 8, b: 24};
    const x = d3.scaleLinear().domain(d3.extent(decs, o => o.y)).range([m.l, W - m.r]), y = d3.scaleLinear().range([H - m.b, m.t]);
    const st = d3.stack().keys(forms)(decs.map(o => ({y: o.y, n: o.n, ...share(o)})));
    const svg = d3.select(host).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("class", "an-chart");
    svg.append("g").selectAll("path").data(st).join("path").attr("fill", s => col(s.key)).attr("opacity", .9)
      .attr("d", d3.area().x(p => x(p.data.y)).y0(p => y(p[0])).y1(p => y(p[1])).curve(d3.curveMonotoneX))
      .append("title").text(s => s.key);
    svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(6).tickFormat(d3.format("d")));
    svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4, "%"));
    svg.append("g").selectAll("rect").data(decs).join("rect").attr("x", o => x(o.y) - 3).attr("width", 6).attr("y", m.t)
      .attr("height", H - m.t - m.b).attr("fill", "transparent").append("title")
      .text(o => `${o.y}er (${fmt(o.n)} Belege): ` + forms.filter(f => o[f]).map(f => `${f} ${Math.round(100 * o[f] / o.n)} %`).join(", "));
  } else $("#v5-time").innerHTML = '<p class="meta">Zu wenige datierte Belege.</p>';
  $("#v5-kt").innerHTML = kts.slice(0, 16).map(o => `<div class="an-bar" title="${fmt(o.n)} Belege: ${forms.filter(f => o[f]).map(f => `${esc(f)} ${Math.round(100 * o[f] / o.n)} %`).join(", ")}">
    <span class="k">${esc(CANTON[o.k] || o.k)}</span><span class="an-seg">${forms.filter(f => o[f]).map(f =>
      `<i style="width:${(100 * o[f] / o.n).toFixed(1)}%;background:${col(f)}"></i>`).join("")}</span><span class="meta">${fmt(o.n)}</span></div>`).join("");
}

// ---- wiring
function setTerms(ts) { S.terms = ts; S.dec = null; $("#an-term").value = ts.join(", "); writeHash(); view2(); view3(); view5(); }
let busy = null;
function changed() {
  writeHash(); ALL = null; summary();
  clearTimeout(busy); busy = setTimeout(() => { view1(); view2(); view3(); view5(); }, 250);
}
document.addEventListener("click", ev => {
  const a = ev.target.closest("[data-w]");
  if (a && root.contains(a)) { ev.preventDefault(); setTerms([a.dataset.w]); }
});
$("#an-q").addEventListener("submit", ev => {
  ev.preventDefault();
  setTerms($("#an-term").value.split(/[,;]+/).map(s => s.trim()).filter(Boolean));
});

(async () => {
  parseHash();
  [M, D] = await Promise.all([getJSON(A + "meta.json"), getJSON(A + "docs.json")]);
  if (!M || !D) { root.innerHTML = '<p class="caveat">Die Daten der Auswertung sind noch nicht erzeugt (scripts/analysis.py).</p>'; return; }
  CANTON = M.regions || {};
  $("#v1-modes").innerHTML = [["list", "Liste"], ["cloud", "Wolke"], ["keys", "Kennwörter"], ["cmp", "Vergleich"]].map(([k, t]) =>
    `<a href="#" data-m1="${k}" class="${S.m1 === k ? "on" : ""}">${t}</a>`).join(" ");
  $("#v1-modes").addEventListener("click", ev => {
    const m = ev.target.closest("[data-m1]"); if (!m) return;
    ev.preventDefault(); S.m1 = m.dataset.m1;
    $("#v1-modes").querySelectorAll("a").forEach(x => x.classList.toggle("on", x === m)); writeHash(); view1();
  });
  $("#an-term").value = S.terms.join(", ");
  await facets();
  summary(); view1(); view2(); view3(); view5();
})();
})();
