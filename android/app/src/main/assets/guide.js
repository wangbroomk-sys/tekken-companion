// Plano de jogo contra um adversário, calculado a partir da frame data (nada é inventado).
const ME = "tekken-companion-eu";
const myChar = () => localStorage.getItem(ME) || "";
const num = text => { const n = String(text || "").match(/\d+/); return n ? Number(n[0]) : null; };
const damage = m => (String(m.d || "").split("(")[0].match(/\d+/g) || []).reduce((a,b) => a + Number(b), 0);

// Golpes que servem de castigo: em pé (ou a levantar), sem stances, Heat, Rage ou corridas.
function canPunish(m, crouching){
  const c = m.c || "", n = levels(m).length;
  if (lastLevel(m) === "t" || !num(m.s) || !damage(m) || /(^|,)[HR]\./.test(c)) return false;
  if (crouching ? !/^ws/i.test(c) : !/^(?:[1-4]|(?:df|db|uf|ub|f|b|d|u)\+)/i.test(c)) return false;
  return n === 1 || (n === 2 && hasNote(m, /combo from 1st/i));
}

// O teu golpe com mais dano que sai a tempo (startup <= vantagem do bloqueio).
function punisher(frames, crouching){
  const list = (MOVES[myChar()] || []).filter(m => canPunish(m, crouching) && num(m.s) <= frames);
  return list.sort((a,b) => damage(b) - damage(a) || num(a.s) - num(b.s))[0];
}

function punishText(m){
  const frames = -blockValue(m), low = lastLevel(m) === "l";
  if (!myChar()) return `Castigo até ${frames} frames${low ? ", a levantar" : ""}.`;
  const p = punisher(frames, low);
  return p ? `Castiga com <b class="g">${esc(p.c)}</b> (${esc(p.s)}, ${damage(p)} dano)`
           : `Sem castigo directo teu a ${frames} frames${low ? " a levantar" : ""}.`;
}

const line = (m, text) => `<div class="tip"><div class="row"><strong>${esc(m.c)}</strong><span>${chips(m)}</span></div>
  <div class="muted">${text}</div></div>`;

function section(title, hint, list, text, filter){
  if (!list.length) return "";
  const first = list.slice(0,5).map(m => line(m, text(m))).join("");
  const rest = list.slice(5).map(m => line(m, text(m))).join("");
  return `<h2>${title} (${list.length})</h2><div class="box"><div class="muted">${hint}</div>${first}
    ${rest ? `<details><summary>Ver mais ${list.length - 5}</summary>${rest}</details>` : ""}
    ${filter ? `<button class="wide" data-goto="${filter}">Abrir na movelist</button>` : ""}</div>`;
}
