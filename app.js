/* ---------- ПЕРЕНАПРАВЛЕНИЕ СТРАНИЦ ---------- */
function redirectToCabinet() {
  // Проверяем, находимся ли мы уже в кабинете
  if (!window.location.pathname.includes('cabinet.html')) {
    window.location.href = 'cabinet.html';
  }
}

function redirectToLanding() {
  // Проверяем, находимся ли мы уже на лендинге
  if (!window.location.pathname.includes('landing.html') && window.location.pathname !== '/') {
    window.location.href = 'landing.html';
  }
}
/* ---------- ХРАНЕНИЕ ДАННЫХ ---------- */
let USERS = JSON.parse(localStorage.getItem("users") || "{}");
let POLICIES = JSON.parse(localStorage.getItem("policies") || "[]");
let CLAIMS = JSON.parse(localStorage.getItem("claims") || "[]");
let CANCELS = JSON.parse(localStorage.getItem("cancels") || "[]");

let CURRENT = null;
let CURRENT_CALC = { category: null, params: {}, price: 0 };
let CURRENT_CANCEL_POLICY = null;

/* ---------- СОХРАНЕНИЕ ---------- */
function saveAll() {
  localStorage.setItem("users", JSON.stringify(USERS));
  localStorage.setItem("policies", JSON.stringify(POLICIES));
  localStorage.setItem("claims", JSON.stringify(CLAIMS));
  localStorage.setItem("cancels", JSON.stringify(CANCELS));
  if(CURRENT) localStorage.setItem("current", JSON.stringify(CURRENT));
}

/* ---------- TOAST ---------- */
function toast(msg) {
  const div = document.createElement("div");
  div.className = "toast";
  div.innerHTML = msg;
  document.getElementById("toastContainer").appendChild(div);
  setTimeout(() => div.remove(), 3000);
}

/* ---------- MODAL ---------- */
function openAuthModal(mode){
  document.getElementById("authModal").style.display="block";
  if(mode==="login") setRegMode(false);
  else setRegMode(true);
}
function closeAuthModal(){ document.getElementById("authModal").style.display="none"; }
function openCancelModal(policyId){
  CURRENT_CANCEL_POLICY = policyId;
  document.getElementById("cancelReason").value="";
  document.getElementById("cancelModal").style.display="block";
}
function closeCancelModal(){ document.getElementById("cancelModal").style.display="none"; }

/* ---------- РЕГИСТРАЦИЯ / ВХОД ---------- */
let REG_MODE = false;
function toggleReg(){ setRegMode(!REG_MODE); }
function setRegMode(val){
  REG_MODE=val;
  document.getElementById("regFields").style.display=REG_MODE?"block":"none";
  document.getElementById("modalTitle").innerText=REG_MODE?"Регистрация":"Вход";
  document.getElementById("authBtn").innerText=REG_MODE?"Создать аккаунт":"Войти";
  document.getElementById("toggleRegBtn").innerText=REG_MODE?"Вход":"Регистрация";
}

function tryAuth(){
  const role=document.getElementById("authRole").value;
  const login=document.getElementById("authLogin").value.trim();
  const pass=document.getElementById("authPassword").value.trim();
  if(!login||!pass){ toast("Введите логин и пароль"); return; }

  if(REG_MODE){
    if(USERS[login]){ toast("Логин занят"); return; }
    USERS[login]={
      pass, role, 
      fio: document.getElementById("regFIO").value.trim(),
      email: document.getElementById("regEmail").value.trim(),
      phone: document.getElementById("regPhone").value.trim()
    };
    saveAll();
    toast("Аккаунт создан!");
    setRegMode(false);
    return;
  }

  if(!USERS[login] || USERS[login].pass!==pass){ toast("Неверный логин или пароль"); return; }

  CURRENT={login,...USERS[login]};
  saveAll();
  toast("Успешный вход!");
  
  // Перенаправляем в кабинет
  setTimeout(() => {
    redirectToCabinet();
  }, 100);
}

function logout(){ CURRENT=null; localStorage.removeItem("current"); window.location.href="landing.html"; }

/* ---------- КАБИНЕТ ---------- */
function renderCabinet(){
  if(!CURRENT){ window.location.href="landing.html"; return; }

  document.getElementById("welcome").innerText=`Здравствуйте, ${CURRENT.fio || CURRENT.login}`;
  const isClient=CURRENT.role==="client";
  document.getElementById("clientBlock").style.display=isClient?"block":"none";
  document.getElementById("agentBlock").style.display=isClient?"none":"block";

  renderTables();
}

function renderTables(){
  // Клиент – полисы
  const cp=document.querySelector("#clientPolicies tbody");
  if(cp) cp.innerHTML=POLICIES.filter(p=>p.owner===CURRENT.login).map(p=>`
    <tr>
      <td>${p.id}</td>
      <td>${p.category}</td>
      <td>${prettyParams(p.params)}</td>
      <td>${p.price}</td>
      <td>${p.status}</td>
      <td>
        <button onclick="editPolicy(${p.id})">Изменить</button>
        <button onclick="openCancelModal(${p.id})">Расторгнуть</button>
      </td>
    </tr>
  `).join("");

  // Клиент – заявки
  const cc=document.querySelector("#clientClaims");
  if(cc) cc.innerHTML=CLAIMS.filter(c=>c.owner===CURRENT.login).map(c=>`
    <li><b>Полис ${c.policy}</b>: ${c.text} — <span>${c.status}</span></li>
  `).join("");

  // Агент – полисы
  const ap=document.querySelector("#agentPolicies tbody");
  if(ap) ap.innerHTML=POLICIES.map(p=>`
    <tr>
      <td>${p.id}</td>
      <td>${p.owner}</td>
      <td>${p.category}</td>
      <td>${prettyParams(p.params)}</td>
      <td>${p.price}</td>
      <td>${p.status}</td>
    </tr>
  `).join("");

  // Агент – заявки
  const ac=document.querySelector("#agentClaims tbody");
  if(ac) ac.innerHTML=CLAIMS.map(c=>`
    <tr>
      <td>${c.id}</td><td>${c.owner}</td><td>${c.policy}</td><td>${c.text}</td><td>${c.status}</td>
      <td>
        <button onclick="approveClaim(${c.id})">Одобрить</button>
        <button onclick="rejectClaim(${c.id})">Отклонить</button>
      </td>
    </tr>
  `).join("");

  // Агент – расторжения
  const cancelTable=document.querySelector("#agentCancelClaims tbody");
  if(cancelTable) cancelTable.innerHTML=CANCELS.map(c=>`
    <tr>
      <td>${c.id}</td><td>${c.owner}</td><td>${c.policy}</td><td>${c.reason}</td><td>${c.status}</td>
      <td>
        <button onclick="approveCancel(${c.id})">Одобрить</button>
        <button onclick="rejectCancel(${c.id})">Отклонить</button>
      </td>
    </tr>
  `).join("");
}

/* ---------- ПАРАМЕТРЫ КАЛЬКУЛЯТОРА ---------- */
const PARAM_SETS={
  dms:[{id:"age", name:"Возраст", type:"number", min:1, max:100}],
  travel:[{id:"days", name:"Длительность поездки (дней)", type:"number", min:1},{id:"country", name:"Страна", type:"text"}],
  home:[{id:"value", name:"Стоимость имущества (₽)", type:"number", min:10000},{id:"area", name:"Площадь (м²)", type:"number", min:1}],
  auto:[{id:"car", name:"Марка авто", type:"text"},{id:"power", name:"Мощность (л.с.)", type:"number", min:40, max:500},{id:"age", name:"Возраст водителя", type:"number", min:18}]
};

function saveCat(){
  const cat=document.getElementById("catSelect").value;
  CURRENT_CALC.category=cat;
  const div=document.getElementById("params");
  div.innerHTML="";
  if(!cat) return;
  PARAM_SETS[cat].forEach(p=>{
    div.innerHTML+=`
      <label class="paramItem">
        <span>${p.name}</span>
        <input id="param_${p.id}" type="${p.type}" ${p.min?`min="${p.min}"`:""} ${p.max?`max="${p.max}"`:""}>
      </label>
    `;
  });
}

/* ---------- КАЛЬКУЛЯТОР ---------- */
function switchTab(n){
  document.querySelectorAll(".tabBtn").forEach((b,i)=>b.classList.toggle("active",i===n));
  document.querySelectorAll(".tabContent").forEach((c,i)=>{
    c.style.display = i===n ? "block" : "none";
  });
  
  // Автоматически рассчитываем цену при переходе на вкладку результата
  if(n === 2) {
    calcPrice();
  }
}

function calcPrice(){
  const cat=CURRENT_CALC.category;
  if(!cat) return;

  let params={};
  PARAM_SETS[cat].forEach(p=>{ params[p.id]=document.getElementById("param_"+p.id).value; });

  let sum=0;
  if(cat==="dms") sum=Number(params.age)*800;
  if(cat==="travel") sum=Number(params.days)*2100;
  if(cat==="home") sum=Math.round(Number(params.value)*0.02);
  if(cat==="auto") sum=Number(params.power)*300+Number(params.age)*100;

  CURRENT_CALC.params=params;
  CURRENT_CALC.price=sum;

  document.getElementById("result").innerHTML=`
    <div class="resultCard">
      <h3>Итоговая стоимость:</h3>
      <div class="price">${sum} ₽</div>
    </div>
  `;
}

function savePolicy(){
  calcPrice();
  if(!CURRENT_CALC.price) return toast("Сначала рассчитайте полис");

  const id=Date.now();
  POLICIES.push({
    id, owner:CURRENT.login, category:CURRENT_CALC.category, params:{...CURRENT_CALC.params}, price:CURRENT_CALC.price, status:"оформлен"
  });
  saveAll();
  toast("Полис сохранён!");
  CURRENT_CALC={category:null, params:{}, price:0};
  document.getElementById("catSelect").value="";
  document.getElementById("params").innerHTML="";
  document.getElementById("result").innerHTML="";
  showCab();
}

/* ---------- ЗАЯВКИ ---------- */
function clientCreateClaim(){
  const pol=document.getElementById("clPolId").value.trim();
  const txt=document.getElementById("clText").value.trim();
  if(!pol||!txt){ toast("Введите номер полиса и описание"); return; }

  CLAIMS.push({ id:Date.now(), owner:CURRENT.login, policy:pol, text:txt, status:"на рассмотрении" });
  saveAll(); renderTables();
  toast("Заявка отправлена!");
}

/* ---------- РАСТОРЖЕНИЯ ---------- */
document.getElementById("cancelSubmit")?.addEventListener("click",()=>{
  const reason=document.getElementById("cancelReason").value.trim();
  if(!reason){ toast("Укажите причину"); return; }
  CANCELS.push({ id:Date.now(), owner:CURRENT.login, policy:CURRENT_CANCEL_POLICY, reason, status:"на рассмотрении" });
  saveAll(); renderTables(); closeCancelModal(); toast("Заявка на расторжение отправлена!");
});

/* ---------- АГЕНТ ---------- */
function approveClaim(id){ const c=CLAIMS.find(x=>x.id==id); if(c) c.status="одобрено"; saveAll(); renderTables(); }
function rejectClaim(id){ const c=CLAIMS.find(x=>x.id==id); if(c) c.status="отклонено"; saveAll(); renderTables(); }
function approveCancel(id){ const c=CANCELS.find(x=>x.id==id); if(c) c.status="одобрено"; saveAll(); renderTables(); }
function rejectCancel(id){ const c=CANCELS.find(x=>x.id==id); if(c) c.status="отклонено"; saveAll(); renderTables(); }

/* ---------- ИЗМЕНЕНИЕ ПОЛИСА ---------- */
function editPolicy(id){
  const p=POLICIES.find(x=>x.id==id);
  if(!p) return toast("Полис не найден");
  CURRENT_CALC={category:p.category, params:{...p.params}, price:p.price};
  showCalc();
  switchTab(1);
  saveCat();
  for(let k in p.params){ document.getElementById("param_"+k).value=p.params[k]; }
  document.getElementById("result").innerHTML=`<div class="resultCard"><h3>Итоговая стоимость:</h3><div class="price">${p.price} ₽</div></div>`;
}

/* ---------- Утилиты ---------- */
function prettyParams(p){
  if(!p) return "-";
  try{
    let obj=typeof p==="string"?JSON.parse(p):p;
    return Object.entries(obj).map(([k,v])=>`<div><b>${k}:</b> ${v}</div>`).join("");
  }catch{return p;}
}

function showCab(){ switchTab(0); document.getElementById("calcScreen").style.display="none"; document.getElementById("cabinet").style.display="block"; renderCabinet(); }
function showCalc(){ document.getElementById("cabinet").style.display="none"; document.getElementById("calcScreen").style.display="block"; switchTab(0); }

/* ---------- АВТОВОХОД ---------- */
window.addEventListener('DOMContentLoaded',()=>{
  const u=localStorage.getItem("current");
  if(u){ 
    CURRENT=JSON.parse(u); 
    // Если мы на landing.html и пользователь авторизован - редирект
    if(window.location.pathname.includes('landing.html') || window.location.pathname === '/') {
      window.location.href = "cabinet.html";
    } else {
      renderCabinet(); 
    }
  } else {
    // Если не авторизован и на cabinet.html - редирект на landing
    if(window.location.pathname.includes('cabinet.html')) {
      window.location.href = "landing.html";
    }
  }
});