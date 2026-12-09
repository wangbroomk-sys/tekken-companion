// Actualizações pela internet: o APK novo vem do ramo "dist" do repositório público no GitHub.
// O Android não deixa instalar sozinho: a app descarrega e abre o instalador; o utilizador toca em "Instalar".
// Retratos: escolhidos no telemóvel e guardados só na pasta privada da app (não vão no APK público).
const UPD = {info:null, phase:"", msg:"", manual:false, last:0};
const hasUpdates = () => typeof Updates !== "undefined";
let IMGV = Date.now();

function updateBar(){
  let el = document.getElementById("upd");
  if (!el) { el = document.createElement("div"); el.id = "upd"; document.querySelector("header").after(el); }
  const i = UPD.info, newer = i && hasUpdates() && i.versionCode > Updates.versionCode();
  const btn = (k, t) => `<button data-upd="${k}">${t}</button>`;
  let html = "";
  if (UPD.phase === "baixar") html = `A descarregar a ${esc(i.versionName)}… ${esc(UPD.msg)}`;
  else if (UPD.phase === "permissao") html = `Autoriza «Instalar apps desconhecidas» para o Tekken Companion e volta aqui. ${btn("again", "Já autorizei")}`;
  else if (UPD.phase === "pronto") html = `Toca em «Instalar» no ecrã do Android. ${btn("again", "Abrir instalador")}`;
  else if (UPD.phase === "erro") html = `A actualização falhou: ${esc(UPD.msg)} ${btn("go", "Tentar de novo")}`;
  else if (newer) html = `<b>Actualização ${esc(i.versionName)}</b>${i.notes ? ` · ${esc(i.notes)}` : ""} ${btn("go", "Instalar")}`;
  el.innerHTML = html;
  el.hidden = !html;
}

function checkUpdates(manual){
  if (!hasUpdates()) return;
  UPD.manual = !!manual; UPD.last = Date.now();
  if (manual) { UPD.msg = "A procurar…"; versionLineRefresh(); }
  Updates.checkUpdate();
}
function onUpdateInfo(status, body){
  let info = null;
  try { if (status === 200) info = JSON.parse(body); } catch {}
  if (info && Number.isInteger(info.versionCode) && /^[\w.-]+\.apk$/.test(info.apk || "")) UPD.info = info;
  if (UPD.manual) UPD.msg = !info ? "Sem ligação ao GitHub." : info.versionCode > Updates.versionCode() ? "" : "Estás na última versão.";
  UPD.manual = false;
  updateBar(); versionLineRefresh();
}
function onUpdateProgress(phase, msg){
  UPD.phase = phase === "pronto" ? "pronto" : phase; UPD.msg = msg || "";
  updateBar();
}
function onAppResume(){
  if (UPD.phase === "permissao") { UPD.phase = "pronto"; updateBar(); Updates.openInstallerAgain(); }
  else if (Date.now() - UPD.last > 3600000) checkUpdates(false);
}

// Linha no fim do separador "Personagens": versão e botão para procurar.
function versionLine(){
  if (!hasUpdates()) return "";
  return `<p class="muted" id="verline" style="text-align:center;margin-top:16px">Versão ${esc(Updates.versionName())}
    · <button data-upd="check" style="padding:4px 10px">Procurar actualizações</button> <span id="vermsg">${esc(UPD.msg)}</span></p>`;
}
function versionLineRefresh(){ const m = document.getElementById("vermsg"); if (m) m.textContent = UPD.msg; }

function onImagePicked(slug, ok){
  IMGV = Date.now();
  if (!ok) alert("Não consegui guardar a imagem.");
  render();
}

document.addEventListener("click", e => {
  const u = e.target.closest("[data-upd]"), p = e.target.closest("[data-pick]");
  if (u) {
    e.stopPropagation();
    const k = u.dataset.upd;
    if (k === "check") checkUpdates(true);
    else if (k === "go" && UPD.info) { UPD.phase = "baixar"; UPD.msg = ""; updateBar(); Updates.installUpdate(UPD.info.apk); }
    else if (k === "again") Updates.openInstallerAgain();
  }
  if (p && hasUpdates()) { e.stopPropagation(); Updates.pickImage(p.dataset.pick); }
}, true);

if (hasUpdates()) setTimeout(() => checkUpdates(false), 1500);
