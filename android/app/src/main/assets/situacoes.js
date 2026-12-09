// Situações: depois de um golpe que vi (bloqueado ou a acertar), que vantagem ele tem e o que os golpes
// que lhe vi fazem contra as minhas opções. Tudo por frames e pelas notas da wiki; nada inventado.
//   Ele a +A, golpe dele iS, o meu mais rápido iJ: o dele chega no frame S, o meu no A+J.
//   S < A+J ganha ele; S = A+J troca; S > A+J ganho eu (se ambos carregarmos logo).

function myFastest(crouching){
  const list = (MOVES[myChar()] || []).filter(m => canPunish(m, !!crouching) && num(m.s));
  return list.sort((a, b) => num(a.s) - num(b.s) || damage(b) - damage(a))[0] || null;
}

// "+8", "+21a (+6)", "+2c", "-17d": número e o estado (a = no ar, d = no chão, g = ..., c = agachado).
const hitAdv = m => { const x = String(m.h || "").match(/([+-]?\d+)([a-z]?)/i); return x ? {n:Number(x[1]), k:x[2].toLowerCase()} : null; };
const firstLevel = f => { const t = (levels(f)[0] || "").toLowerCase(); return /^t/.test(t) ? (/\((m|l)\)/.test(t) ? t.match(/\((m|l)\)/)[1] : "th") : levelOf(t); };

function jabCell(f, A, fast){
  const s = num(f.s);
  if (!s || !fast) return ["?", "sem startup"];
  if (/\bcs\d/.test(f.cr || "") && lastLevel(fast) === "h") return ["✗", "agacha-se por baixo do teu high"];
  const mine = A + num(fast.s);
  if (s < mine) return ["✗", `o dele chega no frame ${s}, o teu no ${mine}`];
  if (s === mine) return ["=", `trocam no frame ${s}`];
  return ["✓", `o teu chega no frame ${mine}, o dele no ${s}`];
}

function duckCell(f){
  const lv = firstLevel(f);
  if (lv === "h" || lv === "th") return ["✓", lv === "th" ? "agarrão alto" : "high"];
  if (lv === "l") return ["✓", "low: bloqueias agachado"];
  if (lv === "m") return ["✗", "mid"];
  return ["?", ""];
}

function stepCell(name, f, side){
  if (hasNote(f, /homing/i)) return ["✗", "homing"];
  const tag = myTag(name, f.c);
  if (tag === "none") return ["✗", "marcaste: nenhum lado"];
  if (tag) return tag === side.toLowerCase() ? ["✓", "marcaste"] : ["?", ""];
  // o que o guia do TekkenDocs diz deste golpe
  const gs = typeof guideStep === "function" ? guideStep(name, f.c) : null;
  if (gs === "either") return ["✓", "guia: os dois lados"];
  if (gs === "none") return ["✗", "guia: segue os dois lados"];
  if (gs === "not" + side) return ["✗", "guia: apanha este lado"];
  if (gs === side) return ["✓", "guia"];
  if (noteList(f, /whiffs vs (ss|sw)/i).some(x => new RegExp(`(SS|SW)${side[2]}`, "i").test(x))) return ["✓", "wiki"];
  if (side === "SSL" ? f.tr : f.tl) return ["✗", `tracking até ${side === "SSL" ? f.tr : f.tl}f`];
  if ((CHARS.find(c => c.name === name) || {}).side === side) return ["~", "chart geral"];
  return ["?", ""];
}

const CELL = {"✓":"g", "✗":"b", "=":"y", "~":"y", "?":"muted"};
const OPTIONS = ["Jab", "Agachar", "SSL", "SSR"];

function situationTable(name, A, moves, fast){
  const rows = moves.map(f => ({f, cells:[jabCell(f, A, fast), duckCell(f), stepCell(name, f, "SSL"), stepCell(name, f, "SSR")]}));
  const score = OPTIONS.map((o, i) => [o, rows.reduce((s, r) => s + (({"✓":1, "=":0.5, "~":0.5})[r.cells[i][0]] || 0), 0)]);
  const top = Math.max(...score.map(x => x[1]));
  const best = top ? score.filter(x => x[1] === top).map(x => x[0]) : [];
  const loses = o => rows.filter(r => r.cells[OPTIONS.indexOf(o)][0] === "✗").map(r => r.f.c);
  return `<table><tr><th>Ele faz</th>${OPTIONS.map(o => `<th>${o === "Jab" && fast ? esc(fast.c) : o}</th>`).join("")}</tr>
    ${rows.map(r => `<tr><td style="text-align:left"><b>${esc(r.f.c)}</b> <span class="muted">${esc(r.f.s || "")}</span></td>
      ${r.cells.map(([v, why]) => `<td class="${CELL[v]}" title="${esc(why)}">${v}</td>`).join("")}</tr>`).join("")}</table>
    <div class="muted" style="margin-top:6px">${best.length ? `Melhor contra o que lhe viste: <b class="g">${best.join(" / ")}</b>.` : "Nenhuma opção ganha com certeza: bloqueia."}
      ${best.map(o => loses(o).length ? ` ${o} perde contra ${loses(o).map(esc).join(", ")}.` : "").join("")}</div>`;
}

function situationsView(c){
  const name = c.name, seen = personal(name);
  if (!seen.length) return `<h2>Depois dos golpes que vi</h2>${empty("Marca em Golpes › Vi na luta os golpes que este jogador usa. Aqui aparece a vantagem dele depois de cada um e o que os outros que lhe viste fazem contra o teu jab, agachar e sidestep.")}`;
  const fast = myChar() ? myFastest() : null;
  // Seguimentos possíveis: golpes que vi, a partir de pé (sem stances nem ws), um por primeiro golpe.
  const follow = seen.filter(f => !/^[A-Za-z]{2,}\.|^\(|^ws|^FC/i.test(f.c || ""))
    .filter((f, i, all) => all.findIndex(x => x.c.split(",")[0] === f.c.split(",")[0]) === i).sort(bySpeed);
  const part = (label, adv, note) => adv === null ? "" : `<div style="margin-top:8px"><b>${label}: ele fica <span class="${adv > 0 ? "b" : adv < 0 ? "g" : ""}">${adv > 0 ? "+" : ""}${adv}</span></b>${note ? ` <span class="muted">${note}</span>` : ""}</div>`;
  const cards = seen.map(m => {
    const A = blockValue(m), H = hitAdv(m);
    let block = "", hit = "";
    if (A === null) block = '<div class="muted" style="margin-top:8px">Bloqueado: sem dados de block.</div>';
    else if (A <= -10 && lastLevel(m) !== "t") block = part("Bloqueado", A) + `<div>${punishText(m)}</div>`;
    else block = part("Bloqueado", A) + (follow.length ? situationTable(name, A, follow, fast) : "");
    if (H && /[adg]/.test(H.k)) hit = `<div style="margin-top:8px"><b>A acertar: ${esc(m.h)}</b> <span class="muted">${H.k === "a" ? "lança: combo dele" : "derruba: okizeme dele"}, não há neutro para calcular.</span></div>`;
    else if (H) {
      // agachado depois do hit: o meu mais rápido é a levantar (ws)
      const f2 = H.k === "c" && myChar() ? myFastest(true) || fast : fast;
      hit = part("A acertar", H.n, H.k === "c" ? `(ficas agachado: a tua resposta mais rápida é ${f2 ? esc(f2.c) + " " + esc(f2.s) : "a levantar"})` : "") + (follow.length && H.n > -10 ? situationTable(name, H.n, follow, f2) : "");
    }
    return `<details class="box"><summary><b>${esc(m.c)}</b> ${chips(m)} <span class="muted">block ${blockHtml(m)} · hit ${esc(m.h || "-")}</span></summary>${block}${hit}</details>`;
  }).join("");
  return `<h2>Depois dos golpes que vi (${seen.length})</h2>
    <div class="box muted">✓ ganha · ✗ perde · = troca · ~ só pelo chart geral · ? sem dados. ${fast ? `${esc(fast.c)} (${esc(fast.s)}) é o teu golpe mais rápido em pé.` : "Escolhe o teu personagem para calcular o jab."}
      Supõe que os dois carregam logo; atrasos dele mudam a conta. O tracking da wiki está incompleto: marca SSL/SSR evita na movelist para afinar.</div>${cards}`;
}

// Linha "Sidestep" para um golpe: o que cada lado faz, com a razão.
function stepSummary(name, m){
  const show = (side, [v, why]) => `<span class="${CELL[v]}">${side} ${v}</span>${why ? ` <span class="muted">(${esc(why)})</span>` : ""}`;
  return `${show("SSL", stepCell(name, m, "SSL"))} · ${show("SSR", stepCell(name, m, "SSR"))}`;
}
