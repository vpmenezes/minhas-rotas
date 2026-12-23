"use strict";
(() => {
/* ================= LÓGICA ================= */
const LIM = 3;                          /* nenhum dia guarda mais que 3 rotas */
const VEICS = ["Moto","Carro","Fiorino","Van"];
const MESES = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const SEM = ["domingo","segunda","terça","quarta","quinta","sexta","sábado"];
const RX = /^\d{4}-\d{2}-\d{2}$/;
const pad = n => String(n).padStart(2,"0");
const key = (y,m,d) => y + "-" + pad(m) + "-" + pad(d);
const parse = k => { const [y,m,d] = k.split("-").map(Number); return {y,m,d}; };
const lastDay = (y,m) => new Date(y, m, 0).getDate();
const addDays = (k,n) => { const {y,m,d} = parse(k); const t = new Date(y,m-1,d+n); return key(t.getFullYear(), t.getMonth()+1, t.getDate()); };
const now = () => { const t = new Date(); return key(t.getFullYear(), t.getMonth()+1, t.getDate()); };
const intIn = (v,a,b,def) => { v = Math.round(Number(v)); return Number.isFinite(v) && v >= a && v <= b ? v : def; };

const CFG0 = () => ({valores: [], max: 2, veic: "", comb: true, p1: 10, p2: 25});
function cleanCfg(c){
  c = c && typeof c === "object" ? c : {};
  const r = CFG0();
  r.valores = (Array.isArray(c.valores) ? c.valores : [])
    .filter(x => x && RX.test(x.desde) && Number.isInteger(x.c) && x.c > 0 && x.c < 10000000)
    .map(x => ({desde: x.desde, c: x.c}))
    .sort((a,b) => a.desde < b.desde ? -1 : a.desde > b.desde ? 1 : 0)
    .filter((x,i,a) => i === a.length - 1 || a[i+1].desde !== x.desde);
  r.max = intIn(c.max, 1, LIM, 2);
  r.veic = VEICS.includes(c.veic) ? c.veic : "";
  r.comb = c.comb !== false;
  r.p1 = intIn(c.p1, 1, 28, 10);
  r.p2 = intIn(c.p2, 1, 28, 25);
  return r;
}
function clean(o){ const r = {}; for (const [k,v] of Object.entries(o && typeof o === "object" ? o : {})) if (RX.test(k)) { const n = Math.max(0, Math.min(LIM, Math.round(Number(v) || 0))); if (n) r[k] = n; } return r; }
function cleanC(a){ const ids = new Set(); return (Array.isArray(a) ? a : []).filter(x => x && RX.test(x.d) && Number.isInteger(x.c) && x.c > 0 && x.c < 10000000).map(x => ({id: String(x.id || ("c" + x.d + x.c)).slice(0,40), d: x.d, c: x.c})).filter(x => !ids.has(x.id) && ids.add(x.id)); }

let cfg = CFG0(), dias = {}, comb = [], bk = "";
/* valor de uma rota no dia k, em centavos: o último valor que já valia naquele dia (antes do primeiro, vale o primeiro) */
function valorC(k){ const vs = cfg.valores; if (!vs.length) return 0; let c = vs[0].c; for (const x of vs) if (x.desde <= k) c = x.c; return c; }
const valor = k => valorC(k) / 100;
const cnt = k => dias[k] || 0;
function quinzena(k){
  const {y,m,d} = parse(k), a = d <= 15;
  const py = m === 12 ? y+1 : y, pm = m === 12 ? 1 : m+1;
  return { id: y + "-" + pad(m) + (a ? "-A" : "-B"), y, m,
    start: key(y,m,a?1:16), end: key(y,m,a?15:lastDay(y,m)),
    pay: key(py,pm,Math.min(a ? cfg.p1 : cfg.p2, lastDay(py,pm))) };
}
const combDe = q => cfg.comb ? comb.filter(x => x.d >= q.start && x.d <= q.end) : [];
const combQ = q => combDe(q).reduce((s,x) => s + x.c, 0) / 100;
function brutoQ(q){ let n = 0, c = 0; for (let k = q.start; k <= q.end; k = addDays(k,1)) { n += cnt(k); c += cnt(k) * valorC(k); } return {n, v: c / 100}; }
function quinzenas(){
  const map = {}, t = now();
  const touch = k => { const q = quinzena(k); return map[q.id] || (map[q.id] = {...q, n:0, dias:0}); };
  touch(t);
  for (const [k,n] of Object.entries(dias)) { const q = touch(k); q.n += n; q.dias++; if (k > t) q.pv = (q.pv || 0) + n; }
  if (cfg.comb) for (const x of comb) touch(x.d);
  for (const q of Object.values(map)) { q.v = brutoQ(q).v; q.c = combQ(q); q.liq = q.v - q.c; }
  return Object.values(map).sort((a,b) => a.id < b.id ? 1 : -1);
}
function estado(q, t){
  if (t < q.start) return ["Futura","open"];
  if (t <= q.end) return ["Aberta","open"];
  if (t < q.pay) return ["A receber","wait"];
  return ["Data de pagamento passou","ok"];
}
function lerValor(s){
  s = String(s || "").trim().replace(/[R$\s]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const c = Math.round(Number(s) * 100);
  return c > 0 && c < 10000000 ? c : null;
}
const brl = v => { v = Math.round(v * 100) / 100; return (v < 0 ? "− " : "") + "R$ " + Math.abs(v).toLocaleString("pt-BR", {minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2}); };
const curto = k => { const {m,d} = parse(k); return d + " de " + MESES[m-1].slice(0,3); };
const longo = k => { const {m,d} = parse(k); return d + " de " + MESES[m-1]; };
const semana = k => { const {y,m,d} = parse(k); return SEM[new Date(y,m-1,d).getDay()]; };
/* ================= FIM DA LÓGICA ================= */

/* ---- guardar no aparelho ---- */
const LS = "minhas-rotas-app-v1";
function load(){
  try { const s = JSON.parse(localStorage.getItem(LS) || "null"); if (s) { cfg = cleanCfg(s.cfg); dias = clean(s.dias); comb = cleanC(s.comb); bk = RX.test(s.bk) ? s.bk : ""; } } catch(e) {}
}
function save(){
  try { localStorage.setItem(LS, JSON.stringify({v:1, cfg, dias, comb, bk})); note("Salvo neste celular"); }
  catch(e) { note("Não consegui salvar. O armazenamento do celular pode estar cheio."); }
}
const $ = id => document.getElementById(id);
function note(s){ $("save").textContent = s; }
const pronto = () => cfg.valores.length > 0;
const temDados = () => Object.keys(dias).length > 0 || comb.length > 0;

/* ---- abas ---- */
let aba = "dia";
function tab(w){
  if (!pronto()) w = "setup";
  if (w === "comb" && !cfg.comb) w = "dia";
  aba = w;
  for (const x of ["setup","dia","comb","quinz","cfg"]) $("tab-" + x).hidden = x !== w;
  for (const x of ["dia","comb","quinz","cfg"]) $("b-" + x).setAttribute("aria-selected", x === w);
  $("tabs").hidden = !pronto();
  $("b-comb").hidden = !cfg.comb;
  window.scrollTo(0,0);
  if (w === "cfg") renderCfg();
}

/* ---- tela Rotas ---- */
let sel = now();
function render(){
  const t = now();
  $("sub").textContent = pronto() ? (cfg.veic ? cfg.veic + " · " : "") + brl(valor(t)) + " por rota" : "Anote suas rotas e veja quanto recebe";
  if (!pronto()) return;
  const lim = quinzena(t).end, fut = sel > t, MAX = cfg.max;
  if (sel > lim) sel = lim;
  const {y} = parse(sel), wd = semana(sel);
  $("date").value = sel; $("date").max = lim;
  $("dateTxt").textContent = sel === t ? "Hoje" : sel === addDays(t,-1) ? "Ontem" : sel === addDays(t,1) ? "Amanhã" : wd + ", " + curto(sel);
  $("dateSub").textContent = (sel === t || sel === addDays(t,-1) || sel === addDays(t,1)) ? wd + ", " + longo(sel) + (fut ? " · ainda vai fazer" : " · toque para mudar") : longo(sel) + " de " + y + (fut ? " · ainda vai fazer" : "");
  $("next").disabled = sel >= lim;
  const n = cnt(sel), cap = Math.max(MAX, n);
  $("n").textContent = n;
  $("nTxt").textContent = "de " + MAX + (fut ? (MAX > 1 ? " previstas" : " prevista") : (MAX > 1 ? " rotas" : " rota"));
  $("num").setAttribute("aria-valuemax", MAX); $("num").setAttribute("aria-valuenow", n);
  $("dots").innerHTML = Array.from({length: cap}, (_,i) => '<i class="' + (i < n ? "on" : "") + '"></i>').join("");
  $("add").disabled = n >= MAX;
  $("add").textContent = n >= MAX ? (fut ? (MAX > 1 ? MAX + " rotas previstas" : "Rota prevista") : (MAX > 1 ? "Já fez as " + MAX + " rotas do dia" : "Já fez a rota do dia")) : (fut ? "Adicionar rota prevista" : "Adicionar rota");
  $("minus").disabled = n === 0; $("plus").disabled = n >= MAX;

  const q = quinzena(sel);
  let qn = 0, qp = 0; for (let k = q.start; k <= q.end; k = addDays(k,1)) { qn += cnt(k); if (k > t) qp += cnt(k); }
  $("qTitle").textContent = "Quinzena de " + parse(q.start).d + " a " + parse(q.end).d + " de " + MESES[q.m-1];
  $("qState").textContent = estado(q,t)[0] + (qp ? " · " + qp + (qp > 1 ? " previstas" : " prevista") : "");
  const qb = brutoQ(q).v, qc = combQ(q);
  $("qN").textContent = qn;
  $("qV").textContent = brl(qb - qc);
  $("qLiq").innerHTML = qc ? brl(qb) + " das rotas <s>" + brl(-qc) + " de combustível</s>" : brl(qb) + " das rotas" + (cfg.comb ? " · nenhum combustível lançado" : "");
  const pd = parse(q.pay);
  $("qPay").textContent = (t >= q.pay ? "Pagamento era em " : "Recebe em ") + longo(q.pay) + (pd.y !== y ? " de " + pd.y : "");
  let h = "";
  for (let k = q.start; k <= q.end; k = addDays(k,1)) {
    const c = cnt(k), off = k > lim, pv = k > t && !off;
    h += '<button data-k="' + k + '" class="' + (k === sel ? "sel " : "") + (off ? "fut" : pv ? "pv" : "") + '"' + (off ? " disabled" : "") + ' aria-label="Dia ' + parse(k).d + ', ' + c + (pv ? ' previstas' : ' rotas') + '">' + parse(k).d + '<u>' + Array.from({length: Math.max(MAX, c)}, (_,i) => '<i class="' + (c > i ? "on" : "") + '"></i>').join("") + '</u></button>';
  }
  $("strip").innerHTML = h;

  const qs = quinzenas();
  let wait = 0, wn = 0, nxt = null;
  for (const x of qs) { if ((x.n || x.c) && t < x.pay) { wait += x.liq; wn++; if (!nxt || x.pay < nxt.pay) nxt = x; } }
  $("sWait").textContent = brl(wait);
  $("sWaitN").textContent = wn ? wn + (wn > 1 ? " quinzenas" : " quinzena") : "nada pendente";
  $("sNext").textContent = nxt ? curto(nxt.pay) : "—";
  $("sNextV").textContent = nxt ? brl(nxt.liq) : "";
  $("list").innerHTML = qs.filter(x => x.n || x.c).map(x => {
    const [lab, cls] = estado(x,t), py = parse(x.pay).y;
    return '<li><span class="per">' + parse(x.start).d + " a " + parse(x.end).d + " de " + MESES[x.m-1] + (x.y !== parse(t).y ? " " + x.y : "") +
      '</span><span class="val">' + brl(x.liq) + '</span><span class="meta">' + x.n + (x.n === 1 ? " rota" : " rotas") + " em " + x.dias + (x.dias === 1 ? " dia" : " dias") +
      (x.c ? " · " + brl(x.v) + " − " + brl(x.c) + " de combustível" : "") +
      (x.pv ? " (" + x.pv + (x.pv > 1 ? " previstas)" : " prevista)") : "") + " · paga " + curto(x.pay) + (py !== x.y ? " " + py : "") + '</span><span class="chip ' + cls + '">' + lab + '</span></li>';
  }).join("") || '<li class="empty">Nenhuma rota ainda. Lance a primeira na aba Rotas.</li>';
  $("bkBar").hidden = !(temDados() && (!bk || bk < addDays(t,-15)));
  renderFuel();
}

/* ---- combustível ---- */
let fSel = now(), fArm = null, fArmT = 0;
function renderFuel(){
  const t = now();
  if (fSel > t) fSel = t;
  const {y} = parse(fSel), wd = semana(fSel);
  $("fDate").value = fSel; $("fDate").max = t;
  $("fDateTxt").textContent = fSel === t ? "Hoje" : fSel === addDays(t,-1) ? "Ontem" : wd + ", " + curto(fSel);
  $("fDateSub").textContent = (fSel === t || fSel === addDays(t,-1)) ? wd + ", " + longo(fSel) : longo(fSel) + " de " + y;
  $("fNext").disabled = fSel >= t;
  const q = quinzena(fSel), b = brutoQ(q), c = combQ(q), l = b.v - c;
  $("fqTitle").textContent = "Quinzena de " + parse(q.start).d + " a " + parse(q.end).d + " de " + MESES[q.m-1];
  $("fqState").textContent = estado(q,t)[0];
  $("fqRotas").textContent = b.n + (b.n === 1 ? " rota" : " rotas");
  $("fqBruto").textContent = brl(b.v);
  $("fqComb").textContent = brl(-c);
  $("fqLiq").textContent = brl(l);
  const tot = Math.max(b.v, c) || 1, bar = $("fBar").children;
  bar[0].style.width = (Math.max(l,0) / tot * 100) + "%"; bar[1].style.width = (c / tot * 100) + "%";
  const pd = parse(q.pay);
  $("fqPay").textContent = (t >= q.pay ? "Pagamento era em " : "Recebe em ") + longo(q.pay) + (pd.y !== y ? " de " + pd.y : "");
  const it = combDe(q).sort((a,b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
  $("fList").innerHTML = it.map(x => '<li><em aria-hidden="true">⛽</em><span>' + semana(x.d) + ", " + curto(x.d) + '</span><b>' + brl(x.c/100) + '</b>' + (x.id === fArm ? '<button data-id="' + x.id + '" class="arm" aria-label="Confirmar: apagar ' + brl(x.c/100) + ' de ' + longo(x.d) + '">Apagar</button></li>' : '<button data-id="' + x.id + '" aria-label="Apagar ' + brl(x.c/100) + ' de ' + longo(x.d) + '">×</button></li>')).join("") || '<li><span style="color:var(--mut)">Nenhum combustível lançado nesta quinzena.</span></li>';
}

/* ---- animação da van ---- */
const van = $("van"), pop = $("pop");
function anim(el, c){ el.classList.remove(c); void el.offsetWidth; el.classList.add(c); }
function step(d){
  const o = cnt(sel), n = Math.max(0, Math.min(cfg.max, o + d));
  if (n === o || (d > 0 && o >= cfg.max)) return false;
  if (n) dias[sel] = n; else delete dias[sel];
  if (n > o) { pop.textContent = "+ " + brl(valor(sel)); anim(van,"go"); anim(pop,"show"); } else anim(van,"back");
  render(); anim($("n"),"bump"); save(); return true;
}

/* ---- primeira vez ---- */
let wVeic = "", wMax = 2;
function chips(el, opts, cur, onPick){
  el.innerHTML = "";
  for (const [v, lab] of opts) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = lab; b.setAttribute("aria-pressed", v === cur);
    b.onclick = () => onPick(v);
    el.append(b);
  }
}
function renderSetup(){
  chips($("wVeic"), VEICS.map(v => [v, v]).concat([["", "Outro"]]), wVeic, v => { wVeic = v; renderSetup(); });
  chips($("wMax"), [[1,"1"],[2,"2"],[3,"3"]], wMax, v => { wMax = v; renderSetup(); });
}
$("wGo").onclick = () => {
  const c = lerValor($("wVal").value);
  if (c === null) { $("wErr").textContent = "Digite quanto ganha por rota, por exemplo 150 ou 87,50"; $("wVal").focus(); return; }
  cfg.valores = [{desde: "2000-01-01", c}]; cfg.veic = wVeic; cfg.max = wMax;
  save(); pedirPersistencia(); render(); tab("dia");
};
$("wVal").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("wGo").click(); } };
$("wVal").oninput = () => { $("wErr").textContent = ""; };

/* ---- ajustes ---- */
let cSel = now();
function renderCfg(){
  const t = now();
  $("cNow").textContent = "Hoje você ganha " + brl(valor(t)) + " por rota.";
  $("cDate").value = cSel;
  $("cDateTxt").textContent = cSel === t ? "A partir de hoje" : "A partir de " + semana(cSel) + ", " + curto(cSel);
  $("cDateSub").textContent = cSel === t ? "toque para mudar a data" : longo(cSel) + " de " + parse(cSel).y;
  const vs = cfg.valores;
  $("cHist").innerHTML = vs.length > 1 ? vs.map((x,i) => '<li><span>' + (i === 0 ? "Até " + curto(addDays(vs[1].desde,-1)) : i === vs.length - 1 ? "Desde " + curto(x.desde) + " de " + parse(x.desde).y : curto(x.desde) + " a " + curto(addDays(vs[i+1].desde,-1))) + '</span><b>' + brl(x.c/100) + '</b></li>').join("") : "";
  chips($("cVeic"), VEICS.map(v => [v, v]).concat([["", "Outro"]]), cfg.veic, v => { cfg.veic = v; save(); render(); renderCfg(); });
  chips($("cMax"), [[1,"1"],[2,"2"],[3,"3"]], cfg.max, v => { cfg.max = v; save(); render(); renderCfg(); });
  chips($("cComb"), [[true,"Sim"],[false,"Não"]], cfg.comb, v => { cfg.comb = v; save(); render(); tab("cfg"); });
  if (document.activeElement !== $("cP1")) $("cP1").value = cfg.p1;
  if (document.activeElement !== $("cP2")) $("cP2").value = cfg.p2;
  $("bkInfo").textContent = bk ? "Último backup: " + longo(bk) + " de " + parse(bk).y + "." : "Você ainda não fez nenhum backup.";
  renderInstall();
}
$("cPrev").onclick = () => { cSel = addDays(cSel,-1); renderCfg(); };
$("cNext").onclick = () => { cSel = addDays(cSel,1); renderCfg(); };
$("cDate").onchange = e => { if (RX.test(e.target.value)) { cSel = e.target.value; renderCfg(); } };
$("cVal").oninput = () => { $("cErr").textContent = ""; };
function novoValor(todas){
  const c = lerValor($("cVal").value);
  if (c === null) { $("cErr").textContent = "Digite o valor, por exemplo 150 ou 87,50"; $("cVal").focus(); return; }
  if (todas) cfg.valores = [{desde: "2000-01-01", c}];
  else { cfg.valores = cfg.valores.filter(x => x.desde !== cSel).concat([{desde: cSel, c}]); cfg = cleanCfg(cfg); }
  $("cVal").value = ""; save(); render(); renderCfg();
  $("cErr").textContent = "";
  pop.textContent = brl(c/100) + " por rota"; anim(pop,"show");
}
$("cSave").onclick = () => novoValor(false);
let allArm = 0;
$("cAll").onclick = () => {
  if (lerValor($("cVal").value) === null) { novoValor(true); return; }
  if (!allArm) { allArm = setTimeout(() => { allArm = 0; $("cAll").textContent = "Usar esse valor em todas as rotas"; $("cAll").classList.remove("arm"); }, 4000); $("cAll").textContent = "Toque de novo: recalcula todas as rotas antigas"; $("cAll").classList.add("arm"); return; }
  clearTimeout(allArm); allArm = 0; $("cAll").textContent = "Usar esse valor em todas as rotas"; $("cAll").classList.remove("arm");
  novoValor(true);
};
for (const [id, k] of [["cP1","p1"],["cP2","p2"]]) $(id).onchange = e => { cfg[k] = intIn(e.target.value, 1, 28, cfg[k]); e.target.value = cfg[k]; save(); render(); };

/* ---- backup ---- */
function backupTxt(){ return JSON.stringify({app: "minhas-rotas", v: 1, em: new Date().toISOString(), cfg, dias, comb}); }
const bkNome = ext => "minhas-rotas-backup-" + now() + "." + ext;
function marcaBk(msg){ bk = now(); save(); renderCfg(); render(); $("bkMsg").textContent = msg; }
function baixar(){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([backupTxt()], {type: "application/json"}));
  a.download = bkNome("json"); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  marcaBk("Backup baixado. Está na pasta Downloads.");
}
$("bkDown").onclick = baixar;
$("bkShare").onclick = async () => {
  const f = new File([backupTxt()], bkNome("txt"), {type: "text/plain"});
  if (navigator.canShare && navigator.canShare({files: [f]})) {
    try { await navigator.share({files: [f], title: "Backup Minhas Rotas"}); marcaBk("Backup enviado."); }
    catch(e) { if (e && e.name !== "AbortError") baixar(); }
  } else baixar();
};
let pend = null;
$("bkLoad").onclick = () => { $("bkFile").value = ""; $("bkFile").click(); };
$("bkFile").onchange = async e => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  $("bkMsg").textContent = "";
  try {
    if (f.size > 5e6) throw 0;
    const o = JSON.parse(await f.text());
    if (!o || o.app !== "minhas-rotas") throw 0;
    pend = {cfg: cleanCfg(o.cfg), dias: clean(o.dias), comb: cleanC(o.comb)};
    if (!pend.cfg.valores.length) throw 0;
    const nr = Object.values(pend.dias).reduce((s,n) => s + n, 0);
    $("bkAskTxt").textContent = "Esse backup tem " + nr + (nr === 1 ? " rota" : " rotas") + " e " + pend.comb.length + (pend.comb.length === 1 ? " gasto" : " gastos") + " de combustível" + (RX.test(String(o.em).slice(0,10)) ? ", feito em " + longo(String(o.em).slice(0,10)) : "") + ". Trocar tudo o que está neste celular por ele?";
    $("bkAsk").hidden = false;
  } catch(_) { pend = null; $("bkAsk").hidden = true; $("bkMsg").textContent = "Esse arquivo não é um backup do Minhas Rotas."; }
};
$("bkNo").onclick = () => { pend = null; $("bkAsk").hidden = true; };
$("bkYes").onclick = () => {
  if (!pend) return;
  cfg = pend.cfg; dias = pend.dias; comb = pend.comb; pend = null;
  $("bkAsk").hidden = true; save(); render(); renderCfg();
  $("bkMsg").textContent = "Pronto, dados restaurados.";
};

/* ---- apagar tudo ---- */
let wipeArm = 0;
$("wipe").onclick = () => {
  if (!wipeArm) { wipeArm = setTimeout(() => { wipeArm = 0; $("wipe").textContent = "Apagar tudo deste celular"; $("wipe").classList.remove("arm"); }, 5000); $("wipe").textContent = "Toque de novo para apagar tudo"; $("wipe").classList.add("arm"); return; }
  clearTimeout(wipeArm); wipeArm = 0;
  try { localStorage.removeItem(LS); } catch(e) {}
  cfg = CFG0(); dias = {}; comb = []; bk = ""; sel = now(); fSel = now();
  $("wipe").textContent = "Apagar tudo deste celular"; $("wipe").classList.remove("arm");
  $("wVal").value = ""; renderSetup(); render(); tab("setup"); note("");
};

/* ---- instalar ---- */
let deferred = null;
const instalado = () => matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
function renderInstall(){
  const inst = instalado();
  $("instBar").hidden = !(deferred && !inst && pronto());
  $("iBtn").hidden = !(deferred && !inst);
  $("iTxt").textContent = inst ? "O app já está instalado neste celular. ✅"
    : deferred ? "Toque no botão para pôr o Minhas Rotas na tela inicial. Ele abre como um app e funciona até sem internet."
    : ios ? "No Safari, toque em Compartilhar e depois em \"Adicionar à Tela de Início\"."
    : "No Chrome, toque no menu ⋮ e depois em \"Instalar app\" ou \"Adicionar à tela inicial\".";
}
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; renderInstall(); });
addEventListener("appinstalled", () => { deferred = null; renderInstall(); });
async function instalar(){ if (!deferred) return; const d = deferred; deferred = null; d.prompt(); try { await d.userChoice; } catch(e) {} renderInstall(); }
$("instBtn").onclick = instalar; $("iBtn").onclick = instalar;
function pedirPersistencia(){ try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch(e) {} }

/* ---- eventos ---- */
$("add").onclick = () => step(1);
$("plus").onclick = () => step(1);
$("minus").onclick = () => step(-1);
{ const el = $("num"); let x = 0, y = 0, on = false;
  el.addEventListener("pointerdown", e => { on = true; x = e.clientX; y = e.clientY; try { el.setPointerCapture(e.pointerId); } catch(_) {} });
  el.addEventListener("pointermove", e => { if (!on) return; const d = (y - e.clientY) + (e.clientX - x); if (Math.abs(d) >= 36) { step(d > 0 ? 1 : -1); x = e.clientX; y = e.clientY; } });
  const end = () => { on = false; }; el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  el.addEventListener("keydown", e => { if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); step(1); } if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); step(-1); } });
}
$("prev").onclick = () => { sel = addDays(sel,-1); render(); };
$("next").onclick = () => { sel = addDays(sel,1); render(); };
$("date").onchange = e => { if (RX.test(e.target.value)) { sel = e.target.value; render(); } };
$("strip").onclick = e => { const b = e.target.closest("button[data-k]"); if (b && !b.disabled) { sel = b.dataset.k; render(); } };
for (const w of ["dia","comb","quinz","cfg"]) $("b-" + w).onclick = () => tab(w);
$("bkBar").onclick = () => tab("cfg");
$("fPrev").onclick = () => { fSel = addDays(fSel,-1); renderFuel(); };
$("fNext").onclick = () => { fSel = addDays(fSel,1); renderFuel(); };
$("fDate").onchange = e => { if (RX.test(e.target.value)) { fSel = e.target.value; renderFuel(); } };
$("fVal").oninput = () => { $("fErr").textContent = ""; };
$("fVal").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("fSave").click(); } };
$("fSave").onclick = () => {
  const c = lerValor($("fVal").value);
  if (c === null) { $("fErr").textContent = "Digite o valor, por exemplo 120,50"; $("fVal").focus(); return; }
  comb.push({id: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2,6), d: fSel, c});
  $("fVal").value = ""; $("fErr").textContent = "";
  pop.textContent = "− " + brl(c/100) + " ⛽"; anim(van,"back"); anim(pop,"show");
  render(); save();
};
$("fList").onclick = e => {
  const b = e.target.closest("button[data-id]"); if (!b) return;
  const x = comb.find(z => z.id === b.dataset.id); if (!x) return;
  clearTimeout(fArmT);
  if (fArm !== x.id) { fArm = x.id; fArmT = setTimeout(() => { fArm = null; renderFuel(); }, 4000); renderFuel(); return; }
  fArm = null;
  comb = comb.filter(z => z.id !== x.id); render(); save();
};
/* outra aba ou volta do fundo: relê o que está guardado e o dia de hoje */
document.addEventListener("visibilitychange", () => { if (!document.hidden) { load(); render(); if (aba === "cfg") renderCfg(); } });
addEventListener("storage", e => { if (e.key === LS) { load(); render(); } });

/* ---- início ---- */
load();
renderSetup();
render();
const pedida = new URLSearchParams(location.search).get("aba");
tab(["dia","comb","quinz","cfg"].includes(pedida) ? pedida : "dia");
if (pronto()) note(temDados() ? "Salvo neste celular" : "");

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

/* para os testes */
window.__mr = {valorC, quinzena, brutoQ, combQ, lerValor, cleanCfg, clean, cleanC, set: (c,d,k) => { cfg = cleanCfg(c); dias = clean(d); comb = cleanC(k); }};
})();
