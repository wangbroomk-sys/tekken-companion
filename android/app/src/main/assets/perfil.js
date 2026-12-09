// Favoritos, últimas lutas (ewgf.gg) e golpes habituais de cada adversário.
const FAV = "tekken-companion-favoritos", LAST = "tekken-companion-ultimo-pedido";
const stored = (key, other) => { try { return JSON.parse(localStorage.getItem(key)) || other; } catch { return other; } };

// ---- Favoritos ----
const favorites = () => stored(FAV, []).filter(n => CHARS.some(c => c.name === n)).slice(0,5);
function toggleFavorite(name){
  const list = favorites();
  if (list.includes(name)) localStorage.setItem(FAV, JSON.stringify(list.filter(n => n !== name)));
  else if (list.length < 5) localStorage.setItem(FAV, JSON.stringify([...list, name]));
  else alert("Já tens 5 favoritos. Retira um primeiro (abre-o e toca na estrela).");
}
function favoritesRow(){
  const list = favorites();
  return `<div class="favs">${[0,1,2,3,4].map(i => {
    const c = CHARS.find(x => x.name === list[i]);
    return c ? `<button data-mine="${c.name}">${art(c)}<span>${c.name}</span></button>` : '<div class="slot">☆</div>';
  }).join("")}</div>${list.length ? "" : '<p class="muted" style="margin-bottom:10px">Abre o teu personagem e toca na estrela para o juntares aos 5 favoritos.</p>'}`;
}

// ---- Lutas ----
// Ids de personagem do código público (arquivado) do ewgf.gg; ids novos aparecem como número.
const CHAR_IDS = {0:"Paul",1:"Law",2:"King",3:"Yoshimitsu",4:"Hwoarang",5:"Xiaoyu",6:"Jin",7:"Bryan",8:"Kazuya",9:"Steve",10:"Jack-8",11:"Asuka",12:"Devil Jin",13:"Feng",14:"Lili",15:"Dragunov",16:"Leo",17:"Lars",18:"Alisa",19:"Claudio",20:"Shaheen",21:"Nina",22:"Lee",23:"Kuma",24:"Panda",28:"Zafina",29:"Leroy",32:"Jun",33:"Reina",34:"Azucena",35:"Victor",36:"Raven",38:"Eddy",39:"Lidia",40:"Heihachi",41:"Clive",42:"Anna",43:"Fahkumram",44:"Armor King"};
const cleanId = id => String(id || "").replace(/[^a-z0-9]/gi,"").toLowerCase();

function charName(value){
  if (typeof value === "string" && !/^\d+$/.test(value)) {
    const known = CHARS.find(c => slug(c.name) === slug(value));
    return known ? known.name : value;
  }
  return CHAR_IDS[Number(value)] || `Personagem #${value}`;
}

// Aceita nomes como player1PolarisId, p1_tekken_id ou player1_polaris_id.
function field(record, player, names){
  const flat = {};
  Object.entries(record).forEach(([k,v]) => flat[k.toLowerCase().replace(/[^a-z0-9]/g,"")] = v);
  for (const prefix of player ? [`player${player}`, `p${player}`] : [""])
    for (const n of names) if (flat[prefix+n] !== undefined && flat[prefix+n] !== null) return flat[prefix+n];
}

function findList(data){
  if (Array.isArray(data)) return data;
  for (const v of Object.values(data || {})) {
    if (Array.isArray(v) && v.length && typeof v[0] === "object") return v;
    if (v && typeof v === "object" && !Array.isArray(v)) { const inner = findList(v); if (inner.length) return inner; }
  }
  return [];
}

// Transforma a resposta em lutas vistas do meu lado, da mais recente para a mais antiga.
function readFights(data, myId){
  const mine = cleanId(myId);
  return findList(data).map(r => {
    const side = [1,2].map(p => ({
      id: cleanId(field(r,p,["polarisid","tekkenid","id","userid"])),
      name: String(field(r,p,["name","username"]) || "?"),
      char: field(r,p,["char","characterid","charaid","character","chara","charactername","charaname","charname"]),
      rounds: Number(field(r,p,["roundswon","rounds"]) ?? NaN)
    }));
    const me = side.findIndex(s => s.id && s.id === mine);
    if (me < 0 || side[1-me].char === undefined) return null;
    const you = side[me], him = side[1-me];
    const winner = Number(field(r,0,["winner"]));
    const won = you.rounds !== him.rounds && !isNaN(you.rounds) && !isNaN(him.rounds) ? you.rounds > him.rounds
      : winner === 1 || winner === 2 ? winner === me+1 : null;
    const raw = field(r,0,["date","battleat","timestamp","playedat","createdat"]);
    const time = /^\d+(\.\d+)?$/.test(String(raw)) ? Number(raw) * (Number(raw) < 1e12 ? 1000 : 1) : Date.parse(raw) || 0;
    return {opponent:him.name, id:him.id || him.name, char:charName(him.char), myChar:charName(you.char ?? "?"), won,
      score: isNaN(you.rounds) || isNaN(him.rounds) ? "" : `${you.rounds}-${him.rounds}`, time};
  }).filter(Boolean).sort((a,b) => b.time - a.time);
}

function summary(all){
  const last = all.slice(0,10);
  const group = key => {
    const map = new Map();
    last.forEach(f => map.set(f[key], [...(map.get(f[key]) || []), f]));
    return [...map.values()].sort((a,b) => b.length - a.length);
  };
  // "1 and doner": uma única luta contigo em tudo o que a API devolveu.
  const once = f => all.filter(x => x.id === f.id).length === 1;
  const players = group("id");
  return {last, chars:group("char"), regulars:players.filter(g => !once(g[0])), doners:players.filter(g => once(g[0])).map(g => g[0])};
}

let fightsMessage = "", histMessage = "";
const myId = () => cleanId(accounts().id);
// O ewgf.gg distingue maiúsculas: o ID é enviado tal como foi escrito, só sem traços nem espaços.
const sentId = () => String(accounts().id || "").replace(/[^a-z0-9]/gi,"");
const keyText = () => { const [n, p] = Android.keyInfo().split("|"); return `${n} caracteres, começa em ${p}`; };
const hasBridge = () => typeof Android !== "undefined";
const sources = () => { const s = stored(LAST, {}); return typeof s === "object" && s ? s : {}; };
const noteSource = (name, info) => localStorage.setItem(LAST, JSON.stringify({...sources(), [name]: {at:Date.now(), ...info}}));

// ---- Base de dados das minhas lutas ----
// Fonte principal: a página de jogador do Wavu Wank (500 lutas por página, com rating). O ewgf.gg é opcional.
// Cada luta: t (segundos), mc/oc personagens, mr/or rating antes, md/od variação, a/b rondas, w ganhei, on/oid adversário.
const HIST = "tekken-companion-historico", PAGE = 500;
const hist = () => { const h = stored(HIST, null); return h && h.id === myId() ? h : {id:myId(), fights:[], complete:false, at:0}; };
const saveHist = h => { h.at = Date.now(); localStorage.setItem(HIST, JSON.stringify(h)); };
const CHAR_ALIAS = {"roger":"Roger Jr."};
const charOf = name => CHAR_ALIAS[slug(String(name))] || charName(name);

function decodeHtml(s){
  return String(s).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&quot;/g,'"').replace(/&#39;/g,"'")
    .replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&").replace(/[\u200b-\u200d\ufeff]/g,"").trim();
}

// Lê as linhas da tabela do Wavu Wank. Devolve [] se o formato mudar.
function parseWavu(html, mine){
  const out = [];
  for (const [row] of String(html).matchAll(/<tr[\s\S]*?<\/tr>/g)) {
    const t = Number((row.match(/printDateTime\((\d+)\)/) || [])[1]);
    const cell = cls => (row.match(new RegExp(`<td class="${cls}">([\\s\\S]*?)</td>`)) || [])[1] || "";
    const side = html => ({
      id: cleanId((html.match(/href="\/player\/([^"]+)"/) || [])[1]),
      name: decodeHtml((html.match(/href="\/player\/[^"]+">([^<]*)</) || [])[1] || "?"),
      char: charOf(decodeHtml((html.match(/<span class="char">([^<]*)<\/span>/) || [])[1] || "?")),
      rating: Number((html.match(/<span class="rating">\s*(\d+)/) || [])[1]) || null,
      delta: (d => d === undefined ? null : Number(d))((html.match(/<span class="rating">[\s\S]*?<span class="\w+">\s*([+-]?\d+)/) || [])[1])
    });
    const [a, b] = (cell("result").match(/(\d+)\s*-\s*(\d+)/) || []).slice(1).map(Number);
    let me = side(cell("left")), him = side(cell("right")), ra = a, rb = b;
    if (him.id === mine) { [me, him] = [him, me]; [ra, rb] = [b, a]; }
    if (!t || me.id !== mine || isNaN(ra)) continue;
    out.push({src:"w", t, mc:me.char, mr:me.rating, md:me.delta, oc:him.char, on:him.name, oid:him.id || him.name, or:him.rating, od:him.delta, a:ra, b:rb, w:ra > rb});
  }
  return out;
}

// Junta lutas à base. Mesma fonte: só a mesma hora exacta é repetida (os rematches seguidos são lutas diferentes).
// Entre o ewgf.gg e o Wavu, a mesma luta contra o mesmo adversário pode vir com segundos de diferença: margem de 30 s.
function mergeHist(h, rows){
  let added = 0;
  const byOpp = new Map();
  h.fights.forEach(f => byOpp.set(f.oid, [...(byOpp.get(f.oid) || []), f]));
  rows.forEach(r => {
    const same = (byOpp.get(r.oid) || []).find(f => f.t === r.t || (f.src !== r.src && Math.abs(f.t - r.t) <= 30));
    if (same) { if (same.mr == null && r.mr != null) Object.assign(same, r); return; }
    h.fights.push(r); byOpp.set(r.oid, [...(byOpp.get(r.oid) || []), r]); added++;
  });
  h.fights.sort((x,y) => y.t - x.t);
  return added;
}

// Sincronização: a página mais recente; se vier tudo novo (ou o histórico ainda não está completo), recua com ?before=.
let sync = null;
function syncWavu(){
  if (!hasBridge()) { histMessage = "Só funciona na app instalada no telemóvel."; return; }
  if (!myId()) { histMessage = "Escreve o teu Tekken ID em As minhas contas."; return; }
  if (sync) return;
  sync = {pages:0, added:0}; histMessage = "A actualizar pelo Wavu Wank...";
  Android.fetchWavuPlayer(sentId(), "");
}

function onWavuPlayer(status, html, before){
  if (!sync) sync = {pages:0, added:0};
  const h = hist();
  // O Wavu protege as páginas antigas (?before=) com o Cloudflare: a app fica com as últimas 500 e acumula daí para a frente.
  if (before && status !== 200) {
    h.olderBlocked = true; saveHist(h);
    histMessage = `${sync.added} lutas novas. As páginas mais antigas do Wavu Wank não abrem fora do browser; a app guarda tudo daqui para a frente.`;
    noteSource("wavu", {status:200, n:sync.added}); sync = null; return refreshProfile();
  }
  if (status !== 200) {
    histMessage = status === 404 ? `O Wavu Wank não encontrou o Tekken ID ${sentId()}.` : status === 0 ? `Sem ligação ao Wavu Wank (${html}).` : `O Wavu Wank respondeu com erro ${status}.`;
    noteSource("wavu", {status}); sync = null; return refreshProfile();
  }
  const rows = parseWavu(html, myId());
  if (!rows.length && /<tr/.test(html)) {
    histMessage = "Recebi a página do Wavu Wank mas não a consegui ler (o site pode ter mudado). Avisa-me.";
    noteSource("wavu", {status:"formato"}); sync = null; return refreshProfile();
  }
  const added = mergeHist(h, rows);
  sync.pages++; sync.added += added;
  if (rows.length < PAGE) h.complete = true; // a página já tem o histórico todo
  saveHist(h);
  // Só recua se a página veio toda nova (pode haver um buraco) e o Wavu ainda não recusou páginas antigas.
  const next = rows.length >= PAGE && added === rows.length && !h.olderBlocked && sync.pages < 30 ? Math.min(...rows.map(r => r.t)) : 0;
  if (next && (!before || next < Number(before))) {
    histMessage = `A importar o histórico... ${h.fights.length} lutas até agora.`;
    setTimeout(() => Android.fetchWavuPlayer(sentId(), String(next)), 1000); // um pedido de cada vez, como o Wavu pede
  } else {
    histMessage = sync.added ? `${sync.added} lutas novas.` : "Sem lutas novas.";
    noteSource("wavu", {status, n:sync.added}); sync = null;
  }
  refreshProfile();
}

// ---- ewgf.gg (manual) ----
function requestEwgf(){
  if (!hasBridge()) { fightsMessage = "Só funciona na app instalada no telemóvel."; return; }
  if (!myId()) { fightsMessage = "Escreve o teu Tekken ID em As minhas contas."; return; }
  if (!Android.hasKey()) { fightsMessage = "Guarda primeiro a chave do ewgf.gg."; return; }
  fightsMessage = "A pedir ao ewgf.gg..."; Android.fetchBattles(sentId());
}

function onEwgf(status, body){
  const why = {0:"Sem ligação à internet.",401:"Chave recusada (401). Confirma a chave.",403:"O ewgf.gg recusou o pedido (403). Pode ser o teu plano ou a chave.",404:`O ewgf.gg não encontrou o Tekken ID ${sentId()} (404). Confirma as maiúsculas e minúsculas.`,429:"Demasiados pedidos. Espera um pouco."};
  noteSource("ewgf", {status});
  if (status !== 200) fightsMessage = why[status] || `O ewgf.gg respondeu com erro ${status}.`;
  else {
    try {
      const fights = readFights(JSON.parse(body), myId());
      const rows = fights.map(f => { const [a, b] = f.score.split("-").map(Number);
        return {src:"e", t:Math.round(f.time/1000), mc:f.myChar, mr:null, md:null, oc:f.char, on:f.opponent, oid:f.id, or:null, od:null, a, b, w:f.won}; });
      const h = hist(), added = mergeHist(h, rows); saveHist(h);
      fightsMessage = `ewgf.gg: ${fights.length} lutas recebidas, ${added} novas. (O plano gratuito do ewgf.gg vem atrasado.)`;
    } catch { fightsMessage = "A resposta do ewgf.gg não veio no formato esperado."; }
  }
  refreshProfile();
}

const refreshProfile = () => {
  if (state.char || !["progress","stats"].includes(state.tab)) return;
  const scroll = view.scrollTop; render(); view.scrollTop = scroll;
};

// Lutas da base no formato que o resumo usa.
const asFights = h => h.fights.map(f => ({opponent:f.on, id:f.oid, char:f.oc, myChar:f.mc, won:f.w, score:`${f.a}-${f.b}`, time:f.t*1000, md:f.md}));
const shortDate = t => new Date(t).toLocaleString("pt-PT", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"});
const signed = n => n == null ? "" : n > 0 ? `+${n}` : String(n);

function fightsBox(){
  const h = hist(), key = hasBridge() && Android.hasKey(), src = sources();
  const when = x => x ? `${x.status === 200 ? "ok" : "erro " + x.status} às ${new Date(x.at).toLocaleTimeString("pt-PT")}` : "ainda não";
  const status = `<div class="muted" style="margin-top:8px">Tekken ID: <b class="${myId() ? "" : "b"}">${myId() ? esc(sentId()) : "falta (escreve-o em As minhas contas, mais abaixo)"}</b><br>
    Wavu Wank: ${when(src.wavu)} · ${h.fights.length} lutas guardadas${h.complete ? " (histórico completo)" : h.olderBlocked ? " (desde " + new Date(Math.min(...h.fights.map(f => f.t)) * 1000).toLocaleDateString("pt-PT") + ")" : ""}</div>`;
  const ewgf = `<details><summary>ewgf.gg (opcional, manual)</summary>
    <div class="muted">Chave em ewgf.gg › Settings › Developer. Fica só neste telemóvel e não entra na cópia de segurança. O plano gratuito devolve 50 lutas e vem atrasado.</div>
    <input type="password" id="ekey" placeholder="ewgf_..." autocomplete="off" autocapitalize="off" spellcheck="false">
    <button class="wide" id="savekey">Guardar chave</button>
    <div class="muted">Chave: <b class="${key ? "g" : ""}">${key ? esc(keyText()) : "não guardada"}</b> · último pedido: ${when(src.ewgf)}</div>
    <button class="wide" id="ewgfbtn">Pedir ao ewgf.gg</button></details>`;
  let results = "";
  // Com um personagem escolhido, só contam as lutas feitas com ele.
  // Aberto a partir do ecrã de um adversário: só as lutas contra ele.
  const mine = myChar(), vs = state.fightOpp || "";
  const list = h.fights.filter(f => (!mine || f.mc === mine) && (!vs || f.oc === vs));
  const scope = `${mine ? `com <b>${esc(mine)}</b>` : ""}${vs ? ` contra <b>${esc(vs)}</b>` : ""}`;
  const clear = vs ? ` <button class="chip" data-fopp="" aria-label="Ver contra todos" title="Ver contra todos">✕ ${esc(vs)}</button>` : "";
  if (h.fights.length && !list.length) results = `<div class="box muted">Ainda não há lutas guardadas ${scope}.${clear}</div>`;
  if (list.length) {
    const s = summary(asFights({fights:list}));
    const wins = s.last.filter(f => f.won === true).length, losses = s.last.filter(f => f.won === false).length;
    const record = g => `${g.filter(f => f.won === true).length}V ${g.filter(f => f.won === false).length}D`;
    const top = s.chars[0] && CHARS.find(c => c.name === s.chars[0][0].char);
    results = `<div class="box"><div class="big"><span class="g">${wins}V</span> <span class="b">${losses}D</span></div>
        <div class="muted">${scope ? `Só ${scope} (${list.length} de ${h.fights.length} lutas) · ` : ""}últimas ${s.last.length} · actualizado em ${new Date(h.at).toLocaleString("pt-PT")}${clear}</div>
        ${s.last.map(f => { const known = CHARS.some(c => c.name === f.char);
          return `<${known ? `button data-mopp="${esc(f.char)}" data-mine2="${esc(f.myChar)}"` : "div"} class="tip row fightrow"><div><strong>${esc(f.opponent)}</strong>
            <div class="muted">${esc(f.myChar)} vs ${esc(f.char)} · ${shortDate(f.time)}${known ? " · ▶ matchup" : ""}</div></div>
          <div style="text-align:right"><strong class="${f.won ? "g" : f.won === false ? "b" : ""}">${f.won ? "V" : f.won === false ? "D" : "?"} ${f.score}</strong>
            ${f.md != null ? `<div class="muted">${signed(f.md)}</div>` : ""}</div></${known ? "button" : "div"}>`; }).join("")}
        <button class="wide" data-tab="stats">Ver a minha evolução</button></div>
      <h2>Quem aparece mais</h2><div class="box">${s.chars.map(g => `<div class="tip"><div class="row"><strong>${esc(g[0].char)} × ${g.length}</strong><span class="muted">${record(g)}</span></div>
          <div class="muted">${[...new Set(g.map(f => esc(f.opponent)))].join(", ")}</div></div>`).join("")}</div>
      ${s.regulars.length ? `<h2>Jogadores repetidos</h2><div class="box">${s.regulars.map(g => `<div class="tip"><div class="row"><strong>${esc(g[0].opponent)}</strong><span class="muted">${record(g)}</span></div>
          <div class="muted">${[...new Set(g.map(f => esc(f.char)))].join(", ")}</div></div>`).join("")}</div>` : ""}
      <h2>1 and doners (${s.doners.length})</h2><div class="box">${s.doners.map(f => `<div class="tip row"><span>${esc(f.opponent)} <span class="muted">${esc(f.char)}</span></span>
          <span class="${f.won ? "g" : "b"}">${f.won ? "ganhaste e fugiu" : f.won === false ? "ganhou e fugiu" : "1 luta"}</span></div>`).join("") || '<div class="muted">Nenhum.</div>'}</div>
      ${top ? `<h2>Matchup mais frequente: ${top.name}</h2><button class="wide on" data-mopp="${top.name}" data-mine2="${esc(mine || s.last[0].myChar)}">Abrir ${esc(mine || s.last[0].myChar)} vs ${top.name}</button>` : ""}`;
  }
  return `<h2>As minhas últimas lutas</h2><div class="box">
    <button class="wide on" id="fetch">Actualizar lutas (Wavu Wank)</button>${status}
    ${[histMessage, fightsMessage].filter(Boolean).map(m => `<p class="muted" style="margin-top:8px">${esc(m)}</p>`).join("")}
    ${ewgf}</div>${results}`;
}

// ---- Golpes habituais ----
// Os resultados do ewgf.gg não dizem que golpes foram usados: esta lista é uma estimativa
// que passa a ser ordenada pelo que registas com "Apanhei com este".
const COMMON = ["df+1","1","d+1","df+2","db+4","db+3","f+4","d+4","uf+4","b+4"];
const seenCount = (name, cmd) => Number(db[name]?.seen?.[cmd]) || 0;

function dodge(name, m){
  const out = [];
  const tag = myTag(name, m.c);
  if (tag) out.push(`Tu: ${TAGS[tag]}`);
  if (hasNote(m,/homing/i)) out.push("Homing: não faças sidestep");
  else {
    out.push(...noteList(m, /whiffs vs (ss|sw)/i));
    if (m.tl) out.push(`Apanha SSR até ${m.tl}f`);
    if (m.tr) out.push(`Apanha SSL até ${m.tr}f`);
  }
  const side = CHARS.find(c => c.name === name).side;
  return out.join(" · ") || `Sem dados deste golpe${side === "?" ? "" : ` (em geral: ${side})`}`;
}

function followUps(name, m){
  const next = (MOVES[name] || []).filter(x => x.c && x.c.startsWith(m.c + ",") && levels(x).length === levels(m).length + 1);
  if (!next.length) return "Não tem seguimento";
  return next.map(x => { const v = verdict(x); return `${x.c}: ${v[0].toLowerCase()}`; }).join(" · ");
}

function habits(name){
  const all = MOVES[name] || [];
  const marked = all.filter(m => seenCount(name, m.c));
  const common = COMMON.map(cmd => all.find(m => m.c === cmd)).filter(m => m && !marked.includes(m));
  const list = [...marked.sort((a,b) => seenCount(name,b.c) - seenCount(name,a.c)), ...common].slice(0,8);
  if (!list.length) return "";
  const colour = m => blockValue(m) > 0 ? "g" : "";
  return `<div class="box"><div class="muted">Estimativa: golpes de base. O que registares sobe para o topo. Sidestep: ✓ evita · ✗ apanha · ~ só pelo chart geral · ? sem dados (marca na movelist).</div>
    ${list.map(m => `<div class="tip"><div class="row"><strong>${esc(m.c)}</strong><span>${chips(m)}</span></div>
      <div class="frames"><span>Start ${esc(m.s || "-")}</span><span class="${colour(m)}">Block ${blockHtml(m)}</span><span>Whiff ${esc(m.r || "-")}</span></div>
      <div class="muted"><b>Sidestep:</b> ${stepSummary(name, m)}<br><b>Gap:</b> ${esc(followUps(name, m))}</div>
      ${clipBox(name, m)}
      <button class="chip" data-hit="${esc(m.c)}" data-of="${name}" aria-label="Vi na luta" title="Vi na luta">👁 ${seenCount(name, m.c) ? "×" + seenCount(name, m.c) : "+"}</button>
      <button class="chip" data-see="${esc(m.c)}" data-of="${name}" aria-label="Ver na movelist" title="Ver na movelist">🔍</button></div>`).join("")}</div>`;
}
