/* =========================================================
   親情重量測量系統｜2026《無人簽收 UNCLAIMED》
   需要調整的內容都在最上方的 CONFIG，一般不用改下面的程式
   ========================================================= */
const CONFIG = {
 lifespan: 81,
lifespanByWho: {
  "父親": 77,
  "母親": 84,
  "家人": 81
},
  minAge: 1,             // 可輸入的最小年齡
  maxAge: 120,           // 可輸入的最大年齡
  daysPerYear: 365.25,
  loadingStepMs: 900,    // 測量中每行文字停留時間（共三行 ≈ 2.7 秒）
  idleResetSec: 90,      // 任一操作畫面無操作幾秒後自動返回首頁
  countMs: 2200,         // 天數跳動動畫時間
  revealGapMs: 1400,     // 結果各項目依序出現的間隔
  // 共餐頻率選項：label 為按鈕文字、perYear 為「一年約吃幾頓」（null＝沒有固定頻率，不推算）
  specialYears: 1,        // 年齡已達基準時，以「接下來的一年」換算
  idleWarnSec: 10,       // 自動返回前幾秒顯示提示
mealOptions:[
  {label:"幾乎每天",perYear:350},
  {label:"每週 1 次",perYear:365.25/7},
  {label:"每月 1 次",perYear:12},
  {label:"每三個月 1 次",perYear:4},
  {label:"每年 1 次",perYear:1},
  {label:"沒有固定頻率",perYear:null}
],
  mealNA:"尚未計量",     // 沒有固定頻率時，共餐數字區塊顯示的文字
loadingTexts: ["正在讀取資訊……","正在核算時間存量……","正在核對剩餘庫存……"],
  texts: {               // 待機頁等靜態文案（對應 index.html 的 data-t）
  title:"時間庫存盤點系統", lead:"我們總把「下次」說得很輕，卻忘了時間也有重量", start:"開始盤點",
calc:"核算庫存", redo:"重新盤點", end:"結束作業",
    quote:"我們說了好多次「下次」，卻從未數過還有多少個「以後」",
    note:"以上數據僅為情境模擬，不代表個人實際壽命或未來相處次數。"
  },
  messages:{
    special:"有些時間，無法用剩餘來衡量。",
   noWho:"請先選擇盤點對象。", noAge:"請輸入對方目前的年齡。", noMyAge:"請輸入你目前的年齡。", noMeal:"請選擇你們一起吃飯的頻率。",
    badAge:"對方年齡請輸入 1 到 120 之間的整數。", badMyAge:"你的年齡請輸入 1 到 120 之間的整數。",
    over:"有些時間，已經無法透過數字衡量。"
  }
};

/* ---------- 取得元素 ---------- */
const $ = id => document.getElementById(id);
const stages = document.querySelectorAll(".stage");
let who = "", meal = null, timers = [], idleTimer = null, warnTimer = null, cdTimer = null, runId = 0, cur = null, extPick = null, swUpdated = false, swReg = null;

/* 套用文案 */
document.querySelectorAll("[data-t]").forEach(el=>{
  const k = el.dataset.t; if (CONFIG.texts[k]) el.textContent = CONFIG.texts[k];
});

/* ---------- 工具 ---------- */
const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
const clearAll = () => { runId++; timers.forEach(clearTimeout); timers = []; clearTimeout(idleTimer); clearTimeout(warnTimer); clearInterval(cdTimer); $("idleWarn").hidden = true; };
const isOn = id => $(id).classList.contains("active");
const pad = (n,l=4) => String(n).padStart(l,"0");
function go(id, status){            // 切換階段
  stages.forEach(s => s.classList.toggle("active", s.id === id));
  const to = $(id); if (to) to.scrollTop = 0; window.scrollTo(0,0);   // 切換頁面時回到頂端，避免停留在上一頁底部
  $("statusText").textContent = "狀態：" + status;
  armIdle();
}

/* ---------- 計算邏輯（單獨成函式，方便修改）---------- */
function mealsFor(years, i){ const p = CONFIG.mealOptions[i].perYear; return p === null ? null : Math.floor(years * p); }
function calculate(age, myAge, mealIdx){
// 依盤點對象套用不同壽命基準，取兩人較短的剩餘時間
const lifespan = CONFIG.lifespanByWho[who] ?? CONFIG.lifespan;
const gap = Math.min(lifespan - age, CONFIG.lifespan - myAge);
  const special = gap <= 0;                                  // 已達或超過基準：改為「接下來的一年」
  const years = special ? CONFIG.specialYears : gap;
  return { special, years,
    days: special ? null : Math.floor(gap * CONFIG.daysPerYear),   // 相處時間情境換算（天）
    newYears: special ? null : Math.floor(gap),                    // 粗略：每年一次農曆新年
    meals: mealsFor(years, mealIdx) };                             // 共餐次數；沒有固定頻率為 null
}
function readAge(id, noMsg, badMsg){ // 回傳年齡或 null，並顯示錯誤
  const raw = $(id).value.trim();
  if (raw === "") return fail(noMsg);
  const n = Number(raw);
  if (!/^\d+$/.test(raw) || n < CONFIG.minAge || n > CONFIG.maxAge) return fail(badMsg);
  return n;
}
function readAll(){ // 依序檢查：對象 → 對方年齡 → 自己年齡
  if (!who) return fail(CONFIG.messages.noWho);
  const a = readAge("ageInput", CONFIG.messages.noAge, CONFIG.messages.badAge); if (a === null) return null;
  const m = readAge("myAgeInput", CONFIG.messages.noMyAge, CONFIG.messages.badMyAge); if (m === null) return null;
  if (meal === null) return fail(CONFIG.messages.noMeal);
  $("errMsg").textContent = ""; return { age:a, myAge:m, meal };
}
function fail(m){ $("errMsg").textContent = m; return null; }

/* ---------- 輸入頁 ---------- */
document.querySelectorAll(".choice").forEach(b=>b.addEventListener("click",()=>{
  who = b.dataset.who;
  document.querySelectorAll(".choice").forEach(c=>c.classList.toggle("on", c===b));
  $("errMsg").textContent = "";
}));
// 產生共餐頻率按鈕（輸入頁與延伸互動共用），點選後亮起（單選）
function buildMeals(box, onPick){
  CONFIG.mealOptions.forEach((o,i)=>{
    const b = document.createElement("button");
    b.className = "meal-opt"; b.textContent = o.label;
    b.onclick = () => { box.querySelectorAll(".meal-opt").forEach(x=>x.classList.toggle("on", x===b)); onPick(i); };
    box.appendChild(b);
  });
}
buildMeals($("mealChoices"), i => { meal = i; $("errMsg").textContent = ""; });
// 兩個年齡欄位共用同一套邏輯；start 為第一次按 ＋／－ 時的起始值
function bindAge(inputId, minusId, plusId, start){
  const el = $(inputId);
  el.readOnly = true; el.setAttribute("inputmode","none");   // 不跳出 iPad 內建鍵盤，改用畫面數字鍵
  el.addEventListener("pointerdown", ()=>setActive(inputId));
  el.addEventListener("input", ()=>{ el.value = el.value.replace(/\D/g,"").slice(0,3); $("errMsg").textContent=""; });
  const bump = d => { setActive(inputId); const v = Number(el.value) || (d>0 ? start-1 : start+1); el.value = Math.min(CONFIG.maxAge, Math.max(CONFIG.minAge, v+d)); $("errMsg").textContent=""; };
  $(minusId).onclick = () => bump(-1);
  $(plusId).onclick = () => bump(1);
}
/* 畫面數字鍵：輸入到目前亮框的欄位 */
let activeId = "ageInput";
function setActive(id){
  activeId = id;
  ["ageInput","myAgeInput"].forEach(i=>$(i).classList.toggle("active", i===id));
}
$("keypad").addEventListener("click", e=>{
  const k = e.target.closest(".key")?.dataset.k; if (k === undefined) return;
  const el = $(activeId); let v = el.value;
  if (k === "clear") v = "";
  else if (k === "del") v = v.slice(0,-1);
  else if (v.length < 3 && !(v === "" && k === "0")) v += k;   // 最多 3 位，不接受開頭 0
  el.value = v; $("errMsg").textContent = "";
  // 對方年齡輸入完成（兩位數且大於 12，或已三位數）→ 自動跳到「你的年齡」
  const n = Number(v);
  if (activeId === "ageInput" && k !== "clear" && k !== "del" && (v.length === 3 || (v.length === 2 && n > 12)) && $("myAgeInput").value === "") setActive("myAgeInput");
});
setActive("ageInput");
bindAge("ageInput","ageMinus","agePlus",50);        // 對方
bindAge("myAgeInput","myAgeMinus","myAgePlus",25);  // 自己

/* ---------- 流程 ---------- */
$("btnStart").onclick = () => { if (!isOn("s-idle")) return; setActive("ageInput"); go("s-input","登記中"); };
$("btnCalc").onclick = () => { if (!isOn("s-input")) return; const r = readAll(); if (r) runLoading(r.age, r.myAge, r.meal); };

function runLoading(age, myAge, mealIdx){
  go("s-loading","測量中");
  $("loadNo").textContent = "貨品編號 NO." + pad(Math.floor(Math.random()*9000)+1000);
  const total = CONFIG.loadingTexts.length * CONFIG.loadingStepMs, t0 = performance.now();
  CONFIG.loadingTexts.forEach((t,i)=>later(()=>{ $("loadText").textContent = t; }, i*CONFIG.loadingStepMs));
  (function tick(){ // 進度條與數字跳動
    const p = Math.min(1,(performance.now()-t0)/total);
    $("loadBar").style.width = p*100 + "%";
    $("loadNum").textContent = (Math.random()*999).toFixed(1).padStart(5,"0");
    if (p < 1) timers.push(setTimeout(tick, 60));
  })();
  later(()=>showResult(age, myAge, mealIdx), total + 300);
}

function showResult(age, myAge, mealIdx){
  const r = calculate(age, myAge, mealIdx);
  cur = { ...r, meal: mealIdx };
 go("s-result","盤點完成");
 $("reportNo").textContent = "庫存盤點報告 NO." + pad(Math.floor(Math.random()*9000)+1000);
  $("whoTag").textContent = "盤點對象：" + (who==="家人" ? "其他家人" : who) + "　／　" + age + " 歲";
 $("baseTag").textContent = "對方 " + (CONFIG.lifespanByWho[who] ?? CONFIG.lifespan) + " 歲／自身 " + CONFIG.lifespan + " 歲為情境模擬基準";
  document.querySelectorAll(".rv").forEach(e=>e.classList.remove("show"));
  $("daysNum").textContent = "0"; $("mealNum").textContent = "0"; $("mealNum").classList.remove("na"); $("nyNum").textContent = "0";
  $("rvDays").hidden = $("rvNy").hidden = r.special;     // 特殊畫面：只留共餐區塊
  $("overText").hidden = !r.special; $("overText").textContent = CONFIG.messages.special;
$("mealCap").textContent = (r.special ? "接下來的一年，還能一起吃的飯" : "還能一起吃的飯"); $("mealBasis").hidden = false;
$("mealUnit").style.display = r.meals === null ? "none" : "";
  const show = (id, ms) => later(()=>$(id).classList.add("show"), ms), g = CONFIG.revealGapMs;
  const meal = ms => {             // 共餐區塊：有頻率→數字跳動；沒有固定頻率→尚未計量
    show("rvMeal", ms);
    if (r.meals === null){ $("mealNum").textContent = CONFIG.mealNA; $("mealNum").classList.add("na"); $("mealCap").textContent = r.special ? "接下來的一年，還能一起吃的飯" : "還能一起吃的飯"; $("mealBasis").hidden = true; }
    else later(()=>countUp("mealNum", r.meals, 900), ms);
  };
  let t;
  if (r.special){
    show("overText", 400); meal(400+g); t = 400+g*2;
  } else {
    show("rvDays", 400); later(()=>countUp("daysNum", r.days, CONFIG.countMs), 600);
    t = 600 + CONFIG.countMs + 600;
    meal(t); show("rvNy", t+g); later(()=>countUp("nyNum", r.newYears, 900), t+g); t += g*2;
  }
  show("rvQuote", t); show("rvNote", t+g*0.5); show("rvBtns", t+g);
}

function countUp(id, target, ms, from = 0){      // 數字逐步跳動（重置後舊動畫自動停止）
  const t0 = performance.now(), el = $(id), run = runId;
  (function f(now){
    if (run !== runId) return;
    const p = Math.min(1,(now-t0)/ms), e = 1-Math.pow(1-p,3);
    el.textContent = Math.round(from + (target-from)*e).toLocaleString("en-US");
    if (p < 1) requestAnimationFrame(f);
  })(t0);
}

/* ---------- 延伸互動：如果，我們再多吃幾頓飯呢？ ---------- */
buildMeals($("extChoices"), i => {
  if (!cur) return;
  const n = mealsFor(cur.years, i), base = cur.meals, el = $("extNew");
  const prev = extPick === null || n === null ? 0 : (mealsFor(cur.years, extPick) ?? 0);
  extPick = i;
  $("extNewLbl").textContent = "調整為：" + CONFIG.mealOptions[i].label;
  $("extNewUnit").textContent = n === null ? "" : "頓";
  el.classList.toggle("na", n === null);
  if (n === null) el.textContent = CONFIG.mealNA; else countUp("extNew", n, 700, prev);
  // 差距以中性文字呈現；原本沒有固定頻率時不顯示差值
  const d = $("extDiff");
  if (base === null || n === null) d.textContent = "";
  else if (n > base) d.textContent = "你們可能多擁有 " + (n-base).toLocaleString("en-US") + " 頓飯";
  else if (n === base) d.textContent = "與目前的相處頻率相同";
  else d.textContent = "兩種相處方式相差 " + (base-n).toLocaleString("en-US") + " 頓飯";
});
$("btnExt").onclick = () => {
  if (!isOn("s-result") || !cur) return;
  extPick = null;
  document.querySelectorAll("#extChoices .meal-opt").forEach(x=>x.classList.remove("on"));
  $("extBaseLbl").textContent = "原本：" + CONFIG.mealOptions[cur.meal].label;
  $("extBase").classList.toggle("na", cur.meals === null);
  $("extBase").textContent = cur.meals === null ? CONFIG.mealNA : cur.meals.toLocaleString("en-US");
  $("extBaseUnit").textContent = cur.meals === null ? "" : "頓";
  $("extNewLbl").textContent = "請選擇頻率"; $("extNew").textContent = "--"; $("extNew").classList.remove("na"); $("extNewUnit").textContent = ""; $("extDiff").textContent = "";
  $("extScope").textContent = (cur.special ? "以接下來的一年為情境" : "以 " + CONFIG.lifespan + " 歲為情境模擬基準") + "。" + CONFIG.texts.note;
  go("s-extend","延伸模擬");
};
$("btnBack").onclick = () => { if (isOn("s-extend")) go("s-result","報告完成"); };

/* ---------- 重置：清除所有輸入、動畫、計時器與延伸互動狀態 ---------- */
function reset(redo = false){
  clearAll(); who = ""; meal = null; cur = null; extPick = null;
  ["ageInput","myAgeInput"].forEach(i=>$(i).value = "");
  $("errMsg").textContent = "";
  document.querySelectorAll(".choice,.meal-opt").forEach(c=>c.classList.remove("on"));
  document.querySelectorAll(".rv").forEach(e=>e.classList.remove("show"));
  ["daysNum","mealNum","nyNum","extBase"].forEach(i=>$(i).textContent = "0");
  ["whoTag","baseTag","reportNo","loadNo","loadText","extBaseLbl","extNewLbl","extDiff","extScope"].forEach(i=>$(i).textContent = "");
  $("extNew").textContent = "--"; $("loadBar").style.width = "0";
  setActive("ageInput");

  if (redo === true) {
    go("s-input","登記中");
    armIdle();
  } else {
    go("s-idle","待機");
    if (swReg) swReg.update().catch(()=>{});
    if (swUpdated) location.reload();
  }
}
["btnEnd","btnEnd2"].forEach(i => $(i).onclick = () => reset());
$("btnRedo").onclick = () => reset(true);
/* 輸入頁「返回首頁」：清空本次輸入與狀態，回到歡迎頁（不重新載入網頁） */
$("btnHome").onclick = () => { if (!isOn("s-input")) return; reset(); };


/* ---------- 閒置偵測：N 秒無操作自動返回，最後 10 秒顯示提示 ---------- */
function armIdle(){
  clearTimeout(idleTimer); clearTimeout(warnTimer); clearInterval(cdTimer); $("idleWarn").hidden = true;
  if (isOn("s-idle")) return;
  warnTimer = setTimeout(()=>{
    let left = CONFIG.idleWarnSec; const t = $("idleWarnText");
    const draw = () => t.textContent = left + " 秒後將返回首頁，點一下螢幕即可繼續";
    draw(); $("idleWarn").hidden = false;
    cdTimer = setInterval(()=>{ left = Math.max(0,left-1); draw(); }, 1000);
  }, (CONFIG.idleResetSec - CONFIG.idleWarnSec)*1000);
  idleTimer = setTimeout(reset, CONFIG.idleResetSec*1000);
}
document.addEventListener("pointerdown", armIdle, true);
document.addEventListener("keydown", armIdle, true);

/* ---------- 展場防誤觸：禁止選取、長按選單、拖曳與雙指縮放 ---------- */
["contextmenu","dragstart","gesturestart","selectstart"].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));

/* ---------- 離線：註冊 Service Worker（相對路徑，支援 GitHub Pages 子路徑）---------- */
if ("serviceWorker" in navigator){
  const hadCtrl = !!navigator.serviceWorker.controller;
  addEventListener("load", () => navigator.serviceWorker.register("./sw.js",{scope:"./"}).then(r => { swReg = r; r.update().catch(()=>{}); }).catch(()=>{}));
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadCtrl) return;                              // 第一次安裝不需要重新載入
    swUpdated = true; if (isOn("s-idle")) location.reload();
  });
}
