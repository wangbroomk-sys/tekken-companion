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

  const box = (title, list, fn, open) => list.length ? `<details class="box"${open ? " open" : ""}><summary><b>${title} (${list.length})</b></summary>${list.map(fn).join("")}</details>` : "";
  return `<h2>Do guia do TekkenDocs</h2>
    ${box("Frame traps", g.traps, trap, true)}${box("Sidestep", g.step, step)}${box("Strings que se baixam", g.duck, duck)}
    ${box("Testes de conhecimento", g.checks, check)}${box("O que castigar", g.punish, punish)}
    ${box("Dicas de defesa", g.tips, t => `<div class="tip muted">${esc(t)}</div>`)}
    <p class="muted">Resumo do guia de ${esc(g.author)}${g.version ? ` (versão ${esc(g.version)})` : ""} no <a href="${esc(g.url)}">TekkenDocs</a>. Frames calculados com a Wavu Wiki.</p>`;
}
