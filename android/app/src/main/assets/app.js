// Lado geral do sidestep: chart de @mezerdie publicado no TekkenDocs. "?" = não consta.
const SIDES = {
  SSR:["Alisa","Anna","Armor King","Asuka","Bryan","Clive","Dragunov","Eddy","Fahkumram","Jin","Jun","King","Kuma","Kunimitsu","Lars","Law","Leo","Lidia","Nina","Panda","Paul","Shaheen","Victor"],
  SSL:["Azucena","Claudio","Devil Jin","Feng","Heihachi","Jack-8","Kazuya","Lee","Leroy","Lili","Miary Zo","Raven","Reina","Steve","Xiaoyu","Yoshimitsu","Zafina"],
  SSC:["Hwoarang"], "?":["Bob","Roger Jr."]
};
const CHARS = Object.entries(SIDES).flatMap(([side,names]) => names.map(name => ({name,side})))
  .sort((a,b) => a.name.localeCompare(b.name))
  .map((c,i) => ({...c, hue:(i*47)%360}));
// Ícones dos separadores (o texto fica pequeno por baixo).
const ICONS = {chars:"👤", stats:"📈", progress:"⚔️", vs:"🆚", defense:"🛡️", punish:"👊", flows:"🔀", moves:"📜", guide:"📖", matchups:"🎯"};
const SIDE_TEXT = {SSR:"Em geral, sidestep para a direita (SSR).",SSL:"Em geral, sidestep para a esquerda (SSL).",SSC:"Depende da posição: normalmente foge-se para longe do peito.","?":"Sem informação no chart."};
const REPLIES = ["Jab","SSL","SSR","Defender","Duck"];
const KEY = "tekken-companion-v1";

// char = personagem aberto; mode "mine" = o meu (guia, matchups), "opp" = adversário.
const state = {tab:"chars", char:null, mode:"mine", back:null, sub:"vs", query:"", oppQuery:"", open:null, form:false};
const fresh = () => Object.assign(state, {vsQuery:"", sub:"vs", tile:0, dtile:"duck", seg:"p", root:null, node:null, form:false, open:null});
fresh();
const view = document.getElementById("view");

let db = load();
function load(){ try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function save(){ localStorage.setItem(KEY, JSON.stringify(db)); }
const entry = name => db[name] || (db[name] = {note:"", points:[]});

const esc = s => String(s).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
// Cartão próprio (cor + iniciais). Se existir img/<nome>.webp|png|jpg, a imagem fica por cima.
function nextImg(img){
  const rest = img.dataset.rest.split(",").filter(Boolean);
  if (!rest.length) return img.remove();
  img.dataset.rest = rest.slice(1).join(",");
  img.src = img.src.replace(/\.\w+(\?|$)/, "." + rest[0] + "$1");
}
const art = (c, badge) => `<div class="art" style="--h:${c.hue}">${badge ? `<span class="side ${c.side}">${c.side}</span>` : ""}
  ${c.name.split(/[ -]/).map(w=>w[0]).join("").slice(0,2)}
  <img src="img/${slug(c.name)}.webp?v=${IMGV}" data-rest="png,jpg" alt="" onerror="nextImg(this)"></div>`;
// O selo de sidestep só faz sentido na grelha de adversários.
const grid = (list, opp) => `<div class="grid">${list.map(c =>
  `<button class="char" data-${opp ? "opp" : "mine"}="${c.name}">${art(c,opp)}<div class="name">${c.name}</div></button>`).join("")}</div>`;
// Campo de procura por cima de uma grelha de personagens.
function searchGrid(key, opp){
  const input = document.getElementById("search");
  const filter = () => { state[key] = input.value;
    document.getElementById("list").innerHTML = grid(CHARS.filter(x => x.name.toLowerCase().includes(input.value.toLowerCase())), opp); };
  input.oninput = filter; filter();
}
const searchBox = (value, label) => `<input type="text" id="search" placeholder="${label}" aria-label="${label}" value="${esc(value)}"><div id="list" style="margin-top:10px"></div>`;

const moveReset = () => Object.assign(moveState, {filter:"all", query:"", exact:null, open:null});
function openMine(name, sub){
  localStorage.setItem(ME, name);
  state.char = CHARS.find(c => c.name === name); fresh(); moveReset();
  Object.assign(state, {mode:"mine", back:null, sub:sub || "guide"});
}
function openOpp(name){
  const back = !state.char ? null : state.mode === "mine" ? "mine" : state.back;
  state.char = CHARS.find(c => c.name === name); fresh(); moveReset();
  Object.assign(state, {mode:"opp", back, sub:"vs"});
}

// Respostas que ganham a mais opções do adversário.
function best(point){
  const score = REPLIES.map(r => [r, point.options.filter(o => o.ok.includes(r)).length]);
  const top = Math.max(...score.map(s => s[1]));
  return {top, replies: top ? score.filter(s => s[1] === top).map(s => s[0]) : []};
}

function pointCard(p){
  const b = best(p), open = state.open === p.id;
  const log = REPLIES.filter(r => p.log[r]).map(r => `${r}: ${p.log[r][0]} de ${p.log[r][0]+p.log[r][1]}`).join(" · ");
  return `<div class="box">
    <strong>${esc(p.title)}</strong>
    <div class="best">${b.replies.join(" / ") || "Sem resposta"}</div>
    <div class="muted">Cobre ${b.top} de ${p.options.length} opções.${log ? "<br>Em jogo: " + log : ""}</div>
    <button class="wide" data-open="${p.id}">${open ? "Esconder detalhe" : "Ver detalhe"}</button>
    ${open ? `<table><tr><th>Opção dele</th>${REPLIES.map(r=>`<th>${r}</th>`).join("")}</tr>
      ${p.options.map(o => `<tr><td>${esc(o.name)}</td>${REPLIES.map(r => o.ok.includes(r) ? '<td class="g">✓</td>' : '<td class="b">✗</td>').join("")}</tr>`).join("")}</table>
      <p class="muted" style="margin-top:10px">Usaste uma resposta num jogo? Regista o resultado:</p>
      ${REPLIES.map(r => `<div class="actions"><button data-point="${p.id}" data-reply="${r}" data-result="0">${r}: funcionou</button><button data-point="${p.id}" data-reply="${r}" data-result="1">${r}: levei</button></div>`).join("")}
      <button class="wide" data-del="${p.id}">Apagar este ponto</button>` : ""}
  </div>`;
}

const optionFields = () => `<div class="box opt"><input type="text" placeholder="Opção dele (ex.: terceiro golpe atrasado)">
  <div class="muted" style="margin-top:8px">O que ganha a esta opção:</div>
  ${REPLIES.map(r => `<label class="chk"><input type="checkbox" value="${r}">${r}</label>`).join("")}</div>`;

function pointsBox(c){
  const e = entry(c.name);
  return `<h2>Os meus pontos de decisão</h2>
  ${e.points.map(pointCard).join("") || '<div class="box muted">Ainda não há gaps registados contra esta personagem.</div>'}
  ${state.form ? `<div class="box"><input type="text" id="ptitle" placeholder="String e momento (ex.: depois do 2.º golpe)">
      <div id="opts" style="margin-top:8px">${optionFields()}${optionFields()}</div>
      <button class="wide" id="addopt">Mais uma opção</button><button class="wide on" id="savepoint">Guardar ponto</button>
      <p class="b" id="formerr"></p></div>`
    : '<button class="wide" id="newpoint">+ Novo ponto de decisão</button>'}
  <h2>As minhas notas</h2>
  <textarea id="note" placeholder="Castigos, whiff punish, hábitos...">${esc(e.note)}</textarea>`;
}

const ACC = "tekken-companion-contas";
function accounts(){ try { return JSON.parse(localStorage.getItem(ACC)) || {}; } catch { return {}; } }
const ewgfUrl = id => id ? "https://ewgf.gg/player/" + encodeURIComponent(id.replace(/[-\s]/g,"")) : "https://ewgf.gg";
const wankUrl = u => /^https:\/\/wank\.wavu\.wiki(\/|$)/.test(u) ? u : "https://wank.wavu.wiki";
function accountsBox(){
  const a = accounts();
  return `<h2>As minhas contas</h2><div class="box">
    <div class="muted">Tekken ID</div><input type="text" id="tid" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="ex.: 1234-abcd-5678" value="${esc(a.id || "")}">
    <button class="wide on" data-site="ewgf">O meu perfil no ewgf.gg</button>
    <div class="muted" style="margin-top:12px">Endereço da minha página no Wavu Wank</div>
    <input type="text" id="wurl" placeholder="https://wank.wavu.wiki/..." value="${esc(a.wank || "")}">
    <button class="wide on" data-site="wank">Abrir o Wavu Wank</button></div>`;
}

function progress(){
  const rows = Object.entries(db).map(([name,e]) => {
    let ok = 0, hit = 0;
    e.points.forEach(p => Object.values(p.log).forEach(([a,b]) => { ok += a; hit += b; }));
    return {name, points:e.points.length, ok, hit};
  }).filter(r => r.points);
  return `${fightsBox()}${accountsBox()}<h2>O que registei</h2>${rows.length ? `<div class="box"><table><tr><th>Adversário</th><th>Gaps</th><th>Funcionou</th><th>Levei</th></tr>
      ${rows.map(r => `<tr><td>${esc(r.name)}</td><td>${r.points}</td><td class="g">${r.ok}</td><td class="b">${r.hit}</td></tr>`).join("")}</table></div>`
    : '<div class="box muted">Regista gaps e resultados para veres aqui o teu progresso.</div>'}
  <h2>Cópia de segurança</h2>
  <textarea id="backup" placeholder="Exporta para copiar, ou cola aqui uma cópia e importa"></textarea>
  <div class="actions"><button id="export">Exportar</button><button id="import">Importar</button></div>
  <p class="muted" id="msg"></p>`;
}

function render(){
  const c = state.char, mine = state.mode === "mine";
  document.getElementById("back").hidden = !c;
  document.getElementById("title").textContent = !c ? {chars:"O meu personagem",progress:"As minhas lutas",stats:"A minha evolução"}[state.tab] :
    mine || !myChar() ? c.name : `${myChar()} vs ${c.name}`;
  const strip = document.getElementById("strip");
  strip.hidden = !c;
  if (c) strip.innerHTML = stripHtml(c);
  document.querySelector("nav").innerHTML = (c ? charTabs(c) : [["chars","Personagens"],["stats","Evolução"],["progress","Lutas"]])
    .map(([id,label]) => `<button data-${c ? "sub" : "tab"}="${id}" class="${(c ? state.sub : state.tab) === id ? "on" : ""}" aria-label="${label}"><span class="ic">${ICONS[id] || "•"}</span>${label}</button>`).join("");

  const star = document.getElementById("star");
  star.hidden = !(c && mine);
  if (c) { const on = favorites().includes(c.name); star.textContent = on ? "★" : "☆"; star.classList.toggle("on", on); }
  if (c) view.innerHTML = charView(c);
  else if (state.tab === "chars") {
    view.innerHTML = favoritesRow() + searchBox(state.query, "Escolhe o personagem com que jogas") + versionLine();
    searchGrid("query", false);
  }
  else if (state.tab === "stats") view.innerHTML = statsView();
  else view.innerHTML = progress();
  if (c && state.sub === "matchups") searchGrid("oppQuery", true);
  if (c && state.sub === "moves" && document.getElementById("mlist")) renderMoveList();
  if (c && state.sub === "vs") renderVsSearch();
}

// Botão "voltar" do Android: devolve false quando já não há para onde recuar.
function goBack(){
  if (!state.char) return false;
  const home = state.mode === "mine" ? "guide" : "vs";
  if (state.form) state.form = false;
  else if (state.sub !== home) state.sub = home;
  else if (state.mode === "opp" && state.back === "mine" && myChar()) openMine(myChar(), "matchups");
  else state.char = null;
  render(); return true;
}

function savePoint(){
  const title = document.getElementById("ptitle").value.trim();
  const options = [...document.querySelectorAll(".opt")].map(box => ({
    name: box.querySelector("input[type=text]").value.trim(),
    ok: [...box.querySelectorAll("input:checked")].map(i => i.value)
  })).filter(o => o.name);
  if (!title || !options.length) {
    document.getElementById("formerr").textContent = "Falta o nome da string ou pelo menos uma opção.";
    return;
  }
  entry(state.char.name).points.push({id:Date.now(), title, options, log:{}});
  save(); state.form = false; render();
}

function importData(){
  const msg = document.getElementById("msg");
  try {
    const data = JSON.parse(document.getElementById("backup").value);
    const valid = data && !Array.isArray(data) && Object.values(data).every(e => typeof e.note === "string" &&
      Object.values(e.moves || {}).every(t => t in TAGS) &&
      e.points.every(p => Number.isInteger(p.id) && typeof p.title === "string" && p.log &&
        p.options.every(o => typeof o.name === "string" && Array.isArray(o.ok))));
    if (!valid) throw new Error();
    Object.values(data).forEach(e => e.points.forEach(p => Object.keys(p.log).forEach(r => {
      p.log[r] = [Number(p.log[r][0])||0, Number(p.log[r][1])||0]; })));
    if (!confirm("Substituir os dados actuais por esta cópia?")) return;
    db = data; save(); render();
    document.getElementById("msg").textContent = "Cópia importada.";
  } catch { msg.textContent = "O texto não é uma cópia válida."; }
}

view.addEventListener("change", e => {
  if (e.target.id !== "opp") return;
  const sub = state.sub;
  openOpp(e.target.value);
  if (sub === "punish" || sub === "defense") state.sub = sub;
  render(); view.scrollTop = 0;
});

view.addEventListener("input", e => {
  if (e.target.id === "vsearch") { state.vsQuery = e.target.value; document.getElementById("vsres").style.display = state.vsQuery.trim() ? "" : "none"; renderVsSearch(); }
  if (e.target.id === "msearch") { moveState.query = e.target.value; moveState.open = null; moveState.exact = null; renderMoveList(); }
  if (e.target.id === "tid" || e.target.id === "wurl") localStorage.setItem(ACC, JSON.stringify({
    id: document.getElementById("tid").value.trim(), wank: document.getElementById("wurl").value.trim() }));
  if (e.target.id === "note") { entry(state.char.name).note = e.target.value; save(); }
});

document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.clip) return toggleClip(b);
  if (d.oki) return openOkizeme(d.oki, d.cmd);
  if (b.id === "addopt") return document.getElementById("opts").insertAdjacentHTML("beforeend", optionFields());
  if (b.id === "savepoint") return savePoint();
  if (b.id === "import") return importData();
  if (b.id === "export") {
    const t = document.getElementById("backup");
    t.value = JSON.stringify(db); t.select(); document.execCommand("copy");
    document.getElementById("msg").textContent = "Copiado. Cola num sítio seguro.";
    return;
  }
  if (d.site) { const a = accounts(); location.href = d.site === "ewgf" ? ewgfUrl(a.id || "") : wankUrl(a.wank || ""); return; }
  if (b.id === "star") { toggleFavorite(state.char.name); return render(); }
  if (b.id === "savekey") {
    const key = document.getElementById("ekey").value.trim();
    if (!hasBridge()) fightsMessage = "Só funciona na app instalada no telemóvel.";
    else if (!key) fightsMessage = "Escreve a chave primeiro (cola-a no campo acima).";
    else if (!Android.setKey(key) || !Android.hasKey()) fightsMessage = "Não consegui guardar a chave no telemóvel.";
    else fightsMessage = `Chave guardada (${keyText()}).`;
    return refreshProfile();
  }
  if (b.id === "fetch") { syncWavu(); return refreshProfile(); }
  if (b.id === "ewgfbtn") { requestEwgf(); return refreshProfile(); }
  if (d.schar || d.period) { if (d.schar) state.statChar = d.schar; if (d.period) state.period = d.period; return refreshProfile(); }
  if (d.mopp) {
    // matchup aberto a partir da evolução: o personagem da estatística passa a ser o meu
    if (CHARS.some(c => c.name === d.mine2)) localStorage.setItem(ME, d.mine2);
    openOpp(d.mopp); render(); view.scrollTop = 0; return;
  }
  if (b.id === "sonly") {
    localStorage.setItem(ONLY, seenOnly() ? "0" : "1"); state.root = null; state.node = null;
    // o filtro "Vistos" só existe com o interruptor ligado
    moveState.filter = seenOnly() ? "seen" : moveState.filter === "seen" ? "all" : moveState.filter;
    const scroll = view.scrollTop; render(); view.scrollTop = scroll; return;
  }
  if (d.hit || d.unhit) {
    const cmd = d.hit || d.unhit, e = entry(d.of), seen = e.seen || (e.seen = {});
    seen[cmd] = Math.max(0, seenCount(d.of, cmd) + (d.hit ? 1 : -1));
    if (!seen[cmd]) delete seen[cmd];
    save();
    const scroll = view.scrollTop; render(); view.scrollTop = scroll; return;
  }
  if (d.see && d.of && state.char?.name !== d.of) openOpp(d.of);
  if (d.see) { state.sub = "moves"; Object.assign(moveState, {filter:"all", query:"", exact:d.see, open:MOVES[state.char.name].findIndex(m => m.c === d.see)}); render(); view.scrollTop = 0; return; }
  if (d.goto) { state.sub = "moves"; Object.assign(moveState, {filter:d.goto, query:"", exact:null, open:null}); render(); view.scrollTop = 0; return; }
  if (movesClick(d)) return;
  const scroll = view.scrollTop;
  let keep = false;
  if (d.fopp !== undefined && !d.tab) { state.fightOpp = d.fopp; return refreshProfile(); }
  if (d.tab) {
    // o ⚔️ do ecrã de um adversário filtra as lutas contra ele; os separadores de baixo mostram todas
    state.fightOpp = d.fopp || ""; state.tab = d.tab; state.char = null; state.form = false;
    // ao abrir as lutas ou a evolução, actualiza se a base tiver mais de 2 minutos
    if ((d.tab === "progress" || d.tab === "stats") && hasBridge() && myId() && !(hist().at > Date.now() - 120000)) syncWavu();
  }
  else if (d.mine) openMine(d.mine);
  else if (d.opp) openOpp(d.opp);
  else if (d.tile) { state.tile = Number(d.tile); keep = true; }
  else if (d.dtile) { state.dtile = d.dtile; keep = true; }
  else if (d.def) {
    const e = entry(state.char.name), marks = e.def || (e.def = {}), v = Number(d.val);
    if (marks[d.def] === v) delete marks[d.def]; else marks[d.def] = v;
    save(); keep = true;
  }
  else if (d.seg) state.seg = d.seg;
  else if (d.root) { state.root = Number(d.root); state.node = null; keep = true; }
  else if (d.node) { state.node = state.node === Number(d.node) ? null : Number(d.node); keep = true; }
  else if (d.sub) { state.sub = d.sub; state.form = false; moveState.exact = null; moveState.open = null; }
  else if (b.id === "back") { goBack(); return; }
  else if (b.id === "newpoint") { state.form = true; keep = true; }
  else if (d.open) { state.open = state.open === Number(d.open) ? null : Number(d.open); keep = true; }
  else if (d.reply) {
    const p = entry(state.char.name).points.find(p => p.id === Number(d.point));
    (p.log[d.reply] || (p.log[d.reply] = [0,0]))[Number(d.result)]++; save(); keep = true;
  }
  else if (d.del) {
    if (!confirm("Apagar este ponto de decisão?")) return;
    const en = entry(state.char.name);
    en.points = en.points.filter(p => p.id !== Number(d.del)); save(); keep = true;
  }
  render(); view.scrollTop = keep ? scroll : 0;
});
// Ao abrir: começa na escolha de personagem; com Tekken ID, actualiza as lutas em fundo pelo Wavu Wank.
if (hasBridge() && myId()) syncWavu();
// Com as lutas ou a evolução abertas, actualiza de 5 em 5 minutos (uma página de ~30 KB).
setInterval(() => {
  if (document.visibilityState === "visible" && !state.char && ["progress","stats"].includes(state.tab) && hasBridge() && myId()) syncWavu();
}, 300000);
render();
