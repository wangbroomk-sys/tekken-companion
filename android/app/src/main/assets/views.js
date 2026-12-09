// Ecrãs de um adversário: VS (entrada), Castigar (escada), Fluxos (árvore de strings) e Guia.
const noteList = (m, re) => (m.no || []).filter(x => re.test(x));
const bySpeed = (a,b) => (num(a.s) || 99) - (num(b.s) || 99);
const notesHtml = (m, re) => noteList(m, re).map(esc).join("<br>");

function lists(name){
  const all = seenOnly() ? personal(name) : MOVES[name] || [];
  return {
    punish: all.filter(m => punishable(m,10)).sort(bySpeed),
    gaps: all.filter(m => noteList(m, /interrupt with i\d/i).some(x => num(x.match(/i\d+/i)[0]) >= 10)).sort(bySpeed),
    lows: all.filter(m => levels(m).length === 1 && lastLevel(m) === "l").sort(bySpeed),
    steps: all.filter(m => noteList(m, /whiffs vs (ss|sw)/i).length),
    homing: all.filter(m => hasNote(m, /homing/i)).sort(bySpeed),
    whiff: all.filter(m => recovery(m) >= 30).sort((a,b) => recovery(b) - recovery(a)),
    // strings cujo último golpe é high e a wiki confirma que se baixa (gap, duckable)
    duck: all.filter(m => levels(m).length > 1 && duckVerdict(m, gapInfo(m))?.ok).sort(bySpeed)
  };
}

// Faixa fixa por baixo do cabeçalho: lado fraco do adversário, atalho para as lutas e a lista personalizada.
function stripHtml(c){
  const opp = state.mode === "opp";
  const all = MOVES[c.name] || [];
  const ssr = all.filter(m => m.tl).length, ssl = all.filter(m => m.tr).length, hom = all.filter(m => hasNote(m, /homing/i)).length;
  const weak = {SSR:"SSR", SSL:"SSL", SSC:"SSC ↔", "?":"sem dados"}[c.side];
  const n = personal(c.name).length, on = seenOnly();
  return (opp ? `<div class="weak"><span class="arrow">${ARROWS[c.side][0]}</span><div><b>Fraco a ${weak}</b>
      <small>${c.side === "SSC" ? "Depende da posição. " : ""}Chart de @mezerdie.${guideOf(c.name)?.weak ? ` Guia TekkenDocs: fraco a ${guideOf(c.name).weak}.` : ""} ${ssl + ssr ? `Golpes que apanham SSL: ${ssl}, SSR: ${ssr}, ` : "A fonte não tem tracking deste personagem. "}homing: ${hom} (dados incompletos).</small></div></div>` : "") +
    `<div class="row2"><button data-tab="progress"${opp ? ` data-fopp="${esc(c.name)}"` : ""} aria-label="${opp ? "As minhas lutas contra " + esc(c.name) : "As minhas lutas"}" title="${opp ? "Lutas contra " + esc(c.name) : "As minhas lutas"}">⚔️ <small>Lutas</small></button>${typeof Updates !== "undefined" ? `<button data-pick="${slug(c.name)}" aria-label="Escolher retrato" title="Escolher retrato">🖼️</button>` : ""}${opp ? `<button id="sonly" class="${on ? "on" : ""}" aria-label="Só os golpes que vi" title="Só os golpes que vi: ${on ? "ligado" : "desligado"}">👁 <small>${on ? "ligado" : "desligado"} · ${n}</small></button>` : ""}</div>`;
}

const lowText = m => `Start ${esc(m.s || "-")}, block ${state.mode === "opp" ? blockHtml(m) : esc(m.b || "-")}, hit ${esc(m.h || "-")}`;
const empty = text => `<div class="box muted">${text}</div>`;

function vsHeader(c){
  const me = CHARS.find(x => x.name === myChar());
  const face = x => `<div class="face">${x ? art(x) : '<div class="art" style="--h:215">?</div>'}<b>${x ? x.name : "Eu"}</b></div>`;
  return `<div class="vs">${face(me)}${face(c)}<i>VS</i></div>`;
}

const ARROWS = {SSR:["➜","Sidestep direita"], SSL:["⬅","Sidestep esquerda"], SSC:["↔","Depende da posição"], "?":["?","Sem informação"]};

function vsView(c){
  const l = lists(c.name);
  const tiles = [["Castigar",l.punish,"b"],["Gaps",l.gaps,"g"],["Lows",l.lows,"y"],["Baixar",l.duck,"g"]];
  const body = [
    () => section("Castiga isto", "Do mais rápido ao mais lento. Alcance não contado.", l.punish, m => `Block ${blockHtml(m)}. ${punishText(m)}`, "p10"),
    () => section("Gaps para interromper", "Strings com buraco onde cabe um golpe de 10 frames ou mais.", l.gaps, m => notesHtml(m, /interrupt with i\d/i), "gap"),
    () => section("Lows a vigiar", "Lows de um só golpe.", l.lows, lowText, "low"),
    () => section("Strings que se baixam", "O último golpe é high e a wiki dá gap ou marca como duckable. Baixa e castiga o whiff.", l.duck,
      m => `${esc(duckVerdict(m, gapInfo(m)).text)} ${gapText(gapInfo(m)) ? `<span class="muted">(${esc(gapText(gapInfo(m)))})</span>` : ""}`, null)
  ][state.tile]();
  return `${vsHeader(c)}
    ${opponentPicker(c)}
    <input type="text" id="vsearch" placeholder="Input dele (ex.: db1, f4): é castigável?" aria-label="Procurar golpe do adversário" value="${esc(state.vsQuery || "")}" autocapitalize="off" autocorrect="off" spellcheck="false">
    <div id="vsres" class="box" style="${state.vsQuery ? "" : "display:none"}"></div>
    <div class="box side-card"><span class="arrow">${ARROWS[c.side][0]}</span><div><div class="big">${ARROWS[c.side][1]}</div>
      <div class="muted">${SIDE_TEXT[c.side]} Chart de @mezerdie.</div></div></div>
    <div class="tiles four">${tiles.map(([label,list,colour],i) =>
      `<button data-tile="${i}" class="${state.tile===i?"on":""}"><span class="big ${colour}">${list.length}</span>${label}</button>`).join("")}</div>
    ${body || empty(seenOnly() ? "Nenhum dos golpes que marcaste entra nesta lista. Marca golpes em Golpes › Vi na luta, ou desliga o filtro." : "A fonte não tem entradas para isto.")}
    ${topMoves(c)}${antiStrats(c)}`;
}

// Degraus seguidos com o mesmo castigo juntam-se num só.
function ladder(list, crouching){
  const byFrames = new Map();
  list.forEach(m => { const f = -blockValue(m); byFrames.set(f, [...(byFrames.get(f) || []), m]); });
  const rungs = [];
  [...byFrames.keys()].sort((a,b) => a - b).forEach(f => {
    const p = myChar() ? punisher(f, crouching) : null;
    const key = p ? p.c : myChar() ? "" : f;
    const last = rungs[rungs.length-1];
    if (last && last.key === key) { last.to = f; last.moves.push(...byFrames.get(f)); }
    else rungs.push({key, from:f, to:f, p, moves:[...byFrames.get(f)]});
  });
  const chip = m => `<button class="chip" data-see="${esc(m.c)}">${esc(m.c)}</button>`;
  return rungs.map(r => `<div class="rung">
    <div class="frame"><span style="${redStyle(-r.from)}">−${r.from}</span>${r.to > r.from ? `<small>a −${r.to}</small>` : ""}</div>
    <div class="box">${r.p ? `<div class="big g">${esc(r.p.c)}</div><div class="muted">${esc(r.p.s)} · ${damage(r.p)} dano</div>`
      : `<div class="muted">${myChar() ? "Sem castigo directo teu." : `Castigo até ${r.from} frames.`}</div>`}
      <div>${r.moves.slice(0,6).map(chip).join("")}</div>
      ${r.moves.length > 6 ? `<details><summary>Mais ${r.moves.length - 6}</summary>${r.moves.slice(6).map(chip).join("")}</details>` : ""}
    </div></div>`).join("");
}

// Um golpe que vi, castigável: quão negativo, o meu castigo e se as minhas defesas (parry, sabaki, power crush) cabem no gap.
function punishCard(m){
  const g = gapInfo(m), defs = myChar() ? defenses(myChar()) : [];
  const results = defs.map(o => [o, check(m, g, o)]).filter(([, r]) => r);
  const gap = g.H === null ? "A wiki não dá gap para este golpe (golpe isolado ou sem nota): parry só por reacção."
    : `Antes deste golpe: ${gapText(g) || "gap"}.`;
  const defText = !myChar() ? "" : !defs.length ? `<div class="muted">${esc(myChar())} não tem parry, sabaki nem power crush em pé nos dados.</div>`
    : results.map(([o, r]) => `<div class="${r.ok ? (r.guess ? "y" : "g") : "muted"}">${r.ok ? "✓" : "✗"} ${esc(o.label)} ${esc(o.c)}: ${esc(r.text)}${r.extra ? " " + esc(r.extra) : ""}</div>`).join("");
  return `<div class="box"><div class="row"><strong>${esc(m.c)}</strong><span>${chips(m)}</span></div>
    <div class="frames"><span>Start ${esc(m.s || "-")}</span><span>Block ${blockHtml(m)}</span><span>Hit ${esc(m.h || "-")}</span></div>
    <div style="margin-top:6px">${punishText(m)}</div>
    <div class="muted" style="margin-top:6px">${esc(gap)}</div>${defText}
    <button class="chip" data-see="${esc(m.c)}" aria-label="Ver na movelist" title="Ver na movelist">🔍</button></div>`;
}

function punishView(c){
  const l = lists(c.name);
  const seg = `<div class="seg">${[["p","Castigar"],["d","Defender"],["w","Whiff"]].map(([id,label]) =>
    `<button data-seg="${id}" class="${state.seg===id?"on":""}">${label}</button>`).join("")}</div>`;
  if (state.seg === "d") return seg +
    section("Sidestep faz falhar", "Notas da wiki. SSL/SWL = esquerda, SSR/SWR = direita.", l.steps, m => notesHtml(m, /whiffs vs (ss|sw)/i), "track") +
    section("Não faças sidestep a estes", "Golpes homing: apanham os dois lados.", l.homing, m => `Start ${esc(m.s || "-")}, block ${blockHtml(m)}`, "homing") +
    section("Lows a vigiar", "Lows de um só golpe.", l.lows, lowText, "low");
  if (state.seg === "w") return seg +
    (section("Recovery longa", "Se falharem, há tempo para castigar. Maior recovery primeiro.", l.whiff, m => `Start ${esc(m.s || "-")}, recovery ${esc(m.r)}`, "whiff") || empty("Sem golpes com recovery 30+."));
  if (seenOnly()) return seg + opponentPicker(c) + (l.punish.length
    ? `<h2>Os que vi e castigo (${l.punish.length})</h2>${l.punish.slice().sort((a,b) => blockValue(a) - blockValue(b)).map(punishCard).join("")}`
    : empty("Nenhum dos golpes que marcaste é castigável (-10 ou pior).")) +
    `<p class="muted">Do mais negativo ao menos. Castigos escolhidos por frames e dano, sem contar alcance.</p>`;
  const standing = l.punish.filter(m => lastLevel(m) !== "l"), lows = l.punish.filter(m => lastLevel(m) === "l");
  return seg + opponentPicker(c) +
    (standing.length ? `<h2>Em pé</h2>${ladder(standing, false)}` : "") +
    (lows.length ? `<h2>A levantar, depois de um low</h2>${ladder(lows, true)}` : "") +
    `<p class="muted">Toca num golpe dele para o ver. Castigos escolhidos por frames e dano, sem contar alcance.</p>`;
}

// Árvore: o pai de "1,2,3" é o comando mais longo antes de uma vírgula que também seja um golpe.
function tree(name){
  const all = MOVES[name] || [], index = new Map(), kids = new Map(), child = new Set(), parent = new Map();
  all.forEach((m,i) => { if (m.c && !index.has(m.c)) index.set(m.c, i); });
  index.forEach((i,cmd) => {
    for (let cut = cmd.lastIndexOf(","); cut > 0; cut = cmd.lastIndexOf(",", cut-1)) {
      const p = index.get(cmd.slice(0,cut));
      if (p !== undefined) { kids.set(p, [...(kids.get(p) || []), i]); child.add(i); parent.set(i, p); break; }
    }
  });
  // Lista personalizada: ficam os golpes que vi e o caminho (pais) até eles.
  if (seenOnly()) {
    const keep = new Set();
    index.forEach((i,cmd) => { if (seenCount(name, cmd) > 0) for (let k = i; k !== undefined && !keep.has(k); k = parent.get(k)) keep.add(k); });
    [...kids.keys()].forEach(p => {
      const rest = kids.get(p).filter(k => keep.has(k));
      if (keep.has(p) && rest.length) kids.set(p, rest); else kids.delete(p);
    });
  }
  const roots = [...kids.keys()].filter(i => !child.has(i)).sort((a,b) => bySpeed(all[a], all[b]));
  return {all, kids, roots};
}

// Gap no bloqueio antes deste golpe (usa a nota do bloqueio mais próximo). null = a wiki não diz.
function gapOf(m){
  const notes = noteList(m, /interrupt with i\d+(?!.*\b(hit|ch)\b)/i)
    .map(x => ({text:x, frames:Number(x.match(/i(\d+)/i)[1]), from:num(x.split("from")[1]) || 0}))
    .sort((a,b) => b.from - a.from);
  return notes[0] || null;
}

function verdict(m){
  const gap = gapOf(m);
  if (gap) return gap.frames >= 10 ? ["Jab interrompe","g",gap.text] : ["Jab não chega","b",gap.text];
  const jail = noteList(m, /jail from/i)[0];
  return jail ? ["Não dá para sair","b",jail] : ["Sem informação de gap","y","A wiki não indica gap para este golpe."];
}

function nodeAnswer(t, i, isRoot){
  const m = t.all[i], kids = t.kids.get(i) || [];
  const v = isRoot ? null : verdict(m);
  const out = kids.filter(k => (gapOf(t.all[k])?.frames || 0) >= 10).length;
  const unknown = kids.filter(k => !gapOf(t.all[k]) && !hasNote(t.all[k], /jail from/i)).length;
  return `<div class="box answer">
    ${v ? `<div class="big ${v[1]}">${v[0]}</div><div class="muted">${esc(v[2])}</div>` : ""}
    <div class="muted">Start ${esc(m.s || "-")} · block ${blockHtml(m)} · hit ${esc(m.h || "-")}</div>
    ${punishable(m,10) ? `<div>${punishText(m)}</div>` : ""}
    ${noteList(m, /whiffs vs|homing/i).map(x => `<div class="muted">${esc(x)}</div>`).join("")}
    ${kids.length ? `<div style="margin-top:6px">Depois de ${esc(m.c)}: o jab interrompe <b class="y">${out} de ${kids.length}</b> opções${unknown ? ` (${unknown} sem informação)` : ""}.</div>` : ""}
    ${clipBox(state.char.name, m)}
    <button class="chip" data-see="${esc(m.c)}" aria-label="Ver na movelist" title="Ver na movelist">🔍</button></div>`;
}

function branch(t, i, isRoot){
  const m = t.all[i], on = state.node === i, kids = t.kids.get(i) || [];
  return `<button class="node ${on?"on":""}" data-node="${i}">${chips({t:levels(m).slice(-1)[0] || ""})} ${seenCount(state.char.name, m.c) ? '<b class="y">●</b> ' : ""}<b>${esc(m.c)}</b>
      <span class="muted">${[m.s && esc(m.s), m.b && "block " + blockHtml(m)].filter(Boolean).join(" · ")}</span></button>
    ${on ? nodeAnswer(t, i, isRoot) : ""}
    ${kids.length ? `<div class="tree">${kids.map(k => `<div>${branch(t, k, false)}</div>`).join("")}</div>` : ""}`;
}

function flowsView(c){
  const t = tree(c.name);
  if (state.root === null || !t.kids.has(state.root)) state.root = t.roots[0] ?? null;
  const strings = state.root === null ? empty(seenOnly() ? "Ainda não marcaste strings deste adversário. Em Golpes, toca em «Vi na luta» nos golpes que apanhas, ou desliga o filtro." : "Sem strings nos dados.") :
    `<div class="muted">Strings que começam com</div>
     <div class="filters">${t.roots.map(i => `<button data-root="${i}" class="${state.root===i?"on":""}">${esc(t.all[i].c)}</button>`).join("")}</div>
     ${branch(t, state.root, true)}`;
  return guideFlows(c) + situationsView(c) + strings + pointsBox(c);
}

const writtenGuide = (name, key) => GUIDES[name][key].map(([title, items]) => `<h2>${title}</h2><div class="box">${items.map(([cmd, frame, text]) =>
  `<div class="tip"><div class="row"><strong>${cmd}</strong><span class="${frame.startsWith("−") ? "b" : "g"}">${frame}</span></div><div class="muted">${text}</div></div>`).join("")}</div>`).join("") +
  `<p class="muted">Resumo do guia de ${GUIDES[name].credit} do <a href="https://tekkendocs.com">TekkenDocs</a>. Frames: Wavu Wiki.</p>`;

// O melhor castigo a cada velocidade, sem repetições.
function myPunishers(crouching){
  const found = [];
  for (let f = 10; f <= 18; f++) { const p = punisher(f, crouching); if (p && !found.includes(p)) found.push(p); }
  return found;
}

function moveBlock(title, name, list, text){
  return list.length ? `<h2>${title}</h2><div class="box">${list.map(m => `<div class="tip"><div class="row"><strong>${esc(m.c)}</strong><span>${chips(m)}</span></div>
    <div class="muted">${text(m)}</div>${clipBox(name, m)}</div>`).join("")}</div>` : "";
}

// Guia do meu personagem: o escrito, quando existe; senão o que se calcula da frame data.
function myGuide(c){
  const all = MOVES[c.name] || [], l = lists(c.name);
  const speed = m => `${esc(m.s)} · ${damage(m)} dano`;
  const main = GUIDES[c.name] ? writtenGuide(c.name, "me") :
    `<div class="box muted">Ainda não há guia escrito para ${c.name}. Isto é calculado da frame data, só por frames e dano.</div>` +
    moveBlock("Castigo em pé", c.name, myPunishers(false), speed) +
    moveBlock("Castigo a levantar", c.name, myPunishers(true), speed) +
    moveBlock("Golpes de base", c.name, COMMON.map(cmd => all.find(m => m.c === cmd)).filter(Boolean), lowText);
  return `<button class="wide on" data-sub="matchups" style="margin:0 0 4px">Escolher adversário (matchups)</button>${main}` +
    section("Os meus lows", "Do mais rápido ao mais lento.", l.lows, lowText, "low") +
    section("Os meus homing", "Para quem faz muito sidestep.", l.homing, m => `Start ${esc(m.s || "-")}, block ${esc(m.b || "-")}`, "homing");
}

const matchupsView = () => `<h2>Jogo contra</h2>${searchBox(state.oppQuery, "Procurar adversário")}
  <p class="muted" style="margin-top:12px">Selo SSL/SSR: lado geral do sidestep, chart de @mezerdie.</p>`;

const opponentPicker = c => `<div class="box"><label class="muted" for="opp">Jogo contra</label>
  <select id="opp">${CHARS.map(x => `<option ${x.name === c.name ? "selected" : ""}>${x.name}</option>`).join("")}</select></div>`;

const guideView = c => state.mode === "mine" ? myGuide(c) : writtenGuide(c.name, "vs");

const charTabs = c => state.mode === "mine" ? [["guide","Guia"],["matchups","Matchups"],["moves","Golpes"]] : [["vs","VS"],["defense","Defesa"],["punish","Castigar"],["flows","Fluxos"],["moves","Golpes"], ...(GUIDES[c.name] ? [["guide","Guia"]] : [])];
const charView = c => ({vs:vsView, defense:defenseView, punish:punishView, flows:flowsView, moves:movesShell, guide:guideView, matchups:matchupsView})[state.sub](c);
