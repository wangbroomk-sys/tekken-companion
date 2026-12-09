// Movelist: filtros e cartões de golpes. Os dados vêm de data.js (tools/importar.py).
const LEVELS = {h:"High", m:"Mid", l:"Low", t:"Throw", o:"Outro"};
const levelOf = token => {
  const t = token.toLowerCase().trim();
  if (t.startsWith("sm")) return "m";
  if (t.startsWith("sl")) return "l";
  return "hmlt".includes(t[0] || "-") ? t[0] : "o";
};
const levels = m => (m.t || "").split(",").filter(Boolean);
const lastLevel = m => { const l = levels(m); return l.length ? levelOf(l[l.length-1]) : "o"; };
// Em intervalos ("-12~-9") conta o melhor caso para quem atacou.
const blockValue = m => {
  const n = String(m.b || "").split("(")[0].match(/[+-]?\d+/g);
  return n ? Math.max(...n.map(Number)) : null;
};
// Vermelho do bloqueio negativo: quanto pior para quem atacou, mais saturado. -31 é super castigável; -36 ou pior leva realce.
const redStyle = v => {
  if (v === null || v >= 0) return "";
  if (v <= -36) return "background:#ff2bd6;color:#12000f;border-radius:4px;padding:0 5px;font-weight:700";
  // De -1 a -9 (sem castigo de jab) usa-se a mesma cor, a do -5.
  const f = Math.sqrt(Math.min(v >= -9 ? 4 : -v - 1, 30) / 30);
  return `color:hsl(0,${Math.round(18 + 82 * f)}%,${Math.round(80 - 20 * f)}%)${v <= -31 ? ";font-weight:700" : ""}`;
};
const blockHtml = m => {
  const style = lastLevel(m) === "t" ? "" : redStyle(blockValue(m));
  return style ? `<span style="${style}">${esc(m.b)}</span>` : esc(m.b || "-");
};
const recovery = m => Number((String(m.r || "").match(/r(\d+)/) || [])[1] || 0);
const hasNote = (m, re) => (m.no || []).some(n => re.test(n));
const punishable = (m, min) => lastLevel(m) !== "t" && blockValue(m) !== null && blockValue(m) <= -min;

// Lista personalizada: só os golpes que marquei como vistos nas lutas deste adversário.
const ONLY = "tekken-companion-so-vistos";
const seenOnly = () => state.mode === "opp" && localStorage.getItem(ONLY) === "1";
const personal = name => (MOVES[name] || []).filter(m => seenCount(name, m.c) > 0);

const FILTERS = [
  ["all","Todos",() => true],
  ["seen","👁 Vistos",m => seenCount(state.char.name, m.c) > 0],
  ["p10","Castigável -10",m => punishable(m,10)],
  ["p12","-12 ou pior",m => punishable(m,12)],
  ["p15","-15 ou pior",m => punishable(m,15)],
  ["high","Acaba em high",m => lastLevel(m) === "h"],
  ["mid","Acaba em mid",m => lastLevel(m) === "m"],
  ["low","Acaba em low",m => lastLevel(m) === "l"],
  ["throw","Throws",m => lastLevel(m) === "t"],
  ["string","Strings",m => levels(m).length > 1],
  ["homing","Homing",m => hasNote(m, /homing/i)],
  ["track","Info de sidestep",(m,tag) => !!(m.tl || m.tr || tag || hasNote(m, /sidestep|SS[LR]|SW[LR]/i))],
  ["gap","Interrompível",m => hasNote(m, /interrupt with/i)],
  ["defok","Parry ou baixar",m => defOk(m)],
  ["whiff","Recovery 30+",m => recovery(m) >= 30]
];
const TAGS = {ssl:"SSL evita", ssr:"SSR evita", none:"Nenhum lado evita"};
const moveState = {filter:"all", query:"", open:null};

const myTag = (name, cmd) => db[name]?.moves?.[cmd] || "";
const chips = m => levels(m).map(t => `<span class="lv ${levelOf(t)}">${esc(t)}</span>`).join("");

// Clip da Wavu Wiki tocado no próprio cartão; sem clip, abre o okizeme com a notação copiada.
const clipBox = (name, m) => m.vu
  ? `<div><button class="chip" data-clip="${esc(m.vu)}" aria-label="Ver clip" title="Ver clip">▶</button></div>`
  : `<div><button class="chip" data-oki="${esc(name)}" data-cmd="${esc(m.c || "")}" aria-label="Sem clip: abrir no okizeme" title="Sem clip: abrir no okizeme">🔗 okizeme</button></div>`;

function toggleClip(button){
  const box = button.parentElement, open = box.querySelector(".clip");
  if (open) return open.remove();
  box.insertAdjacentHTML("beforeend", `<div class="clip"><video src="${esc(button.dataset.clip)}" controls autoplay loop muted playsinline></video></div>`);
  box.querySelector("video").onerror = () => {
    const file = button.dataset.clip.split("/").pop();
    box.querySelector(".clip").innerHTML = `<p class="muted">O clip não carregou. Precisas de internet. <a href="https://wavu.wiki/t/File:${esc(file)}">Abrir na wiki</a></p>`;
  };
}

function openOkizeme(name, cmd){
  const t = document.createElement("textarea");
  t.value = cmd; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
  location.href = "https://okizeme.gg/database/" + slug(name);
}

// "Vi na luta": marca directamente na movelist; os vistos alimentam a lista personalizada e os fluxos.
const seenButtons = (name, m) => { const n = seenCount(name, m.c);
  return `<div class="seenrow"><button class="chip ${n ? "on" : ""}" data-hit="${esc(m.c)}" data-of="${esc(name)}" aria-label="Vi na luta" title="Vi na luta (+1)">👁 ${n ? "×" + n : "+"}</button>${n ? `<button class="chip" data-unhit="${esc(m.c)}" data-of="${esc(name)}" aria-label="Tirar um" title="Tirar um">−</button>` : ""}</div>`; };

// Startup de cada hit da string, como o jogo mostra (o 2.º conta desde que o anterior toca). O último a negrito.
function startHtml(m){
  const sa = (m.sa || "").split(",").map(x => x.trim());
  if (sa.length < 2) return esc(m.s || "-");
  return sa.map((x, i) => i === sa.length - 1 ? `<b>${esc(x || "?")}</b>` : esc(x || "?")).join(" · ");
}

// Resumo da defesa, sempre visível no cartão: baixar, gap/jail, parry/power crush do meu personagem e sidestep.
function defBadges(name, m){
  const g = gapInfo(m), out = [], b = (cls, text, tip) => out.push(`<span class="badge ${cls}"${tip ? ` title="${esc(tip)}"` : ""}>${text}</span>`);
  const multi = levels(m).length > 1, lv = hitLevel(m);
  if (multi) {
    if (g.n !== null) b(g.est ? "y" : g.n >= 10 ? "g" : "", `${g.est ? "≈" : ""}gap ${g.n}F`, `Interrompes com i${g.n} ou mais rápido`);
    else if (g.jail) b(g.est ? "y" : "b", `${g.est ? "≈" : ""}jail`, "Não há buraco antes deste golpe");
    else if (g.atk) b("b", "jail a ataques");
  }
  if (lv === "h" || lv === "th") {
    const d = multi ? duckVerdict(m, g) : null;
    if (!multi) b("", "high: agacha");
    else if (d) b(d.ok ? (d.guess ? "y" : "g") : "b", d.ok ? (d.guess ? "baixa?" : "baixa ✓") : "baixar ✗", d.text);
  } else if (lv === "l") b("", "low");
  const mine = myChar();
  if (mine && g.H !== null) {
    const defs = defCache[mine] || (defCache[mine] = defenses(mine));
    defs.map(o => [o, check(m, g, o)]).filter(([, r]) => r && r.ok).forEach(([o, r]) => b(r.guess ? "y" : "g", `${esc(o.label)}${r.guess ? "?" : " ✓"}`, `${o.c}: ${r.text}`));
  }
  if (typeof stepCell === "function") {
    if (hasNote(m, /homing/i)) b("b", "homing");
    else ["SSL", "SSR"].forEach(s => { const [v, why] = stepCell(name, m, s); if (v === "✓" || v === "✗") b(v === "✓" ? "g" : "b", `${s} ${v}`, why); });
  }
  return out.length ? `<span class="badges">${out.join("")}</span>` : "";
}

// Este golpe (linha de string) dá para baixar, ou cabe um parry/sabaki/power crush do meu personagem?
const defCache = {};
function defOk(m){
  const g = gapInfo(m);
  if (duckVerdict(m, g)?.ok) return true;
  const mine = myChar();
  if (!mine) return false;
  return (defCache[mine] || (defCache[mine] = defenses(mine))).some(o => check(m, g, o)?.ok);
}

// O meu jab (1) e o meu df+1: as interrupções de referência, com o startup real do meu personagem.
function quickMoves(mine){
  const list = MOVES[mine] || [], find = c => list.find(m => (m.c || "").toLowerCase() === c);
  return [["1", "jab"], ["df+1", "df+1"]].map(([c, label]) => { const m = find(c); return m && num(m.s) ? {s:m.s, label:`${label} (i${num(m.s)})`} : null; }).filter(Boolean);
}

// Golpe a golpe: cada golpe da string a partir do 2.º, quando chega depois de bloqueares o anterior.
// A Wavu dá isto como "Interrupt with iN from 1st block": o golpe chega como um golpe de i(N+1).
function sequenceTable(name, m){
  const all = MOVES[name] || [], byCmd = new Map(all.map(x => [x.c, x])), parts = (m.c || "").split(",");
  const chain = [];
  for (let k = 2; k <= parts.length; k++) { const x = byCmd.get(parts.slice(0, k).join(",")); if (x) chain.push(x); }
  const kids = all.filter(k => (k.c || "").startsWith(m.c + ",") && !k.c.slice(m.c.length + 1).includes(","));
  const lines = [...chain, ...kids];
  if (!lines.length) return "";
  const mine = myChar(), defs = mine ? (defCache[mine] || (defCache[mine] = defenses(mine))) : [];
  const quick = quickMoves(mine);
  const row = x => {
    const g = gapInfo(x), cut = x.c.lastIndexOf(","), lv = lastToken(x);
    const sa = (x.sa || "").split(","), inGame = sa.length > 1 ? sa[sa.length - 1].trim() : "";
    const when = (g.H === null ? '<span class="muted">?</span>' : (g.est ? '<span class="y">≈ ' : "") + (g.n !== null ? `i${g.H}` : "jail") + (g.est ? "</span>" : ""))
      + (inGame ? `<br><small>jogo ${esc(inGame)}</small>` : "");
    // Gap de N frames: entra qualquer golpe meu de iN ou mais rápido (jab i10 precisa de gap 10, df+1 i13 de gap 13).
    const fits = g.n === null ? "" : quick.map(q => num(q.s) <= g.n ? `<span class="g">${esc(q.label)} ✓</span>`
      : g.delay && num(q.s) <= g.n + g.delay ? `<span class="y">${esc(q.label)} se atrasar</span>` : `<span class="b">${esc(q.label)} ✗</span>`).join(" · ");
    const stop = g.n !== null ? `i${g.n}${fits ? `<br><small>${fits}</small>` : ""}` : g.jail || g.atk ? "não" : '<span class="muted">?</span>';
    const d = duckVerdict(x, g);
    const duck = !["h", "th"].includes(hitLevel(x)) ? "–" : d ? (d.ok ? (d.guess ? '<span class="y">talvez</span>' : '<span class="g">✓</span>')
      : g.delay ? '<span class="y">se atrasar</span>' : '<span class="b">✗</span>') : '<span class="muted">?</span>';
    let p = defs.map(o => [o, check(x, g, o)]).filter(([, r]) => r && r.ok).map(([o, r]) => esc(o.label) + (r.guess ? "?" : ""));
    // Se ele pode atrasar o golpe, o atraso abre um buraco: o que cabe nesse caso.
    const late = g.H !== null && g.delay ? {...g, H:g.H + g.delay, n:g.H + g.delay - 1, jail:false, delay:0} : null;
    if (!p.length && late) p = defs.map(o => [o, check(x, late, o)]).filter(([, r]) => r && r.ok).map(([o]) => `${esc(o.label)} <small>se atrasar ${g.delay}F</small>`);
    return `<tr${x === m ? ' style="background:#ffffff10"' : ""}><td style="text-align:left">${esc(x.c.slice(0, cut))} → <b>${esc(x.c.slice(cut + 1))}</b></td>
      <td><span class="lv ${levelOf(lv)}">${esc(lv)}</span></td><td>${when}${g.delay ? `<br><small>atrasa ${g.delay}F</small>` : ""}</td><td>${stop}</td><td>${duck}</td>
      ${mine ? `<td class="${p.length ? "g" : "muted"}">${p.join(", ") || "✗"}</td>` : ""}</tr>`;
  };
  return `<div class="after"><b>Golpe a golpe</b>
    <div class="muted">Chega: o golpe seguinte é como um golpe de iN, contado a partir de quando sais do bloqueio do anterior. "jogo iX" = startup do hit como o jogo mostra (conta desde que o anterior toca). ≈ amarelo = calculado sem nota da wiki: quase sempre o gap real é igual ou maior (raramente 1F menor). Interromper: gap de N frames, entra qualquer golpe teu de iN ou mais rápido (o jab precisa de 10, o df+1 de 13). ? = a wiki não diz.</div>
    <table><tr><th>Golpe</th><th>Nível</th><th>Chega</th><th>Interromper</th><th>Baixar</th>${mine ? "<th>Parry</th>" : ""}</tr>${lines.map(row).join("")}</table></div>`;
}

// No cartão do golpe dele: quando chega este golpe depois do anterior, e se as minhas defesas cabem.
function defenseBox(name, m){
  const g = gapInfo(m), mine = myChar();
  const all = MOVES[name] || [], kids = all.filter(k => (k.c || "").startsWith(m.c + ",") && !k.c.slice(m.c.length + 1).includes(","));
  const prev = (m.c || "").includes(",") ? m.c.slice(0, m.c.lastIndexOf(",")) : null;
  const when = g.H === null ? (prev ? "A wiki não diz quando este golpe chega depois do anterior." : "")
    : `Depois de bloqueares ${esc(prev || "o golpe anterior")}, este golpe chega no frame ${g.H}${g.n !== null ? ` (interrompes com i${g.n} ou mais rápido)` : " (jail)"}${g.delay ? `; ele pode atrasar até ${g.delay}F` : ""}.${g.est ? " Estimado a partir do startup de cada hit (a wiki não tem nota)." : ""}`;
  if (!mine) return when ? `<div class="after">${when}</div>` : "";
  const defs = defenses(mine), rows = defs.map(o => [o, check(m, g, o)]).filter(([, r]) => r);
  if (!when && !rows.length) return "";
  const parryAfter = rows.filter(([o, r]) => r.ok && o.after !== null).map(([o]) => afterParry(o, m, kids).map(x => `<div>${x}</div>`).join("")).join("");
  return `<div class="after"><b>Defesa de ${esc(mine)}</b><div>${when}</div>
    ${rows.map(([o, r]) => `<div class="${r.ok ? (r.guess ? "y" : "g") : "muted"}">${r.ok ? "✓" : "✗"} ${esc(o.label)} ${esc(o.c)}: ${esc(r.text)}${r.extra ? " " + esc(r.extra) : ""}</div>`).join("")}
    ${parryAfter}</div>`;
}

function moveCard(name, m, i){
  const b = blockValue(m), tag = myTag(name, m.c), open = moveState.open === i;
  const colour = b === null ? "" : b <= -10 && lastLevel(m) !== "t" && state.mode !== "opp" ? "b" : b > 0 ? "g" : "";
  let detail = "";
  if (open) {
    const info = [
      punishable(m,10) && (lastLevel(m) === "l" ? `Castigável: castiga a levantar (-${-b}).` : `Castigável: castigo até ${-b} frames.`),
      m.d && `Dano: ${m.d}`, m.ch && `Counter hit: ${m.ch}`, m.r && `Recovery: ${m.r}`, m.cr && `Crush: ${m.cr}`,
      m.tl && `Tracking à esquerda dele: ${m.tl} (apanha o teu SSR até estes frames)`,
      m.tr && `Tracking à direita dele: ${m.tr} (apanha o teu SSL até estes frames)`
    ].filter(Boolean).concat(m.no || []);
    detail = `<ul class="info">${info.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      <div class="muted">A minha experiência:</div>
      <div class="actions">${Object.entries(TAGS).map(([k,label]) =>
        `<button data-tag="${k}" data-cmd="${esc(m.c)}" class="${tag===k?"on":""}">${label}</button>`).join("")}</div>
      ${state.mode === "opp" ? sequenceTable(name, m) + defenseBox(name, m) : ""}
      ${clipBox(name, m)}`;
  }
  return `<div class="box">
    <button class="mv" data-move="${i}">
      <span class="row"><strong>${esc(m.c || "?")}</strong><span>${chips(m)}</span></span>
      ${m.n ? `<span class="muted">${esc(m.n)}</span>` : ""}
      <span class="frames"><span>Start ${startHtml(m)}</span><span class="${colour}">Block ${state.mode === "opp" ? blockHtml(m) : esc(m.b || "-")}</span><span>Hit ${esc(m.h || "-")}</span></span>
      ${state.mode === "opp" ? defBadges(name, m) : ""}
      ${tag ? `<span class="tag">${TAGS[tag]}</span>` : ""}${hasNote(m,/homing/i) ? '<span class="tag">Homing</span>' : ""}
    </button>${state.mode === "opp" ? seenButtons(name, m) : ""}${detail}</div>`;
}

// Pesquisa tolerante: "db1", "DB 1" e "db+1" dão o mesmo; "f4" encontra f+4 e f+4,1.
// Sem maiúsculas nem espaços; o "+" entre direcção e botão é opcional; vírgulas e pontos ignorados.
const cmdKey = s => String(s || "").toLowerCase().replace(/\s+/g, "").replace(/[:#]/g, "+").replace(/([a-z])\+/g, "$1").replace(/[.,]/g, "");
// 0 = igual, 1 = começa assim, 2 = contém, 3 = só no nome; -1 = não serve.
function matchRank(m, q){
  if (!q) return 0;
  const k = cmdKey(m.c), key = cmdKey(q);
  if (key && k === key) return 0;
  if (key && k.startsWith(key)) return 1;
  if (key && k.includes(key)) return 2;
  return String(m.n || "").toLowerCase().includes(q.toLowerCase().trim()) ? 3 : -1;
}
const searchMoves = (name, q) => (MOVES[name] || []).map((m, i) => [m, i, matchRank(m, q)]).filter(x => x[2] >= 0)
  .sort((a, b) => a[2] - b[2] || (a[0].c || "").length - (b[0].c || "").length);

function renderMoveList(){
  const name = state.char.name, test = FILTERS.find(f => f[0] === moveState.filter)[2], q = moveState.query.trim();
  let list = searchMoves(name, q).filter(([m]) => test(m, myTag(name, m.c)) && (!moveState.exact || m.c === moveState.exact)).map(([m, i]) => [m, i]);
  if (!q) list.sort((a, b) => a[1] - b[1]);
  if (/^p\d/.test(moveState.filter)) list.sort((a,b) => blockValue(a[0]) - blockValue(b[0]));
  document.getElementById("mlist").innerHTML = (moveState.exact ? '<button class="wide" data-filter="all" style="margin-bottom:8px">Ver todos os golpes</button>' : `<p class="muted" style="margin-bottom:8px">${list.length} golpes</p>`) +
    list.map(([m,i]) => moveCard(name, m, i)).join("");
}

// Pesquisa rápida no VS: escreve o input e vês logo se é castigável.
function quickVerdict(m){
  const b = blockValue(m);
  if (lastLevel(m) === "t") return '<span class="muted">Agarrão: não se bloqueia, parte-se.</span>';
  if (b === null) return '<span class="muted">A wiki não dá o block.</span>';
  if (b <= -10) return punishText(m);
  if (b < 0) return `<span class="muted">Seguro (${b}): não castigas por frames, mas a vez é tua.</span>`;
  return `<span class="b">Ele fica ${b > 0 ? "+" + b : "a 0"} no bloqueio: a vez é dele.</span>`;
}
function renderVsSearch(){
  const box = document.getElementById("vsres"), q = (state.vsQuery || "").trim();
  if (!box) return;
  if (!q) { box.innerHTML = ""; return; }
  const list = searchMoves(state.char.name, q).slice(0, 8);
  box.innerHTML = list.length ? list.map(([m]) => `<div class="tip"><div class="row"><strong>${esc(m.c)}</strong><span>${chips(m)}</span></div>
      <div class="frames"><span>Start ${startHtml(m)}</span><span>Block ${blockHtml(m)}</span><span>Hit ${esc(m.h || "-")}</span></div>
      ${defBadges(state.char.name, m)}
      <div>${quickVerdict(m)}</div><button class="chip" data-see="${esc(m.c)}" aria-label="Ver golpe" title="Ver golpe">🔍</button></div>`).join("")
    : '<div class="muted">Nenhum golpe com esse input.</div>';
}

const movesShell = c => !(MOVES[c.name] || []).length ? '<div class="box muted">Sem dados importados.</div>' :
  `<input type="text" id="msearch" placeholder="Procurar (ex.: db1, f4, df+1)" aria-label="Procurar golpe" value="${esc(moveState.query)}">
  <div class="filters">${FILTERS.filter(([id]) => id !== "seen" || seenOnly()).map(([id,label]) => `<button data-filter="${id}" class="${moveState.filter===id?"on":""}">${label}</button>`).join("")}</div>
  <div id="mlist"></div>
  <p class="muted">Dados: Wavu Wiki, importados em ${esc(DATA_META.date)}. O tracking está incompleto na fonte. Castigos calculados só por frames, sem alcance.</p>`;

// Trata os toques dentro da movelist; devolve true se o botão era daqui.
function movesClick(d){
  if (d.filter) {
    moveState.filter = d.filter; moveState.open = null; moveState.exact = null;
    document.querySelectorAll("[data-filter]").forEach(b => b.classList.toggle("on", b.dataset.filter === d.filter));
  }
  else if (d.move) moveState.open = moveState.open === Number(d.move) ? null : Number(d.move);
  else if (d.tag) {
    const e = entry(state.char.name), tags = e.moves || (e.moves = {});
    if (tags[d.cmd] === d.tag) delete tags[d.cmd]; else tags[d.cmd] = d.tag;
    save();
  }
  else return false;
  renderMoveList(); return true;
}
