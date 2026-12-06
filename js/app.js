// Technik-Quiz: Runden pro Fach, Tagesquiz, Fehler-Training, Statistik.
// Fragen: QUESTIONS (handgeschrieben, js/questions.js) und GEN (berechnete Varianten, js/generators.js).
// Alle Daten bleiben auf dem Gerät (localStorage).
"use strict";

/* ---------- Speicher ---------- */
const KEY = "technik-quiz.v1";
const ROUND = 10, TIME = 20;
function defaults(){ return { stats:{}, wrong:[], seen:[], daily:{}, best:0, timer:false } }
let S;
try{ S=Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY)||"null")||{}) }catch(e){ S=defaults() }
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(S)) }catch(e){} }

/* ---------- Helfer ---------- */
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const todayISO=()=>iso(new Date());
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const nf=n=>n.toLocaleString("de-DE");
const pct=(a,b)=>b?Math.round(a/b*100):0;
function toast(msg){const t=$("#toast");t.textContent=msg;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,2400)}
function rng(seed){let x=0x811c9dc5;for(const ch of String(seed)){x^=ch.charCodeAt(0);x=Math.imul(x,0x01000193)>>>0}x=x||1;return()=>{x^=x<<13;x>>>=0;x^=x>>17;x^=x<<5;x>>>=0;return x/4294967296}}
const pickR=(r,a)=>a[Math.floor(r()*a.length)];

/* ---------- Fragen-Pool ---------- */
const HAND=typeof QUESTIONS!=="undefined"?QUESTIONS:[];
const GENS=window.GEN?GEN.GENERATORS:[];
const BYID=Object.fromEntries(HAND.map(q=>[q.id,q]));
const SUBJECTS=[...new Set(HAND.map(q=>q.f).concat(GENS.map(g=>g.f)))];
const ICON={"Mathe":"∫","Physik":"λ","Technische Mechanik":"F","Elektrotechnik":"Ω","Thermodynamik":"ΔT","Werkstoffkunde":"σ","Informatik":"01","Strömungsmechanik":"ρ","Maschinenelemente":"⚙","Allgemeinwissen":"?"};
const handOf=f=>f?HAND.filter(q=>q.f===f):HAND;
const gensOf=f=>f?GENS.filter(g=>g.f===f):GENS;
const countOf=f=>handOf(f).length+gensOf(f).reduce((s,g)=>s+g.n,0);
const TOTAL=countOf(null);
function byId(id){ return BYID[id]||(window.GEN?GEN.fromId(id):null) }

// Eine Frage ziehen: halb handgeschrieben, halb berechnet (sofern beides vorhanden); kürzlich gesehene meiden
function draw(f,r,avoid){
  const hand=handOf(f), gens=gensOf(f);
  for(let tries=0;tries<40;tries++){
    let q;
    if(gens.length&&(!hand.length||r()<.5)){ const g=pickR(r,gens); q=GEN.makeQuestion(g.id,Math.floor(r()*g.n)) }
    else q=pickR(r,hand);
    if(q&&!avoid.has(q.id)) return q;
  }
  return null;
}
function buildRound(f,seed,useSeen=true){
  const r=rng(seed), avoid=new Set(useSeen?S.seen:[]), out=[];
  while(out.length<ROUND){
    const q=draw(f,r,avoid); if(!q) break;
    avoid.add(q.id); out.push(q);
  }
  return out;
}

/* ---------- Zustand ---------- */
let view="home";   // home | quiz | result | stats
let run=null;      // {mode, f, title, qs, i, answers:[], picked, timeLeft}
let timerId=null;

function startRound(mode,f){
  let qs, title;
  if(mode==="daily"){ qs=buildRound(null,"daily:"+todayISO(),false); title="Tagesquiz" }
  else if(mode==="wrong"){
    const ids=[...S.wrong].sort(()=>Math.random()-.5).slice(0,ROUND);
    qs=ids.map(byId).filter(Boolean); title="Fehler-Training";
  }
  else { qs=buildRound(f,Date.now()+":"+Math.random()); title=f||"Gemischt" }
  if(!qs.length){ toast("Keine Fragen gefunden."); return }
  run={mode,f,title,qs,i:0,answers:[],picked:null,timeLeft:TIME};
  view="quiz"; render(); startTimer();
}

/* ---------- Timer ---------- */
function stopTimer(){ clearInterval(timerId); timerId=null }
function startTimer(){
  stopTimer();
  if(!S.timer||!run) return;
  run.timeLeft=TIME;
  timerId=setInterval(()=>{
    if(!run||run.picked!=null){ stopTimer(); return }
    run.timeLeft-=.1;
    const bar=$("#tbar"); if(bar) bar.style.width=Math.max(0,run.timeLeft/TIME*100)+"%";
    const tl=$("#tleft"); if(tl) tl.textContent=Math.max(0,Math.ceil(run.timeLeft))+" s";
    if(run.timeLeft<=0){ stopTimer(); answer(-1) }
  },100);
}

/* ---------- Antworten ---------- */
function record(q,ok){
  const st=S.stats[q.f]||(S.stats[q.f]={n:0,ok:0}); st.n++; if(ok) st.ok++;
  const w=new Set(S.wrong);
  if(ok) w.delete(q.id); else w.add(q.id);
  S.wrong=[...w].slice(-500);
  S.seen=S.seen.filter(x=>x!==q.id).concat(q.id).slice(-600);
}
function answer(k){
  if(!run||run.picked!=null) return;
  stopTimer();
  const q=run.qs[run.i], ok=k===q.c;
  run.picked=k; run.answers.push(k);
  record(q,ok); save();
  if(navigator.vibrate&&!ok) navigator.vibrate(60);
  render();
}
function next(){
  if(!run) return;
  run.i++; run.picked=null;
  if(run.i>=run.qs.length){ finish(); return }
  render(); startTimer(); window.scrollTo(0,0);
}
function finish(){
  const score=run.qs.filter((q,k)=>run.answers[k]===q.c).length;
  run.score=score;
  if(run.mode==="daily") S.daily[todayISO()]={score,n:run.qs.length};
  if(run.mode==="round"&&run.qs.length===ROUND) S.best=Math.max(S.best||0,score);
  save(); view="result"; render(); window.scrollTo(0,0);
}
function streak(){ let n=0,d=new Date(); if(!S.daily[iso(d)]) d=addDays(d,-1); while(S.daily[iso(d)]){n++;d=addDays(d,-1)} return n }

/* ---------- Ansichten ---------- */
const R={};
R.home=()=>{
  const ts=todayISO(), dd=S.daily[ts], all=Object.values(S.stats).reduce((a,s)=>({n:a.n+s.n,ok:a.ok+s.ok}),{n:0,ok:0});
  return `<header class="top"><div class="logo"><span class="cur">▍</span>TECHNIK<b>QUIZ</b></div><button class="ghost-btn" data-go="stats" aria-label="Statistik">Statistik</button></header>
  <section class="hero">
    <div class="eyebrow">// Fragen-Datenbank</div>
    <div class="big num">${nf(TOTAL)}</div>
    <div class="muted">Fragen in ${SUBJECTS.length} Fächern · ${nf(HAND.length)} geprüfte Wissensfragen + ${nf(TOTAL-HAND.length)} berechnete Aufgaben</div>
  </section>
  <button class="card daily ${dd?"done":""}" data-daily>
    <div><div class="eyebrow">// Tagesquiz · ${ts.split("-").reverse().join(".")}</div><div class="h">${dd?`Geschafft: <span class="num">${dd.score}/${dd.n}</span>`:"10 Fragen für heute"}</div><div class="muted">Serie: <span class="num">${streak()}</span> ${streak()===1?"Tag":"Tage"}${dd?" · Morgen gibt es neue Fragen":""}</div></div>
    <span class="arrow">${dd?"✓":"→"}</span>
  </button>
  <div class="row2">
    <button class="card mini" data-start="round" data-f=""><span class="ic">∑</span><div><div class="h">Gemischt</div><div class="muted">Alle Fächer</div></div></button>
    <button class="card mini ${S.wrong.length?"":"off"}" data-wrong><span class="ic warn">✕</span><div><div class="h">Fehler-Training</div><div class="muted num">${S.wrong.length} offen</div></div></button>
  </div>
  <label class="toggle"><input type="checkbox" id="timer" ${S.timer?"checked":""}><span class="sw"></span><span>Zeitmodus: ${TIME} s pro Frage</span></label>
  <div class="eyebrow sec">// Fächer</div>
  <div class="subjects">${SUBJECTS.map(f=>{const st=S.stats[f];return `<button class="subj" data-start="round" data-f="${esc(f)}">
    <span class="ic">${esc(ICON[f]||"•")}</span><span class="t">${esc(f)}</span><span class="c num">${nf(countOf(f))}</span>
    <span class="meter"><i style="width:${st?pct(st.ok,st.n):0}%"></i></span><span class="q num">${st?pct(st.ok,st.n)+" %":"–"}</span></button>`}).join("")}</div>
  ${all.n?`<p class="muted foot num">Bisher ${nf(all.n)} Antworten · ${pct(all.ok,all.n)} % richtig · Bestwert ${S.best||0}/${ROUND}</p>`:""}`;
};
R.quiz=()=>{
  const q=run.qs[run.i], p=run.picked, done=p!=null;
  const dots=run.qs.map((x,k)=>`<i class="${k<run.answers.length?(run.answers[k]===x.c?"r":"w"):k===run.i?"cur":""}"></i>`).join("");
  return `<header class="top"><button class="ghost-btn" id="quit" aria-label="Runde beenden">✕</button><div class="eyebrow">${esc(run.title)}</div><div class="num muted">${run.i+1}/${run.qs.length}</div></header>
  <div class="dots">${dots}</div>
  ${S.timer?`<div class="tbar"><i id="tbar" style="width:${done?0:Math.max(0,run.timeLeft/TIME*100)}%"></i></div><div class="tleft num muted" id="tleft">${done?"":Math.ceil(run.timeLeft)+" s"}</div>`:""}
  <div class="qmeta"><span class="chip">${esc(q.f)}${q.k?" · "+esc(q.k):""}</span><span class="diff" title="Schwierigkeit">${[1,2,3].map(n=>`<i class="${n<=q.d?"on":""}"></i>`).join("")}</span>${/^g:/.test(q.id)?'<span class="chip calc">berechnet</span>':""}</div>
  <h1 class="qq">${esc(q.q)}</h1>
  <div class="opts">${q.a.map((a,k)=>`<button class="opt ${done?(k===q.c?"right":k===p?"wrong":"dim"):""}" data-a="${k}" ${done?"disabled":""}><span class="key num">${"ABCD"[k]}</span><span>${esc(a)}</span></button>`).join("")}</div>
  ${done?`<div class="expl ${p===q.c?"ok":"bad"}"><b>${p===q.c?"Richtig.":p===-1?"Zeit abgelaufen.":"Leider falsch."}</b> ${esc(q.e||"")}</div>
  <button class="btn primary wide" id="next">${run.i+1>=run.qs.length?"Ergebnis ansehen":"Nächste Frage →"}</button>`:""}`;
};
R.result=()=>{
  const n=run.qs.length, s=run.score, wrongQs=run.qs.filter((q,k)=>run.answers[k]!==q.c);
  const msg=s===n?"Perfekt.":s>=n*.8?"Sehr stark.":s>=n*.6?"Gut gemacht.":s>=n*.4?"Solide Basis.":"Dranbleiben – Übung macht's.";
  return `<header class="top"><div class="logo"><span class="cur">▍</span>ERGEBNIS</div><div class="eyebrow">${esc(run.title)}</div></header>
  <section class="hero center"><div class="big num">${s}<span class="muted">/${n}</span></div><div class="h">${msg}</div>
    <div class="ring"><i style="width:${pct(s,n)}%"></i></div></section>
  <div class="row2">${run.mode==="daily"?`<button class="btn wide" data-go="home">Zur Übersicht</button>`:`<button class="btn primary wide" id="again">Neue Runde</button><button class="btn wide" data-go="home">Übersicht</button>`}</div>
  ${wrongQs.length?`<div class="eyebrow sec">// Falsch beantwortet (${wrongQs.length}) – landen im Fehler-Training</div>`:`<div class="eyebrow sec">// Alle richtig</div>`}
  <ul class="review">${run.qs.map((q,k)=>{const ok=run.answers[k]===q.c;return `<li class="${ok?"ok":"bad"}"><span class="mark">${ok?"✓":"✕"}</span><div><div>${esc(q.q)}</div><div class="muted sm">Richtig: <b>${esc(q.a[q.c])}</b>${!ok&&run.answers[k]>=0?` · deine Antwort: ${esc(q.a[run.answers[k]])}`:""}</div>${!ok&&q.e?`<div class="muted sm">${esc(q.e)}</div>`:""}</div></li>`}).join("")}</ul>`;
};
R.stats=()=>{
  const days=[];for(let i=13;i>=0;i--){const d=addDays(new Date(),-i);days.push({s:iso(d),d,v:S.daily[iso(d)]})}
  const all=Object.values(S.stats).reduce((a,s)=>({n:a.n+s.n,ok:a.ok+s.ok}),{n:0,ok:0});
  return `<header class="top"><button class="ghost-btn" data-go="home" aria-label="Zurück">←</button><div class="logo">STATISTIK</div><span></span></header>
  <div class="kpis"><div class="kpi"><div class="big2 num">${nf(all.n)}</div><div class="muted sm">Antworten</div></div><div class="kpi"><div class="big2 num">${pct(all.ok,all.n)}%</div><div class="muted sm">richtig</div></div><div class="kpi"><div class="big2 num">${streak()}</div><div class="muted sm">Tage Serie</div></div></div>
  <div class="eyebrow sec">// Tagesquiz, letzte 14 Tage</div>
  <div class="bars">${days.map(x=>`<div class="bar"><div class="b ${x.v?"hit":""}" style="height:${x.v?Math.max(8,x.v.score/x.v.n*90):3}px" title="${x.s}${x.v?": "+x.v.score+"/"+x.v.n:""}"></div><span class="num">${x.d.getDate()}</span></div>`).join("")}</div>
  <div class="eyebrow sec">// Trefferquote pro Fach</div>
  <ul class="slist">${SUBJECTS.map(f=>{const st=S.stats[f]||{n:0,ok:0};return `<li><span class="t">${esc(f)}</span><span class="meter"><i style="width:${pct(st.ok,st.n)}%"></i></span><span class="num q">${st.n?pct(st.ok,st.n)+" %":"–"}</span><span class="num muted sm n">${st.n}</span></li>`}).join("")}</ul>
  <button class="btn ghost wide" id="reset">Statistik zurücksetzen</button>`;
};

function render(){
  document.body.dataset.view=view;
  $("#main").innerHTML=R[view]();
  bind();
}
function bind(){
  const m=$("#main");
  m.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{stopTimer();view=b.dataset.go;run=view==="home"||view==="stats"?null:run;render();window.scrollTo(0,0)});
  m.querySelectorAll("[data-start]").forEach(b=>b.onclick=()=>startRound(b.dataset.start,b.dataset.f||null));
  m.querySelector("[data-daily]")&&(m.querySelector("[data-daily]").onclick=()=>{ if(S.daily[todayISO()]){toast("Das Tagesquiz ist für heute erledigt.");return} startRound("daily") });
  m.querySelector("[data-wrong]")&&(m.querySelector("[data-wrong]").onclick=()=>{ if(!S.wrong.length){toast("Noch keine falschen Antworten.");return} startRound("wrong") });
  $("#timer")&&($("#timer").onchange=e=>{S.timer=e.target.checked;save();render()});
  m.querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>answer(+b.dataset.a));
  $("#next")&&($("#next").onclick=next);
  $("#again")&&($("#again").onclick=()=>startRound(run.mode,run.f));
  $("#quit")&&($("#quit").onclick=e=>{const b=e.currentTarget;if(b.dataset.sure||!run.answers.length){stopTimer();run=null;view="home";render()}else{b.dataset.sure=1;b.textContent="Beenden?";b.classList.add("warn")}});
  $("#reset")&&($("#reset").onclick=e=>{const b=e.currentTarget;if(b.dataset.sure){S=Object.assign(defaults(),{timer:S.timer});save();render();toast("Zurückgesetzt")}else{b.dataset.sure=1;b.textContent="Wirklich alles zurücksetzen?"}});
}
// Tastatur: 1–4 / A–D antworten, Enter weiter
document.addEventListener("keydown",e=>{
  if(view!=="quiz"||!run) return;
  const k="1234".indexOf(e.key)>=0?"1234".indexOf(e.key):"abcd".indexOf(e.key.toLowerCase());
  if(run.picked==null&&k>=0&&k<run.qs[run.i].a.length) answer(k);
  else if(run.picked!=null&&e.key==="Enter") next();
});
// Zurück-Taste (Android): aus einer Runde zur Übersicht statt die App zu schließen
history.replaceState({v:"home"},"");
window.addEventListener("popstate",()=>{ if(view!=="home"){ stopTimer(); run=null; view="home"; render(); history.pushState({v:"x"},"") } });
const _render=render;
render=function(){ if(view!=="home"&&history.state?.v!=="x") history.pushState({v:"x"},""); _render() };

render();
if("serviceWorker" in navigator&&location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
