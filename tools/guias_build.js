// Converte os resumos dos guias do TekkenDocs (tools/guias_tekkendocs.json) para a notação da Wavu
// e escreve android/app/src/main/assets/guias_fluxos_dados.js. Uso: node tools/guias_build.js
const fs = require("fs"), path = require("path");
const A = path.join(__dirname, "../android/app/src/main/assets");
const MOVES = new Function(fs.readFileSync(path.join(A, "data.js"), "utf8") + ";return MOVES;")();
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
  out[g.char] = o;
  report.push(`${g.char.padEnd(11)} ${ok} encontrados, ${miss.length} sem par na Wavu${miss.length ? ": " + miss.slice(0, 8).join(" | ") + (miss.length > 8 ? " ..." : "") : ""}`);
}
fs.writeFileSync(path.join(A, "guias_fluxos_dados.js"),
  "// Gerado por tools/guias_build.js a partir dos guias do TekkenDocs (resumo, com crédito a cada autor).\n" +
  "const GUIDE_DATA=" + JSON.stringify(out) + ";\n", "utf8");
console.log(report.join("\n"));
