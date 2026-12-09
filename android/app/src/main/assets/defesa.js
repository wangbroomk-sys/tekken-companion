// Defesa: em cada string do adversário, se o último golpe dá para baixar, fazer parry, sabaki ou power crush.
// Notas da Wavu Wiki numa linha de string falam do último golpe dessa linha:
//   "Interrupt with iN from 1st block" = com a string bloqueada, um golpe iN chega antes; o golpe dele chega no frame N+1.
//   "Jail from 1st block" ou "cannot be interrupted" = não há buraco; conta como frame 1.
// Um parry psA~B carregado no frame t está activo de t-1+A a t-1+B.
const ord = n => n + ".º";
const lastToken = m => (levels(m).slice(-1)[0] || "").trim();
const hitLevel = m => { const t = lastToken(m).toLowerCase(); return /^t/.test(t) && /\(h\)/.test(t) ? "th" : levelOf(t); };
const isThrow = m => /^t/i.test(lastToken(m)) || lastLevel(m) === "t";
// Botões do último golpe (1 e 2 = murros, 3 e 4 = pontapés). [] = não se sabe.
const limbOf = m => [...new Set(((m.c || "").split(",").pop().match(/[1-4]/g) || []))].sort();

function gapInfo(m){
  const g = {n:null, jail:false, atk:false, jailDelay:null, delay:0, duck:false};
  (m.no || []).forEach(x => {
    const i = x.match(/interrupt with i(\d+)(?:\s+from\s+\w+\s+(\w+))?/i);
    if (i && (!i[2] || /block/i.test(i[2])) && g.n === null) g.n = Number(i[1]);
    if (/^jails?\b(?! attack)|jail from \w+ block|cannot be interrupted/i.test(x)) {
      g.jail = true; const d = x.match(/with (\d+)F delay/i); if (d) g.jailDelay = Number(d[1]);
    }
    if (/jail from \w+ attack|jails attack inputs/i.test(x)) g.atk = true;
    const d = x.match(/move can be delayed(?: by)? (\d+)/i); if (d) g.delay = Math.max(g.delay, Number(d[1]));
    if (/^duckable/i.test(x)) g.duck = true;
  });
  if (g.n === null && !g.jail && !g.atk) {
    // Sem nota da wiki: estima a partir do startup de cada hit (campo "sa", 2.º conta desde que o anterior toca).
    // gap = startup do hit - (recovery do golpe anterior + vantagem dele na defesa). Testado contra as notas: ±1 frame.
    const gap = estGap(m);
    if (gap !== null) { g.est = true; if (gap <= 1) g.jail = true; else g.n = gap - 1; }
  }
  g.H = g.n !== null ? g.n + 1 : g.jail || g.atk ? 1 : null;
  return g;
}

// Golpe anterior da string (o prefixo antes da última vírgula), por personagem.
const prevCache = new Map();
function prevOf(m){
  if (!prevCache.size) for (const name in MOVES) { const by = new Map(MOVES[name].map(x => [x.c, x])); MOVES[name].forEach(x => { const c = x.c || "", k = c.lastIndexOf(","); if (k > 0 && by.has(c.slice(0, k))) prevCache.set(x, by.get(c.slice(0, k))); }); }
  return prevCache.get(m) || null;
}
function estGap(m){
  const sa = (m.sa || "").split(","), p = prevOf(m);
  if (sa.length < 2 || !p || sa.length !== levels(m).length) return null;
  const y = (sa[sa.length - 1].match(/\d+/) || [])[0];
  const fast = (p.no || []).map(x => x.match(/recovers \d+f faster on (?:hit or )?block.*?\br(\d+)/i)).find(Boolean);
  const r = fast ? fast[1] : ((p.r || "").match(/\d+/) || [])[0];
  const b = String(p.b || "").replace("±", "+").match(/^[+-]?\d+/);
  if (!y || !r || !b) return null;
  return Number(y) - (Number(r) + Number(b[0]));
}

function gapText(g){
  const parts = [(g.est && (g.n !== null || g.jail) ? "≈ " : "") + (g.n !== null ? `gap i${g.n}` : g.jail ? `jail${g.jailDelay ? ` até ${g.jailDelay}F de atraso` : ""}` : g.atk ? "jail a ataques" : "")];
  if (g.delay) parts.push(`pode atrasar até ${g.delay}F`);
  return parts.filter(Boolean).join(" · ");
}

function duckVerdict(m, g){
  if (!["h","th"].includes(hitLevel(m))) return null;
  const whiff = recovery(m) ? ` Castiga em whiff: ele recupera r${recovery(m)}.` : " Castiga em whiff.";
  if (g.duck) return {ok:true, width:99, text:"Baixa: a wiki marca como duckable." + whiff};
  if (g.n !== null && g.n < 3) return {ok:true, width:98, guess:true, text:`Gap muito pequeno (i${g.n}): talvez dê para baixar.` + whiff};
  if (g.n !== null) return {ok:true, width:99, guess:g.est, text:(g.est ? "Baixa (estimado): há gap, não é jail." : "Baixa: há gap, não é jail.") + whiff};
  if (g.jail) return {ok:false, text:(g.est ? "≈ Jail (estimado): provavelmente não dá para baixar" : "Jail: não dá para baixar") + (g.jailDelay ? `, só se atrasar mais de ${g.jailDelay}F.` : ".")};
  return null;
}

// Parries, sabakis e power crushes que o meu personagem faz em pé, logo a seguir a bloquear.
function defenses(name){
  return (MOVES[name] || []).filter(m => /\b(ps|pc)\d/.test(m.cr || "") && !/^[A-Za-z]+\.|^\(|^ws/i.test(m.c || "") && levels(m).length <= 1)
    .map(m => {
      const kind = /\bps\d/.test(m.cr) ? "ps" : "pc";
      const f = m.cr.match(new RegExp(`\\b${kind}(\\d+)(\\??)(?:\\s*[~-]\\s*(\\d+)?(\\??))?`));
      const o = {m, c:m.c, kind, a:Number(f[1]), b:f[3] ? Number(f[3]) : null, guess:!!(f[2] || f[4]), frames:f[0]};
      const text = `${m.n || ""} ${(m.no || []).join(" ")}`;
      if (kind === "pc") return Object.assign(o, {label: /heat burst/i.test(text) ? "Heat Burst" : "Power crush", levels:["h","m","th"], limbs:null});
      o.sabaki = /sabaki/i.test(text);
      o.strong = /strong|all attacks/i.test(text);
      o.levels = /all attacks/i.test(text) ? ["h","m","l"] : ["h","m","l"].filter(l => ({h:/\bhighs?\b/i, m:/\bmids?\b/i, l:/\blows?\b/i})[l].test(text));
      if (!o.levels.length) { if (!/punch|kick|sabaki|parry/i.test(text)) return null; o.levels = ["h","m"]; o.guess = true; }
      const specific = [...text.matchAll(/(left|right) (punch|kick)/gi)].map(([, side, limb]) => ({lp:"1", rp:"2", lk:"3", rk:"4"})[side[0].toLowerCase() + limb[0].toLowerCase()]);
      const punch = /punch|fist/i.test(text), kick = /kick|feet/i.test(text);
      o.limbs = specific.length ? [...new Set(specific)] : o.strong || /parries all/i.test(text) ? null
        : punch || kick ? [...(punch ? ["1","2"] : []), ...(kick ? ["3","4"] : [])] : null;
      if (!o.limbs && !o.strong && !/parries all/i.test(text)) o.guess = true;
      o.label = o.sabaki ? "Sabaki" : "Parry";
      // Parries cuja vantagem depende da recovery do golpe apanhado (Jin: "r14 after parrying").
      const after = text.match(/r(\d+) after parrying/i) || text.match(/recv\s*-\s*(\d+)/i);
      o.after = after ? Number(after[1]) : null;
      if (o.levels.includes("h")) o.levels.push("th");
      return o;
    }).filter((o, i, all) => o && all.findIndex(x => x && x.c === o.c) === i);
}

const LIMB = {"1":"murro esquerdo", "2":"murro direito", "3":"pontapé esquerdo", "4":"pontapé direito"};
const coverText = o => o.kind === "pc" ? "absorve highs e mids, perde contra lows e agarrões"
  : `apanha ${o.levels.filter(l => l !== "th").map(l => ({h:"highs", m:"mids", l:"lows"})[l]).join(" e ")}` +
    (o.limbs ? ` (${o.limbs.map(k => LIMB[k]).join(", ")})` : o.strong ? " de qualquer tipo, excepto agarrões, unblockables e golpes carregados" : "");

function check(m, g, o){
  if (g.H === null) return null;
  const lv = hitLevel(m), tok = lastToken(m), name = o.label.toLowerCase();
  if (tok.includes("!")) return {ok:false, text:"Unblockable."};
  if (isThrow(m) && lv !== "th") return {ok:false, text:"É agarrão."};
  if (lv === "th" && o.kind === "pc") return {ok:false, text:"É agarrão."};
  if (o.kind === "ps") {
    if (lv === "th") return {ok:false, text:"É agarrão."};
    if (/\bpc\d/.test(m.cr || "")) return {ok:false, text:"Tem power crush: interrompe o parry."};
    if (/^[HR]\./.test(m.c || "")) return {ok:false, text:"Heat Smash ou Rage Art: interrompe o parry."};
    if (hasNote(m, /unparryable/i)) return {ok:false, text:"A wiki diz que não dá parry."};
  }
  if (o.kind === "pc" && lv === "l") return {ok:false, text:"É low: parte o power crush."};
  if (!o.levels.includes(lv)) return {ok:false, text:`É ${(LEVELS[lv] || lv).toLowerCase()}: o ${name} não apanha.`};
  let guess = o.guess || !!g.est;
  if (o.limbs) {
    const limbs = limbOf(m);
    if (!limbs.length) guess = true;
    else if (!limbs.every(k => o.limbs.includes(k))) return {ok:false, text:`É ${limbs.map(k => LIMB[k]).join(" + ")}: o ${name} não apanha.`};
  }
  if (g.H < o.a) return {ok:false, text: g.n === null ? `Jail: o golpe chega antes de o ${name} ficar activo (frame ${o.a}).`
    : `O golpe chega no frame ${g.H}; o ${name} só fica activo no ${o.a}.`};
  const tMax = g.H - o.a + 1, tMin = o.b ? Math.max(1, g.H - o.b + 1) : 1;
  const when = tMin === tMax ? `no frame ${tMax}` : `entre o frame ${tMin} e o ${tMax}`;
  let extra = "";
  if (g.delay && o.b) {
    const covered = tMin - 1 + o.b - g.H;
    extra = covered >= g.delay ? `Carregado cedo, cobre todos os atrasos dele (até ${g.delay}F).`
      : `Se ele atrasar mais de ${covered}F (pode até ${g.delay}F), o ${name} carregado cedo acaba antes: espera pelo golpe.`;
  }
  if (!o.b) guess = true;
  return {ok:true, width:tMax - tMin + 1, guess, text:`${o.c}: carrega ${when} depois do bloqueio (${tMax - tMin + 1} ${tMax === tMin ? "frame" : "frames"}).`, extra};
}

// Vantagem depois do parry: recovery do golpe apanhado menos a recovery do parry.
// Se ele continuar: o golpe seguinte chega a (r + block + H) frames do contacto; tu recuperas em o.after.
const plus = n => (n > 0 ? "+" : "") + n;
function afterParry(o, m, kids){
  const r = recovery(m), b = blockValue(m), out = [];
  if (!r) return [`Vantagem depois do ${o.label.toLowerCase()}: a wiki não dá a recovery deste golpe.`];
  const adv = r - o.after;
  out.push(`Se ele parar aqui: ficas <b class="${adv >= 0 ? "g" : "b"}">${plus(adv)}</b> (recovery dele r${r} − a tua r${o.after}).`);
  if (b === null) return kids.length ? out.concat("Se continuar: falta o block deste golpe na wiki.") : out;
  kids.forEach(k => {
    const g = gapInfo(k), lv = hitLevel(k), name = `<b>${esc(k.c)}</b> (${esc(lastToken(k))})`;
    if (g.H === null) return out.push(`Se continuar com ${name}: sem dados de gap.`);
    const free = r + b + g.H - o.after, late = g.delay ? ` Se ele atrasar, ganhas até mais ${g.delay}F.` : "";
    if (free <= 0) return out.push(`Se continuar com ${name}: chega ${-free + 1}F antes de recuperares, levas.${late}`);
    const fast = punisher(free, false), options = [];
    if (fast) options.push(`interrompe com ${esc(fast.c)} (${esc(fast.s)})`);
    if (free >= o.a && !isThrow(k) && o.levels.includes(lv)) options.push(`novo ${o.label.toLowerCase()} cabe`);
    if (["h","th"].includes(lv)) options.push("baixa");
    out.push(`Se continuar com ${name}: tens ${free}F antes de chegar${options.length ? ": " + options.join(", ") : ": bloqueia"}.${late}`);
  });
  return out;
}

const defKey = (group, cmd) => `${group}|${cmd}`;
function feedback(c, key){
  const v = entry(c.name).def?.[key];
  return `<div class="actions"><button data-def="${esc(key)}" data-val="1" class="${v === 1 ? "on" : ""}">Confirmei no jogo</button>
    <button data-def="${esc(key)}" data-val="0" class="${v === 0 ? "on" : ""}">Falhou</button></div>`;
}

function defenseItem(c, group, r){
  const v = r.v, mark = entry(c.name).def?.[defKey(group, r.m.c)];
  const tone = mark === 0 ? "b" : v.guess && mark !== 1 ? "y" : "g";
  return `<div class="tip"><div class="row"><strong>${esc(r.m.c)}</strong><span>${chips(r.m)}</span></div>
    <div class="muted">${ord(levels(r.m).length)} golpe${gapText(r.g) ? " · " + esc(gapText(r.g)) : ""}</div>
    <div class="${tone}">${mark === 1 ? "✔ " : mark === 0 ? "✘ " : v.guess ? "? " : "✓ "}${esc(v.text)}</div>
    ${v.extra ? `<div class="muted">${esc(v.extra)}</div>` : ""}
    ${v.after ? `<div class="after">${v.after.map(x => `<div>${x}</div>`).join("")}</div>` : ""}
    ${v.guess && mark !== 1 ? '<div class="muted">Por confirmar: a wiki não descreve tudo o que é preciso.</div>' : ""}
    ${mark === 0 ? '<div class="muted">Marcaste que falhou no jogo.</div>' : ""}
    ${feedback(c, defKey(group, r.m.c))}${clipBox(c.name, r.m)}</div>`;
}

function defenseView(c){
  const me = myChar();
  const rows = (MOVES[c.name] || []).filter(m => levels(m).length > 1).map(m => ({m, g:gapInfo(m)}));
  const known = rows.filter(r => r.g.H !== null).length;
  const t = tree(c.name), kidsOf = m => (t.kids.get(t.all.indexOf(m)) || []).map(i => t.all[i]);
  const parry = o => r => { const v = check(r.m, r.g, o); if (v?.ok && o.after) v.after = afterParry(o, r.m, kidsOf(r.m)); return v; };
  const groups = [{id:"duck", label:"Baixar", sub:"Todos", verdict:r => duckVerdict(r.m, r.g),
      intro:`Highs no fim de uma string, para qualquer personagem.`}]
    .concat((me ? defenses(me) : []).map(o => ({id:o.c, label:o.label, sub:o.c, verdict:parry(o),
      intro:`<b>${esc(o.c)}</b>${o.m.n ? ` ${esc(o.m.n)}` : ""} · ${esc(o.frames)}: ${coverText(o)}.${o.guess ? " A wiki não descreve tudo: resultados a amarelo por confirmar." : ""}`})));
  groups.forEach(gr => {
    gr.items = rows.map(r => ({...r, v:gr.verdict(r)})).filter(r => r.v);
    gr.ok = gr.items.filter(r => r.v.ok).sort((a,b) => b.v.width - a.v.width || bySpeed(a.m, b.m));
    gr.no = gr.items.filter(r => !r.v.ok);
  });
  if (!groups.some(gr => gr.id === state.dtile)) state.dtile = "duck";
  const gr = groups.find(x => x.id === state.dtile);
  const tiles = `<div class="tiles">${groups.map(x => `<button data-dtile="${esc(x.id)}" class="${x.id === gr.id ? "on" : ""}">
    <span class="big g">${x.ok.length}</span>${esc(x.label)}<br><span class="muted">${esc(x.sub)}</span></button>`).join("")}</div>`;
  const shown = gr.ok.slice(0, 30), rest = gr.ok.slice(30);
  return `${opponentPicker(c)}
    ${me ? "" : '<div class="box muted">Escolhe o teu personagem no início para veres os teus parries e power crushes.</div>'}
    ${tiles}
    <div class="box"><div class="muted">${gr.intro}</div>
      ${shown.map(r => defenseItem(c, gr.id, r)).join("") || '<div class="tip muted">Nenhuma string confirmada pelos dados.</div>'}
      ${rest.length ? `<details><summary>Ver mais ${rest.length}</summary>${rest.map(r => defenseItem(c, gr.id, r)).join("")}</details>` : ""}
      ${gr.no.length ? `<details><summary>Não funciona (${gr.no.length})</summary>${gr.no.map(r =>
        `<div class="tip"><div class="row"><strong>${esc(r.m.c)}</strong><span>${chips(r.m)}</span></div><div class="b">${esc(r.v.text)}</div></div>`).join("")}</details>` : ""}
    </div>
    <p class="muted">Frames da Wavu Wiki; as contas podem falhar por 1 frame. ${known} de ${rows.length} strings do ${esc(c.name)} têm gap ou jail descrito na wiki; as outras ficam de fora. O lado do sidestep não está nos dados.</p>`;
}
