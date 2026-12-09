// Fluxos tirados dos guias do TekkenDocs (GUIDE_DATA, gerado por tools/guias_build.js): só factos de golpes,
// em resumo e com crédito ao autor. As contas de frames usam a Wavu; um golpe sem par na Wavu aparece
// com a notação do guia e sem contas.
const guideOf = name => (typeof GUIDE_DATA !== "undefined" && GUIDE_DATA[name]) || null;
// Lado que o guia dá para um golpe: SSL, SSR, either (os dois evitam), none (segue os dois), notSSL, notSSR.
const guideStep = (name, cmd) => { const s = (guideOf(name)?.step || []).find(x => x[3] === cmd); return s ? s[1] : null; };
const STEP_TEXT = {SSL:"evita-se com SSL", SSR:"evita-se com SSR", either:"evita-se para os dois lados", none:"segue os dois lados", notSSL:"apanha o SSL", notSSR:"apanha o SSR"};

function guideFlows(c){
  const g = guideOf(c.name);
  if (!g) return "";
  const all = MOVES[c.name] || [], find = cmd => cmd && all.find(m => m.c === cmd);
  const fast = myChar() ? myFastest() : null;
  const lv = m => m ? chips(m) : "";
  const raw = (text, m) => m ? esc(m.c) : `${esc(text)} <span class="muted">(notação do guia)</span>`;

  const trap = ([ra, rb, a, b]) => {
    const m1 = find(a), m2 = find(b);
    if (!m1 || !m2) return `<div class="tip"><strong>${raw(ra, m1)} → ${raw(rb, m2)}</strong><div class="muted">Sem par na Wavu para calcular os frames.</div></div>`;
    const A = blockValue(m1), H = hitAdv(m1);
    const line = (label, adv) => {
      if (adv === null) return "";
      if (adv <= -10) return `<div>${label}: ele ${adv} → não há trap. ${punishText(m1)}</div>`;
      const j = jabCell(m2, adv, fast), d = duckCell(m2);
      const verdict = j[0] === "✗" ? `<b class="b">frame trap: o teu ${fast ? esc(fast.c) : "golpe"} perde</b>` : j[0] === "=" ? '<b class="y">trocam</b>' : `<b class="g">não é trap: interrompes com ${fast ? esc(fast.c) : "o jab"}</b>`;
      return `<div>${label}: ele ${adv > 0 ? "+" : ""}${adv} → ${esc(m2.c)} (${esc(m2.s)}): ${verdict}. <span class="muted">${esc(j[1])}. Agachar ${d[0]}, ${stepSummary(c.name, m2)}</span></div>`;
    };
    return `<div class="tip"><div class="row"><strong>${esc(m1.c)} → ${esc(m2.c)}</strong><span>${lv(m1)} ${lv(m2)}</span></div>
      ${line("Bloqueado", A)}${H && !/[adg]/.test(H.k) ? line("No hit", H.n) : ""}</div>`;
  };

  const duck = ([text, note, cmd]) => { const m = find(cmd), v = m ? duckVerdict(m, gapInfo(m)) : null;
    return `<div class="tip"><div class="row"><strong>${raw(text, m)}</strong><span>${lv(m)}</span></div>
      <div class="muted">${note ? esc(note) + ". " : ""}${!m ? "" : v ? (v.ok ? `<span class="${v.guess ? "y" : "g"}">${v.guess ? "Os dados dão um gap curto:" : "Os dados confirmam:"}</span> ${esc(v.text)}` : `<span class="b">Os dados dizem:</span> ${esc(v.text)}`) : "A wiki não dá gap para confirmar."}</div></div>`; };

  const step = ([text, side, note, cmd]) => { const m = find(cmd);
    return `<div class="tip"><div class="row"><strong>${m ? esc(m.c) : esc(text)}</strong><span class="${/^not|none/.test(side) ? "b" : "g"}">${STEP_TEXT[side] || esc(side)}</span></div>
      <div class="muted">${esc(note)}</div></div>`; };

  const check = ([text, note, cmd]) => { const m = find(cmd);
    return `<div class="tip"><div class="row"><strong>${raw(text, m)}</strong><span>${lv(m)}</span></div>
      <div class="muted">${esc(note)}${m ? ` Start ${esc(m.s || "-")}, block ${blockHtml(m)}.` : ""}</div>${m && punishable(m, 10) ? `<div>${punishText(m)}</div>` : ""}</div>`; };

  const punish = ([text, cmd]) => { const m = find(cmd);
    return m ? `<div class="tip"><div class="row"><strong>${esc(m.c)}</strong><span>${lv(m)} block ${blockHtml(m)}</span></div><div>${punishable(m, 10) ? punishText(m) : '<span class="muted">Pelos frames da Wavu não é castigável.</span>'}</div></div>`
      : `<div class="tip"><strong>${raw(text, null)}</strong></div>`; };

  const kcRow = ([raw, cmds, how]) => `<div class="tip anti"><h3>${esc(raw)}</h3><div>${esc(how)}</div>${guideMoves(c.name, cmds).map(m => m.missing ? "" :
    `<div class="frames"><span>${esc(m.c)}</span><span>Start ${startHtml(m)}</span><span>Block ${blockHtml(m)}</span><span>Hit ${esc(m.h || "-")}</span></div>${defBadges(c.name, m)}${punishable(m, 10) ? `<div>${punishText(m)}</div>` : ""}`).join("")}</div>`;
  const box = (title, list, fn, open) => list.length ? `<details class="box"${open ? " open" : ""}><summary><b>${title} (${list.length})</b></summary>${list.map(fn).join("")}</details>` : "";
  return `<h2>Do guia do TekkenDocs</h2>
    ${g.kc && g.kc.length ? box("Knowledge checks", g.kc, kcRow, true) : box("Testes de conhecimento", g.checks, check, true)}
    ${box("Contra-estratégias", g.counter || [], t => `<div class="tip">${esc(t)}</div>`, true)}
    ${box("Frame traps", g.traps, trap)}${box("Sidestep", g.step, step)}${box("Strings que se baixam", g.duck, duck)}${box("O que castigar", g.punish, punish)}
    ${box("Dicas de defesa", g.tips, t => `<div class="tip muted">${esc(t)}</div>`)}
    <p class="muted">Resumo do guia de ${esc(g.author)}${g.version ? ` (versão ${esc(g.version)})` : ""} no <a href="${esc(g.url)}">TekkenDocs</a>. Frames calculados com a Wavu Wiki.</p>`;
}

// ---- Top 10 do guia e anti-strats (GUIDE_DATA[name].top / .anti / .kc / .counter) ----
// top: [raw, [[cmdGuia, cmdWavu|null]...], porquê, o que bate]; anti/kc: [raw, cmds, como]
const guideMoves = (name, cmds) => (cmds || []).map(([raw, c]) => (MOVES[name] || []).find(m => m.c === c) || {c:raw, missing:true});

// Linha com tudo o que interessa de um golpe dele: frames, startup de cada hit, defesa personalizada e castigo.
function moveFacts(name, m){
  if (m.missing) return `<div class="muted">${esc(m.c)} <small>(notação do guia, sem par na Wavu)</small></div>`;
  return `<div class="tip"><div class="row"><strong>${esc(m.c)}</strong><span>${chips(m)}</span></div>
    <div class="frames"><span>Start ${startHtml(m)}</span><span>Block ${blockHtml(m)}</span><span>Hit ${esc(m.h || "-")}</span></div>
    ${defBadges(name, m)}
    ${punishable(m, 10) ? `<div>${punishText(m)}</div>` : ""}
    <div>${seenButtons(name, m).replace('<div class="seenrow">', '<span>').replace(/<\/div>$/, "</span>")}<button class="chip" data-see="${esc(m.c)}" data-of="${esc(name)}" aria-label="Ver na movelist" title="Ver na movelist">🔍</button></div></div>`;
}

function topMoves(c){
  const g = guideOf(c.name);
  if (!g || !g.top || !g.top.length) return `<h2>Golpes habituais dele</h2>${habits(c.name)}`;
  return `<h2>Golpes habituais: top 10 do guia</h2>
    ${g.top.map(([raw, cmds, why], i) => `<details class="box"${i < 3 ? " open" : ""}><summary><b>${i + 1}. ${esc(raw)}</b></summary>
      <div class="muted" style="margin:4px 0">${esc(why)}</div>
      ${guideMoves(c.name, cmds).map(m => moveFacts(c.name, m)).join("")}</details>`).join("")}
    <p class="muted">Etiquetas: gap/jail antes do golpe, baixa, parry/power crush do teu personagem, sidestep (✓ evita, ✗ apanha). Top 10 do guia de ${esc(g.author)} no <a href="${esc(g.url)}">TekkenDocs</a>.</p>`;
}

// Anti-strats: para cada golpe do top 10, o que o bate (guia) e o que os dados confirmam.
function antiStrats(c){
  const g = guideOf(c.name);
  if (!g || !g.top || !g.top.length) return "";
  const used = new Set();
  const same = (a, b) => a.some(([, x]) => x && b.some(([, y]) => y === x || (y && (y.startsWith(x + ",") || x.startsWith(y + ",")))));
  const rows = g.top.map(([raw, cmds, , beat]) => {
    const anti = (g.anti || []).filter((a, i) => { const ok = same(cmds, a[1]); if (ok) used.add(i); return ok; });
    const kc = (g.kc || []).filter(k => same(cmds, k[1]));
    const ms = guideMoves(c.name, cmds).filter(m => !m.missing);
    const facts = ms.map(m => {
      const out = [], b = blockValue(m);
      if (punishable(m, 10)) out.push(`<b>${esc(m.c)}</b> (${esc(m.b)}): ${punishText(m)}`);
      else if (b !== null) out.push(b > 0 ? `<b>${esc(m.c)}</b> <span class="b">fica +${b} no block: não carregues botões.</span>` : `<b>${esc(m.c)}</b> é seguro (${b}).`);
      // sidestep só quando há dado do golpe (guia, wiki, tracking, a tua marca); o chart geral está na faixa de cima
      const sides = ["SSL", "SSR"].map(s => [s, stepCell(c.name, m, s)]).filter(([, [v]]) => v === "✓" || v === "✗");
      if (hasNote(m, /homing/i)) out.push(`<span class="b">${esc(m.c)} é homing: não faças sidestep.</span>`);
      else if (sides.length) out.push(`${esc(m.c)}: ${sides.map(([s, [v, why]]) => `<span class="${CELL[v]}">${s} ${v === "✓" ? "evita" : "apanha-te"}</span> <small class="muted">(${esc(why)})</small>`).join(" · ")}`);
      if (lastLevel(m) === "l") out.push(`${esc(m.c)} acaba em low: defende em baixo.`);
      return out.map(x => `<div>${x}</div>`).join("");
    }).join("");
    const text = [...new Set([beat, ...anti.map(a => a[2]), ...kc.map(k => k[2])].filter(Boolean))];
    return `<div class="tip anti"><h3>${esc(raw)}</h3>${text.map(x => `<div>${esc(x)}</div>`).join("") || '<div class="muted">O guia não dá anti-strat para este: usa os dados abaixo.</div>'}${facts}</div>`;
  });
  const rest = (g.anti || []).filter((a, i) => !used.has(i));
  return `<h2>Anti-strats</h2><div class="box">${rows.join("")}</div>
    ${rest.length ? `<details class="box"><summary><b>Outros golpes que o guia ensina a defender (${rest.length})</b></summary>${rest.map(([raw, cmds, how]) =>
      `<div class="tip anti"><h3>${esc(raw)}</h3><div>${esc(how)}</div>${guideMoves(c.name, cmds).filter(m => !m.missing).map(m => `<div class="muted">${esc(m.c)}: block ${blockHtml(m)}${punishable(m, 10) ? " · " + punishText(m) : ""}</div>`).join("")}</div>`).join("")}</details>` : ""}`;
}
