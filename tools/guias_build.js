// Converte os resumos dos guias do TekkenDocs (tools/guias_tekkendocs.json) para a notação da Wavu
// e escreve android/app/src/main/assets/guias_fluxos_dados.js. Uso: node tools/guias_build.js
const fs = require("fs"), path = require("path");
const A = path.join(__dirname, "../android/app/src/main/assets");
const MOVES = new Function(fs.readFileSync(path.join(A, "data.js"), "utf8") + ";return MOVES;")();
const TOP = fs.existsSync(path.join(__dirname, "guias_top.json")) ? JSON.parse(fs.readFileSync(path.join(__dirname, "guias_top.json"), "utf8")) : {};
const guides = JSON.parse(fs.readFileSync(path.join(__dirname, "guias_tekkendocs.json"), "utf8"));

// Chave de comparação: sem maiúsculas, espaços, pontos e vírgulas; "+" só entre botões; qcf/qcb unificados.
function canon(s){
  s = String(s).replace(/\(.*?\)/g, "").split(/\s+\/\s+|\s*\|\s*/)[0].trim().toLowerCase();
  s = s.replace(/[:#]/g, "+").replace(/\//g, "").replace(/^([a-z]{2,4})\s+(?=[\dfbdu])/, "$1.").replace(/\s+/g, "");
  s = s.replace(/([a-z])\+/g, "$1").replace(/[.,]/g, "");
  // WR (while running) = f,f,F na Wavu
  s = s.replace(/^wr/, "fff");
  return s.replace(/ddff/g, "qcf").replace(/ddbb/g, "qcb").replace(/dfdf/g, "qcf");
}

const out = {}, report = [];
for (const g of guides) {
  const list = MOVES[g.char] || [], idx = new Map();
  list.forEach(m => { const k = canon(m.c); if (!idx.has(k)) idx.set(k, m.c); });
  let ok = 0, miss = [];
  // Mais tolerante para o top 10: tenta a notação, sem stance, e sem prefixo de stance.
  const resLoose = raw => { raw = /^ewgf$/i.test(raw) ? "f,n,d,df+2" : raw; const c = idx.get(canon(raw)) || idx.get(canon(String(raw).replace(/^[A-Za-z]+\./, "")));
    if (c) ok++; else miss.push(raw); return c || null; };
  const res = raw => { const c = idx.get(canon(raw)) || null; if (c) ok++; else miss.push(raw); return c; };
  const split = raw => { const m = String(raw).match(/^(.*?)\s*\((.*)\)\s*$/); return m ? [m[1], m[2]] : [raw, ""]; };
  const o = {author:g.author, url:g.url, version:g.version || "",
    traps: g.traps.map(([a, b]) => [a, b, res(a), res(b)]),
    duck: g.duck.map(x => { const [raw, note] = split(x); return [raw, note, res(raw)]; }),
    step: g.step.map(([raw, side, note]) => [raw, side, note, /geral|stance|^hmo|^ham$|^hyp$|^bt$|^flamingo/i.test(raw) ? null : res(raw)]),
    checks: g.checks.map(([raw, note]) => [raw, note, res(raw)]),
    punish: g.punish.map(raw => [raw, res(raw)]),
    tips: g.tips};
  const general = g.step.find(([raw]) => /geral/i.test(raw));
  if (general && /^SS[LR]$/.test(general[1])) o.weak = general[1];
  // Top 10, anti-strats, knowledge checks e contra-estratégias (tools/guias_top.json, por slug do personagem).
  const top = TOP[g.char.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")];
  if (top) {
    const many = cmds => (cmds || []).map(x => [x, resLoose(x)]);
    o.top = top.top.map(x => [x.raw, many(x.cmds), x.why, x.beat || ""]);
    o.anti = (top.anti || []).map(x => [x.raw, many(x.cmds), x.how]);
    o.kc = (top.checks || []).map(x => [x.raw, many(x.cmds), x.how]);
    o.counter = top.counter || [];
  }
  out[g.char] = o;
  report.push(`${g.char.padEnd(11)} ${ok} encontrados, ${miss.length} sem par na Wavu${miss.length ? ": " + miss.slice(0, 8).join(" | ") + (miss.length > 8 ? " ..." : "") : ""}`);
}
fs.writeFileSync(path.join(A, "guias_fluxos_dados.js"),
  "// Gerado por tools/guias_build.js a partir dos guias do TekkenDocs (resumo, com crédito a cada autor).\n" +
  "const GUIDE_DATA=" + JSON.stringify(out) + ";\n", "utf8");
console.log(report.join("\n"));
