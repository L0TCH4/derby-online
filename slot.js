// 「押し順を当てろ！」スロット。メダルは競馬と共通で、残高はホストが管理する
(()=>{
"use strict";
document.head.insertAdjacentHTML("beforeend",`<style>
#slot{position:fixed;inset:0;z-index:3;background:#0c1230;overflow-y:auto;padding:6px}
#slot .cab{max-width:440px;min-height:100%;margin:auto;display:flex;flex-direction:column;justify-content:space-between;gap:6px;background:#1d4ed8;border:5px solid #0f2a7a;border-radius:36px 36px 16px 16px;padding:10px}
#slot button{border:0;border-radius:10px;padding:8px;background:#fff;color:#14224a;box-shadow:0 4px #0f2a7a}
#slot button:active:enabled{translate:0 3px;box-shadow:0 1px #0f2a7a}
#slot h1{font-size:22px;text-align:center;color:#ffd83d;text-shadow:0 3px #0f2a7a}
#slot .top{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:13px}
#slot .ladder{display:grid;grid-template-columns:repeat(10,1fr);gap:3px}
#slot .ladder i{font:800 11px sans-serif;text-align:center;background:#0f2a7a;border-radius:4px;padding:4px 0}
#slot .ladder i.got{background:#ffd83d;color:#14224a}
#slot .reels{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;background:#ffd83d;padding:8px;border-radius:12px;position:relative}
#slot .reel{height:156px;overflow:hidden;border-radius:6px;color:#14224a;background:linear-gradient(#aab3c8,#fff 30% 70%,#aab3c8)}
#slot .reel div{height:52px;display:grid;place-items:center;font-size:34px}
#slot .reel.spin div{animation:s-roll .09s linear infinite;filter:blur(1.5px)}
@keyframes s-roll{from{translate:0 -26px}to{translate:0 26px}}
@keyframes s-blink{to{opacity:.15}}
#slot .reels:after{content:"";position:absolute;left:0;right:0;top:60px;height:52px;border:solid #e11d48;border-width:3px 0;pointer-events:none}
#slot .reels.win:after{background:#ffd83d55;animation:s-blink .25s 6 alternate}
#slot .s7{font-family:"Dela Gothic One";color:#e11d48;font-size:40px}
#slot .sb{font:20px "Dela Gothic One";background:#14224a;color:#fff;padding:2px 6px;border-radius:4px}
#slot .led{display:flex;justify-content:space-between;background:#08102e;color:#ffd83d;border-radius:8px;padding:6px 12px}
#smsg{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#slot .stops{display:grid;grid-template-columns:repeat(3,1fr)}
#slot .stops button{width:64px;height:64px;border-radius:50%;justify-self:center;background:#7f1d2d;color:#fff;font-size:18px;opacity:1}
#slot .stops button.lit{background:#ff2e4d;box-shadow:0 0 0 5px #ffd83d,0 0 22px #ffd83d;animation:s-blink .3s infinite alternate}
#slot #slever{font:22px "Dela Gothic One";background:#e11d48;color:#fff;padding:12px}
#stray{height:34px;background:#08102e;border-radius:8px 8px 24px 24px;display:flex;flex-wrap:wrap-reverse;align-content:flex-start;justify-content:center;padding:4px 16px;overflow:hidden}
#stray i{width:20px;height:11px;margin:-1px -3px;border-radius:50%;background:#e9b93a;border:2px solid #9a6b0c}
#slot details{font-size:12px}
@media(max-height:620px){#slot h1{display:none}#stray{display:none}#slot .stops button{width:54px;height:54px}}
</style>`);
document.body.insertAdjacentHTML("beforeend",`<div id="slot" hidden><div class="cab">
<div class="top"><button id="sback">🏇 競馬に戻る</button><span id="srace"></span></div>
<h1>押し順を当てろ！</h1>
<div class="ladder" id="sladder"></div>
<div class="reels" id="sreels"><div class="reel"></div><div class="reel"></div><div class="reel"></div></div>
<div class="led"><span>メダル <b id="scr"></b></span><span>今回 <b id="spay"></b></span></div>
<div id="smsg" aria-live="polite"></div>
<div class="stops"><button data-i="0">左</button><button data-i="1">中</button><button data-i="2">右</button></div>
<button id="slever">レバーを叩く(メダル30枚)</button>
<div id="stray" aria-hidden="true"></div>
<details><summary>遊び方と成績</summary><p>光っているボタンから次に止めるリールを選びます。最初に7を揃えるとボーナス開始。ベルは1〜9回目が10枚、10回目が500枚で、合計590枚です。間違えた場合も3つすべて止めると終了します。当たりは運で決まります。</p><p id="sstats"></p></details>
</div></div>`);
const open=document.createElement("button");
open.textContent="🎰";open.setAttribute("aria-label","スロットで遊ぶ");open.style.cssText="margin-left:4px;padding:3px 8px;font-size:12px";
$("invite").after(open);

const box=$("slot"),KEY="oshijun-v3",SYM=['<span class="s7">7</span>','<span class="sb">BAR</span>',"🔔","🍉","🍇","🍒"];
const reels=[...box.querySelectorAll(".reel")],btns=[...box.querySelectorAll("[data-i]")];
let d={n:0,bonus:0,full:0,best:0};
try{d={...d,...JSON.parse(localStorage.getItem(KEY))}}catch{}
let miss=false,playing=false,waiting=false,step=0,order=[],cands=[],done=[],pay=0,freeze=false,phase="";
const P=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]],rand=n=>Math.random()*n|0;
const beep=(f,t=.1,at=0)=>tone(f,at,t,"square",.05);
const coins=()=>S?.players.find(p=>p.pid===me)?.coins??0;
const send=op=>isHost?slotOp(uid,op):hostConn.send({type:"slot",op});
function stop(i,m){reels[i].classList.remove("spin");reels[i].innerHTML=[rand(6),m,rand(6)].map(x=>`<div>${SYM[x]}</div>`).join("")}
// 択の数: 1(完全ナビ) / 2 / 3 / 6
function choices(){
  if(freeze||step===1)return 1;
  const x=Math.random();
  if(step===0)return x<.1?1:x<.3?2:x<.7?3:6;
  return x<.55?1:x<.83?2:x<.97?3:6;
}
function deal(){
  const k=choices(),all=[...P].sort(()=>Math.random()-.5);
  if(k===6)cands=all;
  else{cands=[];for(const p of all)if(cands.length<k&&!cands.some(c=>c[0]===p[0]))cands.push(p)}
  order=cands[rand(cands.length)];done=[];miss=false;waiting=true;
  reels.forEach(r=>r.classList.add("spin"));$("sreels").classList.remove("win");
  $("smsg").textContent=(step?"ベル "+step+"回目":"7を狙え")+":"+(k===1?"ナビ通りに押せ":k+"択");
  ui();
}
function ui(){
  $("scr").textContent=coins()+"枚";$("spay").textContent=pay+"枚";
  $("slever").disabled=playing||coins()<30||!!S?.lost;
  $("sladder").innerHTML=Array.from({length:10},(_,i)=>`<i class="${i<step-1||(!playing&&pay===590)?"got":""}">${i===9?500:10}</i>`).join("");
  $("sstats").textContent=`遊んだ回数 ${d.n} / ボーナス ${d.bonus} / 590枚達成 ${d.full} / 最高 ${d.best}枚`;
  const set=new Set(cands.filter(c=>done.every((v,i)=>c[i]===v)).map(c=>c[done.length]));
  btns.forEach(b=>{const i=+b.dataset.i;b.className=waiting&&set.has(i)?"lit":"";b.disabled=!waiting||done.includes(i)});
  try{localStorage.setItem(KEY,JSON.stringify(d))}catch{}
}
function press(i){
  if(!waiting||done.includes(i))return;
  if(!miss&&order[done.length]!==i){miss=true;beep(120,.5)}
  done.push(i);
  if(miss){
    stop(i,3+i);
    if(done.length===3){waiting=playing=false;$("smsg").textContent="残念！正解は「"+order.map(j=>"左中右"[j]).join("→")+"」でした"}
    ui();return;
  }
  stop(i,step?2:0);beep(400+done.length*120);
  if(done.length<3){ui();return}
  waiting=false;$("sreels").classList.add("win");
  [523,659,784,1047].forEach((f,n)=>beep(f,.15,n*.09));
  if(step===0)d.bonus++;
  else{
    const p=step===10?500:10;pay+=p;d.best=Math.max(d.best,pay);send("win");
    $("stray").insertAdjacentHTML("beforeend","<i></i>".repeat(step===10?60:4));
    $("smsg").textContent=p+"枚獲得！";
  }
  if(step===10){d.full++;playing=false;ui();return}
  step++;ui();setTimeout(deal,900);
}
$("slever").onclick=()=>{
  if(playing||coins()<30)return;
  playing=true;step=0;pay=0;d.n++;$("stray").innerHTML="";
  send("start");
  freeze=Math.random()<1/400;beep(200);
  if(freeze){waiting=false;ui();[880,660,880,1175].forEach((f,n)=>beep(f,.3,n*.3));setTimeout(deal,1800)}
  else deal();
};
btns.forEach(b=>b.onclick=()=>press(+b.dataset.i));
open.onclick=()=>{box.hidden=false;ui()};
$("sback").onclick=()=>box.hidden=true;
document.addEventListener("keydown",e=>{
  if(box.hidden)return;
  const i=["ArrowLeft","ArrowDown","ArrowRight"].indexOf(e.code);
  if(i>=0){e.preventDefault();press(i)}
  else if(e.code==="Space"&&!e.target.closest("button,summary")){e.preventDefault();$("slever").click()}
});
// 競馬の状況を表示し、発走したら自動で競馬の画面に戻る
setInterval(()=>{
  if(!S)return;
  if(S.phase!==phase){phase=S.phase;if(phase==="race")box.hidden=true}
  if(box.hidden)return;
  $("srace").textContent=S.phase==="bet"?`競馬の締切まで ${Math.max(0,Math.ceil((deadline-performance.now())/1000))}秒`:S.phase==="race"?"レース中":"レース結果発表中";
  $("scr").textContent=coins()+"枚";$("slever").disabled=playing||coins()<30||!!S.lost;
},200);
reels.forEach((r,i)=>stop(i,0));
})();
