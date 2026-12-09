// A minha evolução: tudo calculado a partir da base de lutas (perfil.js, fonte Wavu Wank).
const PERIODS = [["7","7 dias"],["30","30 dias"],["all","Tudo"]];
const pct = (w, n) => n ? Math.round(100 * w / n) : 0;
const dayKey = t => new Date(t * 1000).toLocaleDateString("pt-PT", {day:"2-digit", month:"2-digit"});
const sumDelta = list => list.reduce((s, f) => s + (f.md || 0), 0);
let chartPts = [];

function statsView(){
  const h = hist(), all = h.fights;
  if (!all.length) return `<div class="box muted">${myId() ? "Ainda sem lutas guardadas. Abre Lutas e toca em Actualizar para importar o teu histórico do Wavu Wank." : "Escreve o teu Tekken ID em Lutas › As minhas contas."}</div>`;
  // personagens que joguei, do mais recente para o mais antigo
  const mine = [...new Set(all.map(f => f.mc))];
  const sel = mine.includes(state.statChar) ? state.statChar : mine[0];
  const period = state.period || "30";
  const from = period === "all" ? 0 : Date.now() / 1000 - Number(period) * 86400;
  const list = all.filter(f => f.mc === sel && f.t >= from);
  const wins = list.filter(f => f.w).length;

  // hoje, com todos os personagens
  const midnight = new Date(); midnight.setHours(0,0,0,0);
  const today = all.filter(f => f.t * 1000 >= midnight.getTime());
  const todayByChar = [...new Set(today.map(f => f.mc))].map(c => { const l = today.filter(f => f.mc === c);
    return `${esc(c)} ${l.filter(f => f.w).length}V ${l.filter(f => !f.w).length}D <b class="${sumDelta(l) >= 0 ? "g" : "b"}">${signed(sumDelta(l))}</b>`; }).join(" · ");

  const chips = `<div class="filters">${mine.map(c => `<button data-schar="${esc(c)}" class="${c === sel ? "on" : ""}">${esc(c)} (${all.filter(f => f.mc === c).length})</button>`).join("")}</div>
    <div class="seg">${PERIODS.map(([id, label]) => `<button data-period="${id}" class="${period === id ? "on" : ""}">${label}</button>`).join("")}</div>`;

  const rated = list.filter(f => f.mr != null && f.md != null).slice().reverse();
  const now = rated.length ? rated[rated.length-1].mr + rated[rated.length-1].md : null;
  const tiles = `<div class="tiles">
      <div class="box"><span class="big">${now ?? "-"}</span>Rating agora</div>
      <div class="box"><span class="big ${sumDelta(list) >= 0 ? "g" : "b"}">${signed(sumDelta(list)) || "0"}</span>No período</div>
      <div class="box"><span class="big">${pct(wins, list.length)}%</span>${list.length} jogos</div></div>`;

  return `<h2>Hoje</h2><div class="box">${today.length ? `${today.length} lutas · ${todayByChar}` : '<span class="muted">Ainda sem lutas hoje.</span>'}</div>
    ${chips}${tiles}
    <h2>Rating de ${esc(sel)}</h2>${ratingChart(rated)}
    <h2>Matchups de ${esc(sel)}</h2>${matchupTable(list, sel)}
    <h2>Por dia</h2>${dayTable(list)}
    <h2>Adversários mais frequentes</h2>${playerTable(list)}
    <p class="muted">Fonte: Wavu Wank (${all.length} lutas guardadas${h.complete ? ", histórico completo" : ""}). Rating glicko2 do Wavu, não o rank do jogo.</p>`;
}

// Linha única (o título diz o que é), 2 px, eixo recessivo; tocar mostra a luta.
function ratingChart(pts){
  chartPts = pts;
  if (pts.length < 2) return '<div class="box muted">Poucas lutas com rating neste período.</div>';
  const W = 340, H = 170, L = 38, R = 8, T = 10, B = 20;
  const vals = pts.map(f => f.mr + f.md);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  lo = Math.floor(lo / 10) * 10 - 10; hi = Math.ceil(hi / 10) * 10 + 10;
  const x = i => L + (W - L - R) * i / (pts.length - 1), y = v => T + (H - T - B) * (hi - v) / (hi - lo);
  const ticks = [lo, Math.round((lo + hi) / 20) * 10, hi];
  const path = vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  return `<div class="box chart"><svg id="rchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Rating ao longo de ${pts.length} lutas">
      ${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 4}" y="${y(v) + 4}" class="axis" text-anchor="end">${v}</text>`).join("")}
      <text x="${L}" y="${H - 4}" class="axis">${dayKey(pts[0].t)}</text><text x="${W - R}" y="${H - 4}" class="axis" text-anchor="end">${dayKey(pts[pts.length-1].t)}</text>
      <path d="${path}" class="line"/>
      <circle cx="${x(pts.length - 1)}" cy="${y(vals[vals.length - 1])}" r="4" class="dot"/>
      <line id="rcross" y1="${T}" y2="${H - B}" class="cross" visibility="hidden"/>
      <circle id="rmark" r="4" class="dot" visibility="hidden"/>
    </svg><div id="rtip" class="muted">Toca no gráfico para ver cada luta.</div></div>`;
}

function showPoint(e){
  const svg = document.getElementById("rchart");
  if (!svg || !chartPts.length) return;
  const box = svg.getBoundingClientRect(), W = 340, L = 38, R = 8;
  const px = (e.clientX - box.left) * W / box.width;
  const i = Math.max(0, Math.min(chartPts.length - 1, Math.round((px - L) / (W - L - R) * (chartPts.length - 1))));
  const f = chartPts[i], v = f.mr + f.md;
  const path = svg.querySelector(".line").getAttribute("d").split(/[ML]/).filter(Boolean)[i].split(",");
  const cross = document.getElementById("rcross"), mark = document.getElementById("rmark");
  cross.setAttribute("x1", path[0]); cross.setAttribute("x2", path[0]); cross.setAttribute("visibility", "visible");
  mark.setAttribute("cx", path[0]); mark.setAttribute("cy", path[1]); mark.setAttribute("visibility", "visible");
  document.getElementById("rtip").innerHTML = `${shortDate(f.t * 1000)} · <b>${v}</b> (${signed(f.md)}) · ${f.w ? '<b class="g">V</b>' : '<b class="b">D</b>'} ${f.a}-${f.b} vs ${esc(f.oc)} (${esc(f.on)})`;
}
view.addEventListener("pointerdown", e => { if (e.target.closest("#rchart")) showPoint(e); });
view.addEventListener("pointermove", e => { if (e.buttons && e.target.closest("#rchart")) showPoint(e); });

// Piores matchups primeiro (com 5 jogos ou mais); os de poucos jogos ficam à parte.
function matchupTable(list, sel){
  const groups = [...new Set(list.map(f => f.oc))].map(c => { const l = list.filter(f => f.oc === c), w = l.filter(f => f.w).length;
    return {c, n:l.length, w, p:pct(w, l.length), d:sumDelta(l)}; });
  const row = g => { const known = CHARS.some(x => x.name === g.c);
    return `<tr${known ? ` data-row` : ""}><td>${known ? `<button class="chip" data-mopp="${esc(g.c)}" data-mine2="${esc(sel)}">${esc(g.c)}</button>` : esc(g.c)}</td>
      <td>${g.n}</td><td class="${g.p < 45 ? "b" : g.p > 55 ? "g" : ""}">${g.p}%</td><td class="${g.d < 0 ? "b" : g.d > 0 ? "g" : ""}">${signed(g.d) || "0"}</td></tr>`; };
  const enough = groups.filter(g => g.n >= 5).sort((a, b) => a.p - b.p || b.n - a.n), few = groups.filter(g => g.n < 5).sort((a, b) => b.n - a.n);
  const head = "<tr><th>Contra</th><th>Jogos</th><th>Vitórias</th><th>Rating</th></tr>";
  if (!groups.length) return '<div class="box muted">Sem lutas neste período.</div>';
  return `<div class="box"><div class="muted">Do pior para o melhor. Toca no personagem para abrir o matchup.</div>
    ${enough.length ? `<table>${head}${enough.map(row).join("")}</table>` : ""}
    ${few.length ? `<details><summary>Menos de 5 jogos (${few.length})</summary><table>${head}${few.map(row).join("")}</table></details>` : ""}</div>`;
}

function dayTable(list){
  const days = [...new Set(list.map(f => dayKey(f.t)))].slice(0, 14);
  if (!days.length) return '<div class="box muted">Sem lutas neste período.</div>';
  return `<div class="box"><table><tr><th>Dia</th><th>Jogos</th><th>V-D</th><th>Rating</th></tr>${days.map(d => {
    const l = list.filter(f => dayKey(f.t) === d), w = l.filter(f => f.w).length, s = sumDelta(l);
    return `<tr><td>${d}</td><td>${l.length}</td><td>${w}-${l.length - w}</td><td class="${s < 0 ? "b" : s > 0 ? "g" : ""}">${signed(s) || "0"}</td></tr>`; }).join("")}</table></div>`;
}

function playerTable(list){
  const ids = [...new Set(list.map(f => f.oid))].map(id => { const l = list.filter(f => f.oid === id), w = l.filter(f => f.w).length;
    return {name:l[0].on, chars:[...new Set(l.map(f => f.oc))].join(", "), n:l.length, w}; }).filter(p => p.n > 1).sort((a, b) => b.n - a.n).slice(0, 8);
  if (!ids.length) return '<div class="box muted">Nenhum adversário repetido neste período.</div>';
  return `<div class="box">${ids.map(p => `<div class="tip"><div class="row"><strong>${esc(p.name)}</strong><span class="muted">${p.w}V ${p.n - p.w}D</span></div>
    <div class="muted">${esc(p.chars)}</div></div>`).join("")}</div>`;
}
