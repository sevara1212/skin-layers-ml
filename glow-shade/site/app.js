{
/* ---------- SETTINGS ---------- */
const TELEGRAM="";              // your Telegram username without @. Empty = the pre-order screen copies the message instead
const PRICE={match:99000,glow:249000,plus:299000};
const WRONG_SHADE_COST=216000;
const OPEN_REPORTS=false;       // true shows full reports without payment. Keep false until payments work
const CAP=[130000,300000,Infinity]; // most she spends on ONE product: student, middle, premium

/* a made-up customer, for the sample report only */
const SAMPLE={metal:"gold",vein:"green",sun:"mix",white:"cream",lips:"nude",flush:"peach",hair:"brown",eye:"brown",fshade:4,fail:"fits",skin:"comb",finish:"satin",cover:"medium",budget:"middle",store:"both",style:"classic"};
const BG={bright_spring:["#ffd6c2","#3a0f22"],soft_autumn:["#e3cda9","#3a0f22"],deep_autumn:["#4a2015","#ffeede"],soft_summer:["#d9d2e6","#3a0f22"],deep_winter:["#131c3a","#f2f4ff"]};
const MAKEUP=["blush","bronzer","lip","eyeshadow"],WORD={foundation:"found",concealer:"conc",blush:"blush",bronzer:"bronz",lip:"lip",eyeshadow:"eye"};
const BUD=["student","middle","premium"],P=window.PRODUCTS;

const fresh=()=>({v:"home",q:0,a:{},ph:{},own:[],brands:[],tier:null,adj:null,out:null,sample:false});
let S=fresh(),lang="uz",photos={},timer=0,sea="soft_autumn",wall="all",hero=36,tg=null;
const li=()=>LANGS.indexOf(lang);
const uzfix=s=>lang=="uz"?s.replace(/([oOgG])'/g,"$1‘").replace(/'/g,"’"):s;
const pickL=a=>uzfix(a[li()]);
const t=(k,o={})=>{let s=T[k][li()];for(const x in o)s=s.replace("{"+x+"}",o[x]);return uzfix(s)};
const cn=k=>uzfix(C[k][li()+1]);
const som=n=>uzfix(String(n).replace(/\B(?=(\d{3})+$)/g,lang=="en"?",":"\u00a0")+"\u00a0"+["so'm","сум","so'm"][li()]);
const ans=()=>S.sample?SAMPLE:S.a,own=()=>S.sample?[0,3,5]:S.own,tier=()=>S.sample?"plus":S.tier;
const R=()=>analyze(ans(),S.adj);
const app=document.getElementById("app"),dlg=document.getElementById("dlg");
const storeName=s=>s=="bloom"?"Bloom":"M\u00a0Cosmetic";
const onSkin=d=>d>=6.5?"#fff":"#3a0f22";

/* ---------- saved on this device: answers and result, never photos ---------- */
const save=()=>{try{if(!S.sample)localStorage.rangim=JSON.stringify({S:{...S,ph:{}},lang})}catch{}};
const load=()=>{try{return JSON.parse(localStorage.rangim||"null")}catch{return null}};

/* ---------- matching: only rows from the shade table ---------- */
const CLASH={warm:{warm:0,neutral:.8,olive:.8,cool:2.5},cool:{cool:0,neutral:.8,olive:2,warm:2.5},neutral:{neutral:0,warm:.8,cool:.8,olive:.8},olive:{olive:0,warm:.6,neutral:.8,cool:2.5}};
function picks(cat,b=BUD.indexOf(ans().budget)){
  const r=R(),a=ans(),br=S.sample?[]:S.brands,cap=CAP[b];
  const want=cat=="concealer"?r.d-.4:r.d; // concealer a touch lighter
  const score=p=>Math.abs(p.d-want)*2+CLASH[r.u][p.u]+(p.finish&&a.finish&&p.finish!=a.finish?.3:0)+(p.cover&&a.cover&&p.cover!=a.cover?.2:0)+(b&&p.price<=CAP[b-1]?1:0);
  const rows=P.filter(p=>p.cat==cat),st=p=>a.store=="both"||p.store==a.store,bd=p=>p.price<=cap,bn=p=>!br.length||br.includes(p.brand);
  const isFar=p=>Math.abs(p.d-want)>1.6||CLASH[r.u][p.u]>2,got=[];
  // a close shade from another brand or store beats a wrong shade from the chosen one
  const tiers=[[p=>st(p)&&bd(p)&&bn(p)],[p=>st(p)&&bd(p),"rel_brand"],[bd,"rel_store"],[()=>true,"rel_budget"]];
  for(const far of[false,true])for(const[f,why]of tiers)rows.filter(p=>f(p)&&isFar(p)==far&&!got.some(g=>g.p==p)).sort((x,y)=>score(x)-score(y)).forEach(p=>got.length<2&&got.push({p,why,far}));
  return got;
}
function makeup(cat,b=BUD.indexOf(ans().budget)){ // null when the table has nothing suitable
  const r=R(),a=ans(),temp=/summer|winter/.test(r.season)?"cool":"warm";
  return P.filter(p=>p.cat==cat&&(p.u==temp||p.u=="neutral")&&p.price<=CAP[b]&&(a.store=="both"||p.store==a.store)).sort((x,y)=>(y.u==temp)-(x.u==temp)||x.price-y.price)[0]||null;
}

/* ---------- pieces ---------- */
const sw=(hex,v=1,cls="")=>`<span class="sw v${v} ${cls}" style="--c:${hex}" aria-hidden="true"></span>`;
const btn=(k,act,dis)=>`<button class="go" data-act="${act}" ${dis?"disabled":""}>${t(k)}</button>`;
const link=(k,act)=>`<button class="link" data-act="${act}">${t(k)}</button>`;
const pal=ks=>`<div class="six">${ks.map((k,i)=>`<figure>${sw(C[k][0],i%3+1)}<figcaption>${cn(k)}</figcaption></figure>`).join("")}</div>`;
const langs=()=>LANGS.map(l=>`<button class="lang" data-lang="${l}" aria-pressed="${l==lang}">${l.toUpperCase()}</button>`).join("");
const skinVars=r=>`--skin:${skin(r.d,r.u)};--on:${onSkin(r.d)}`;
const shopLink=p=>`<a href="${p.url}" target="_blank" rel="noopener">${t("shop")}</a>`;
const title=p=>`${p.brand} ${p.line}, ${p.code}`;
const items=(cat,open)=>`<h3>${t(WORD[cat])}</h3>`+picks(cat).map(({p,why,far},i)=>`<div class="item">${sw(p.hex,i+1)}<div><small>${t(i?"test":"best")}</small>${open?`<b>${title(p)}</b>`:`<b class="blur" aria-hidden="true">xxxxxxxx xxxx 000</b>`}<span class="pr">${som(p.price)}</span>, ${storeName(p.store)}${why?`<small style="display:block">${t(why)}</small>`:""}${far?`<span class="warn">${t("far")}</span>`:""}${open?`<br>${shopLink(p)}`:""}</div></div>`).join("");
const planBody=k=>`${k=="plus"?`<span class="tag">${t("bestv")}</span>`:""}<span class="nm">${TIER[k][0]}</span><span class="pr">${som(PRICE[k])}</span><ul>${TIER[k][li()+1].map(x=>`<li>${uzfix(x)}</li>`).join("")}</ul>`;

/* ---------- landing ---------- */
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),rgb=a=>"#"+a.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,"0")).join("");
const toneAt=x=>{const f=clamp(x,0,99.9)/100*9,i=Math.floor(f),a=hx(DEPTH[i]),b=hx(DEPTH[i+1]);return a.map((v,j)=>v+(b[j]-v)*(f-i))};
function paintHero(){
  const h=document.querySelector(".hero");if(!h)return;const c=toneAt(hero),s=h.querySelectorAll(".stripes .sw");
  h.style.setProperty("--skin",rgb(c));h.style.setProperty("--on",onSkin(1+hero/100*9));
  s[0].style.setProperty("--c",rgb([c[0]+20,c[1]-6,c[2]+24]));
  s[1].style.setProperty("--c",hero>74?rgb(toneAt(hero-34)):rgb(toneAt(hero+30)));s[1].nextElementSibling.textContent=t(hero>74?"light":"s2");
  s[2].style.setProperty("--c",rgb(c));
  document.querySelector("meta[name=theme-color]").content=rgb(c);
}
const wallRows=()=>P.filter(p=>wall=="all"||p.store==wall).map((p,i)=>`<a href="${p.url}" target="_blank" rel="noopener">${sw(p.hex,i%3+1)}<b>${p.brand}</b>${p.line}, ${p.code}<br>${som(p.price)}, ${storeName(p.store)}</a>`).join("");
function home(){
  const s=SEASON[sea],saved=load();
  return `<div class="hero skinbg"><header><button class="brand" data-act="home">Rangim</button><nav><a href="#shades">${t("nav1")}</a><a href="#colors">${t("nav2")}</a><a href="#prices">${t("nav3")}</a></nav>${langs()}</header>
  <div class="in"><div class="say"><h1>${t("hero_h")}</h1><p>${t("hero_p")}</p><div class="tone"><label for="tone">${t("slide")}</label><input id="tone" type="range" min="0" max="100" value="${hero}"></div>${btn("hero_go","begin")}${saved?.S?.a?.style?`<br><button class="link" style="color:inherit" data-act="resume">${t("cont_res")}</button>`:""}</div>
  <div class="stripes"><div>${sw("#eaa9a3",4)}<span>${t("s1")}</span></div><div>${sw("#a9704a",5)}<span>${t("s2")}</span></div><div>${sw("#deb18f",6,"same")}<span>${t("s3")}</span></div></div></div></div>
  <section id="shades"><div class="head"><div><h2>${t("wall_h")}</h2><p>${t("wall_p",{n:P.length})}</p></div><div class="pills">${[["all",t("all")],["bloom","Bloom"],["m_cosmetic","M\u00a0Cosmetic"]].map(([k,n])=>`<button class="pill" data-wall="${k}" aria-pressed="${wall==k}">${n}</button>`).join("")}</div></div><div class="wall" tabindex="0">${wallRows()}</div><p class="note">${t("src")}</p></section>
  <section class="sea" id="colors" style="--bg:${BG[sea][0]};--on:${BG[sea][1]}"><div class="head"><div><h2>${t("sea_h")}</h2><p>${t("sea_p")}</p></div></div><div class="pills">${Object.keys(SEASON).map(k=>`<button class="pill" data-sea="${k}" aria-pressed="${k==sea}">${pickL(SEASON[k][0])}</button>`).join("")}</div>${pal(s[1])}<p style="margin-top:36px;font-size:19px;max-width:50ch">${pickL(s[4])}</p></section>
  <section style="background:var(--petal)"><h2>${t("how_h")}</h2><ol class="steps">${[1,2,3].map(i=>`<li><span class="serif">${i}</span><h3>${t("h"+i)}</h3><p>${t("h"+i+"p")}</p></li>`).join("")}</ol></section>
  <section id="prices"><h2>${t("pl_h")}</h2><p>${t("anchor",{x:som(WRONG_SHADE_COST)})} ${t("once")}</p><div class="plans">${Object.keys(TIER).map(k=>`<div class="plan ${k=="plus"?"best":""}">${planBody(k)}</div>`).join("")}</div><div style="display:flex;gap:12px 28px;flex-wrap:wrap;align-items:center;margin-top:28px">${btn("hero_go","begin")}${link("sample_go","sample")}</div><p class="note">${t("legal")}</p></section>
  <section class="faq" style="padding-top:0"><h2>${t("faq_h")}</h2><div>${FAQ.map(f=>`<details><summary>${pickL(f[0])}</summary><p>${pickL(f[1])}</p></details>`).join("")}</div></section>
  <footer class="site"><h2>${t("fin_h")}</h2>${btn("hero_go","begin")}<p class="big">${t("foot")}</p>${saved?`<button class="link" style="color:#fff" data-act="ask">${t("del")}</button>`:""}</footer>`;
}

/* ---------- the quiz flow ---------- */
const swatchOf=(id,v)=>(id=="extra"?EXTRA:Q.find(q=>q[0]==id))?.[2].find(o=>o[0]==v)?.[4];
let laid=0;
function mirror(){ // her skin, with the colors she has chosen laid on it
  const a=S.a,known=a.fshade!=null||a.sun,r=known?R():{d:4,u:"neutral"};let cols;
  if(/reveal|bag|paywall|preorder/.test(S.v))cols=SEASON[r.season][1].map(k=>C[k][0]);
  else cols=Object.keys(a).map(k=>swatchOf(k,a[k])).filter(Boolean).slice(-6);
  if(!cols.length)cols=["#eaa9a3","#a9704a",DEPTH[3]];
  const n=cols.length,isNew=n>laid;laid=n;
  return `<aside class="mir skinbg" style="${skinVars(r)}"><header><button class="brand" data-act="home">Rangim</button></header><div class="laid">${cols.map((c,i)=>sw(c,i%3+1,isNew&&i==n-1?"new":"")).join("")}</div></aside>`;
}
const priced=b=>P.filter(p=>p.price<=CAP[b]&&(!S.a.store||S.a.store=="both"||p.store==S.a.store)).length;
const brandList=()=>{const b=BUD.indexOf(S.a.budget);return[...new Set(P.filter(p=>p.price<=CAP[b]&&(S.a.store=="both"||p.store==S.a.store)).map(p=>p.brand))].sort()};
const V={
consent:()=>[`<h1>${t("con_h")}</h1>${["con1","con2","con3","con4"].map(k=>`<p>${t(k)}</p>`).join("")}<p class="info">${t("proto_photo")}</p>`,btn("agree","photo")],
photo:()=>{const st=S.ph;return[`<h1>${t("ph_h")}</h1><p>${t("ph_p")}</p>${[1,2,3].map(i=>`<label class="slot"><span class="pic" ${photos[i]?`style="background-image:url(${photos[i]})"`:""}>${photos[i]?"":"+"}</span><span><b>${t("ph"+i)}</b><small>${t("ph"+i+"p")}</small>${st[i]?`<em class="${st[i]=="ok"?"":"bad"}">${t("q_"+st[i])}</em>`:""}</span><input type="file" accept="image/*" data-ph="${i}"></label>`).join("")}`,st[1]=="ok"?btn("next","quiz"):btn("skipph","quiz")]},
quiz:()=>{const q=S.q<15?Q[S.q]:EXTRA,a=S.a;let body,h=pickL(q[1]);
  if(q[0]=="found")body=`<p>${t("fshade")}</p><div class="tones">${[2,3,5,7,9].map(d=>`<button data-tone="${d}" aria-label="${t("depth")} ${d}" aria-pressed="${a.fshade==d}" style="background:${DEPTH[d-1]}"></button>`).join("")}</div><p style="margin-top:26px">${t("ffail")}</p><div class="pills" style="margin-top:14px">${["fits","yellow","pink","light","dark"].map(f=>`<button class="pill" data-fail="${f}" aria-pressed="${a.fail==f}">${t(f)}</button>`).join("")}</div><p>${link("nofound","nofound")}</p>`;
  else if(q[0]=="budget"){h=t("b_h");body=`<div class="opts">${q[2].map((o,i)=>`<button class="opt money" data-ans="${o[0]}" aria-pressed="${a.budget==o[0]}"><span><b>${CAP[i]<1e9?t("b"+(i+1),{x:som(CAP[i])}):t("b3")}</b><span>${uzfix(o[li()+1])}. ${t("b_n",{n:priced(i)})}</span></span><i class="radio"></i></button>`).join("")}</div>`}
  else body=`<div class="opts">${q[2].map((o,i)=>`<button class="opt" data-ans="${o[0]}" aria-pressed="${a[q[0]]==o[0]}">${o[4]?sw(o[4],i%3+1):""}${uzfix(o[li()+1])}</button>`).join("")}</div>`;
  const n=Math.min(S.q+1,15);
  return[`<div class="bar" role="progressbar" aria-label="${n}/15" aria-valuemin="0" aria-valuemax="15" aria-valuenow="${n}"><i style="width:${n/15*100}%"></i></div><h1>${h}</h1>${body}<p>${link("back","qback")}</p>`,""]},
brands:()=>[`<h1>${t("br_h")}</h1><p>${t("br_p")}</p><div class="pills" style="margin-top:28px"><button class="pill" data-brand="" aria-pressed="${!S.brands.length}">${t("br_all")}</button>${brandList().map(b=>`<button class="pill" data-brand="${b}" aria-pressed="${S.brands.includes(b)}">${b}</button>`).join("")}</div><p>${link("back","brback")}</p>`,btn("next","owned")],
owned:()=>[`<h1>${t("own_h")}</h1><p>${t("own_p")}</p><div class="opts">${OWN.map((o,i)=>`<button class="opt" data-own="${i}" aria-pressed="${S.own.includes(i)}">${sw(["#f0a080","#dd8aa0","#b0713f","#8d6a57","#b0644f","#a3182e"][i],i%3+1)}${pickL(o[2])}</button>`).join("")}</div>`,btn(S.own.length?"next":"own_skip","analyzing")],
analyzing:()=>[`<h1>${t("an_h")}</h1><ul class="wait" aria-live="polite">${[1,2,3,4].map(i=>`<li id="st${i}"><span>${t("an"+i)}</span><span></span></li>`).join("")}</ul>`,""],
reveal:()=>{const r=R(),s=SEASON[r.season];return[`<h1>${pickL(UT[r.u])}, ${pickL(s[0])}</h1><dl class="fact"><dt>${t("undertone")}</dt><dd>${pickL(UT[r.u])}</dd><dt>${t("season")}</dt><dd>${pickL(s[0])}</dd><dt>${t("depth")}</dt><dd>${r.d} / 10</dd><dt>${t("conf")}</dt><dd>${Math.round(r.conf*100)}%</dd></dl><p class="note">${t("conf_n")}</p><h3 style="margin-top:32px">${t("wear")}</h3>${pal(s[1])}<p>${link("share","share")}</p>`,btn("seebag","bag")]},
bag:()=>[`<h1>${t("bag_h")}</h1><p>${t("bag_p")}</p><div style="margin-top:28px">${items("foundation")}</div><div style="margin-top:28px">${items("concealer")}</div><p class="note">${t("src")}</p>`,btn("unlock","paywall")],
paywall:()=>[`<h1>${t("pay_h")}</h1><p>${t("anchor",{x:som(WRONG_SHADE_COST)})} ${t("local")}</p><div class="pay">${Object.keys(TIER).map(k=>`<button class="plan ${k=="plus"?"best":""}" data-tier="${k}" aria-pressed="${S.tier==k}">${planBody(k)}</button>`).join("")}</div><p>${t("once")} ${link("sample_go","sample")}</p><p class="info">${t("honest")}</p>`,S.tier?`<button class="go" data-act="preorder">${t("cont",{p:TIER[S.tier][0],x:som(PRICE[S.tier])})}</button>`:btn("pick","",1)],
preorder:()=>{const o={p:TIER[S.tier][0],x:som(PRICE[S.tier])},m=t("pre_msg",o);return[`<h1>${t("pre_h",o)}</h1><p>${t("pre_p")}</p><p class="info" id="msg">${m}</p><p id="cp" role="status" style="color:var(--berry);font-weight:500"></p><p>${OPEN_REPORTS?link("open","report"):link("sample_go","sample")}<br>${link("other","paywall")}<br>${link("del","ask")}</p>`,TELEGRAM?`<a class="go" target="_blank" rel="noopener" href="https://t.me/${TELEGRAM}?text=${encodeURIComponent(m)}">${t("pre_go")}</a>`:btn("pre_copy","copy")]}
};
function report(){
  const r=R(),s=SEASON[r.season],k=tier(),g=k!="match",p=k=="plus";
  let h=`<div><h2>${t("shades")}</h2>${items("foundation",1)}<div style="margin-top:28px">${items("concealer",1)}</div></div><div><p class="info" style="margin-top:0">${t("jaw")}</p><h3>${t("re_q")}</h3>${S.adj?`<p>${t("re_d")}</p>`:`<p>${t("re_p")}</p><div class="chips">${["light","dark","yellow","pink"].map(x=>`<button class="pill" data-adj="${x}">${t(x)}</button>`).join("")}</div>`}<p class="note" style="margin-top:28px">${t("src")}</p>${g?`<h2 style="margin-top:44px">${t("hair")}</h2><p>${pickL(s[5])}</p>`:""}</div>`;
  if(g){
    h+=`<div class="full"><h2>${t("mk")}</h2><p>${pickL(s[4])}</p><div class="four skinbg" style="${skinVars(r)}">${s[3].map((c,i)=>{const m=makeup(MAKEUP[i]);return`<figure>${sw(C[c][0],i%3+1)}<figcaption><b>${t(WORD[MAKEUP[i]])}</b><br>${cn(c)}<br>${m?`${title(m)}, ${som(m.price)}<br>${shopLink(m)}`:t("noprod")}</figcaption></figure>`}).join("")}</div></div>
    <div><h2>${t("wear")}</h2>${pal(s[1])}</div><div><h2>${t("avoid")}</h2>${pal(s[2])}</div>
    <div class="full"><h2>${t("bags")}</h2><div class="bags">${BUD.map((b,i)=>{const all=[picks("foundation",i)[0],picks("concealer",i)[0]].filter(x=>x.p.price<=CAP[i]).map(x=>x.p).concat(MAKEUP.map(c=>makeup(c,i)).filter(Boolean)),mine=ans().budget==b;return`<div class="bag ${mine?"mine":""}"><span>${uzfix(Q[12][2][i][li()+1])}${mine?`, ${t("yours")}`:""}</span><span class="serif">${som(all.reduce((n,x)=>n+x.price,0))}</span><ul>${all.map(x=>`<li><a href="${x.url}" target="_blank" rel="noopener">${title(x)}</a><br>${som(x.price)}, ${storeName(x.store)}</li>`).join("")}</ul></div>`}).join("")}</div></div>
    <div><h2>${t("audit")}</h2>${own().length?own().map(i=>{const o=OWN[i],temp=/summer|winter/.test(r.season)?"cool":"warm",v=o[1]==temp?"keep":r.u=="neutral"||o[0]=="lip"?"diff":"rep";return`<div class="aud"><b>${pickL(o[2])}: ${t(v)}</b><br>${t(v+"_r")}</div>`}).join(""):`<p>${t("audit0")}</p>`}</div>`}
  if(p)h+=`<div><h2>${t("dress")}</h2><p>${pickL(DRESS[ans().style])}</p><h3>${t("outfit")}</h3><p>${t("outfit_p")}</p><div class="chips">${["white","black","ivory","camel","mustard","orange","terracotta","burgundy","fuchsia","rose","lavender","royal","navy","teal","emerald","olive","sage","silver"].map(k=>`<button data-out="${k}" aria-label="${cn(k)}" aria-pressed="${S.out==k}" style="background:${C[k][0]}"></button>`).join("")}</div>${S.out?`<p class="info" role="status"><b>${cn(S.out)}.</b> ${s[1].includes(S.out)?t("o_y"):s[2].includes(S.out)?t("o_n",{c:cn(s[1][0])}):t("o_m")}</p>`:""}<p>${t("upd")}</p></div>`;
  const next=S.sample?(S.a.style?btn("choose","paywall"):btn("sam_go","begin")):btn("share","share");
  return `<div class="rep"><div class="rephead skinbg" style="${skinVars(r)}"><header><button class="brand" data-act="home">Rangim</button>${langs()}</header><div class="in"><h1>${t(S.sample?"sam_h":"rep_h")}</h1>${S.sample?`<p>${t("sam_p")}</p>`:""}<p>${pickL(UT[r.u])}, ${pickL(s[0])}. ${t("depth")} ${r.d}/10. ${t("conf")} ${Math.round(r.conf*100)}%.</p></div></div><div class="grid">${h}</div><div class="act">${next}${S.sample?"":link("del","ask")}</div></div>`;
}

/* ---------- moving between screens ---------- */
function draw(top){
  document.documentElement.lang=lang;
  if(S.v=="home"){app.innerHTML=home();paintHero()}
  else if(S.v=="report")app.innerHTML=report();
  else{const[b,f]=V[S.v]();app.innerHTML=`<div class="flow">${mirror()}<div class="pane"><header><button class="brand" data-act="home" style="font-size:17px;font-family:inherit;text-decoration:underline;text-underline-offset:4px">${t("exit")}</button>${langs()}</header><main>${b}</main>${f?`<div class="act">${f}</div>`:""}</div></div>`}
  if(top)scrollTo({top:0,behavior:"instant"});
  if(tg)S.v=="home"?tg.BackButton.hide():tg.BackButton.show();
}
function push(){try{history.pushState({v:S.v,q:S.q,sample:S.sample},"")}catch{}}
function go(v,quiet){
  clearTimeout(timer);S.v=v;if(v!="report"&&v!="home")S.sample=false;if(!quiet)push();if(v!="home")save();draw(1);if(v=="analyzing")step(1);
}
addEventListener("popstate",e=>{const s=e.state;if(!s){if(location.hash)return;return go("home",1)}S.q=s.q;S.sample=s.sample;go(s.v=="analyzing"?"owned":s.v,1);if(s.sample&&s.v=="report"){S.sample=true;draw(1)}});
function step(i){const e=document.getElementById("st"+i),p=document.getElementById("st"+(i-1));if(p){p.className="";p.lastChild.textContent=t("done")}if(!e){timer=setTimeout(()=>go("reveal"),350);return}e.className="on";timer=setTimeout(()=>step(i+1),650)}
function nextQ(){ // 15 questions, plus one more only when confidence is under 0.6
  S.q++;S.brands=S.brands.filter(b=>S.a.budget&&S.a.store?brandList().includes(b):1);
  if(S.q<15||(S.q==15&&!S.a.extra&&analyze(S.a).conf<.6)){push();save();return draw(1)}
  go("brands");
}
function clearAll(){Object.values(photos).forEach(u=>URL.revokeObjectURL(u));photos={};S=fresh();laid=0}
async function check(i,file){
  let r="ok";
  try{
    const url=URL.createObjectURL(file),im=new Image();im.src=url;await im.decode();
    if(photos[i])URL.revokeObjectURL(photos[i]);photos[i]=url;
    const c=document.createElement("canvas");c.width=c.height=48;const x=c.getContext("2d");x.drawImage(im,0,0,48,48);
    const d=x.getImageData(0,0,48,48).data;let R0=0,G=0,B=0;for(let j=0;j<d.length;j+=4){R0+=d[j];G+=d[j+1];B+=d[j+2]}
    const n=d.length/4,l=(.3*R0+.59*G+.11*B)/n;
    if(Math.min(im.naturalWidth,im.naturalHeight)<400)r="small";else if(l<65)r="dark";else if(l>228)r="bright";else if(B/R0<.42)r="yellow";
  }catch{r="err"}
  S.ph[i]=r;if(S.v=="photo")draw();
}
const img=n=>new Promise((ok,no)=>{const m=new Image();m.onload=()=>ok(m);m.onerror=no;m.src=getComputedStyle(document.documentElement).getPropertyValue(n).trim().replace(/^url\(["']?|["']?\)$/g,"")});
async function share(){
  const r=R(),s=SEASON[r.season],c=document.createElement("canvas");c.width=1080;c.height=1350;const x=c.getContext("2d"),on=onSkin(r.d);
  try{await document.fonts.load('90px "Yeseva One"',"Aя")}catch{}
  x.fillStyle=skin(r.d,r.u);x.fillRect(0,0,1080,1350);x.fillStyle=on;x.textBaseline="top";
  const fit=(str,y,z,f)=>{do{x.font=z+"px "+f;z-=4}while(x.measureText(str).width>920);x.fillText(str,80,y)};
  fit(pickL(UT[r.u]),100,150,'"Yeseva One",serif');fit(pickL(s[0]),280,120,'"Yeseva One",serif');
  for(let i=0;i<6;i++){const X=70+(i%3)*318,Y=530+(i>2?300:0),k=s[1][i],o=document.createElement("canvas");o.width=560;o.height=200;const z=o.getContext("2d"),v=i%3+1;
    z.drawImage(await img("--m"+v),0,0);z.globalCompositeOperation="source-in";z.fillStyle=C[k][0];z.fillRect(0,0,560,200);z.globalCompositeOperation="source-atop";z.drawImage(await img("--s"+v),0,0);
    x.drawImage(o,X,Y,300,170);let f=34;do{x.font=f+"px Onest,sans-serif";f-=2}while(x.measureText(cn(k)).width>285);x.fillText(cn(k),X+10,Y+184)}
  fit("Rangim",1210,60,'"Yeseva One",serif');
  dlg.innerHTML=`<img alt="${pickL(UT[r.u])}, ${pickL(s[0])}" src="${c.toDataURL("image/png")}"><p class="note" style="margin:0 0 12px">${t("hold")}</p>${btn("close","close")}`;dlg.showModal();
}
const ACT={
  home(){S.sample=false;go("home")},
  begin(){const k=S.tier;clearAll();S.tier=k;go("consent")},
  resume(){const d=load();if(d){S={...fresh(),...d.S,ph:{}};go("reveal")}},
  sample(){S.sample=true;S.adj=null;S.out=null;go("report")},
  close(){dlg.close()},share,quiz(){S.q=0;go("quiz")},qback(){S.q?(S.q--,draw(1)):go("photo")},brback(){S.q=14;go("quiz")},
  nofound(){delete S.a.fshade;S.a.fail="none";nextQ()},
  async copy(){let k="copied";try{await navigator.clipboard.writeText(document.getElementById("msg").textContent)}catch{k="nocopy"}const e=document.getElementById("cp");if(e)e.textContent=t(k)},
  ask(){dlg.innerHTML=`<p style="margin:0 0 16px">${t("del_q")}</p>${btn("del_y","wipe")} ${link("del_n","close")}`;dlg.showModal()},
  wipe(){dlg.close();clearAll();try{localStorage.removeItem("rangim")}catch{}go("home")}
};
document.addEventListener("click",e=>{
  const b=e.target.closest("button,[href^='#']");if(!b)return;const d=b.dataset;
  if(b.hash){e.preventDefault();document.querySelector(b.hash)?.scrollIntoView();return}
  if(d.act)ACT[d.act]?ACT[d.act]():go(d.act);
  else if(d.lang){lang=d.lang;clearTimeout(timer);if(S.v!="home")save();draw();if(S.v=="analyzing")step(1)}
  else if(d.wall){wall=d.wall;document.querySelector(".wall").innerHTML=wallRows();document.querySelector(".wall").scrollLeft=0;document.querySelectorAll("[data-wall]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.wall==wall))}
  else if(d.sea){sea=d.sea;const y=scrollY;draw();scrollTo({top:y,behavior:"instant"})}
  else if(d.ans){S.a[(Q[S.q]||EXTRA)[0]]=d.ans;nextQ()}
  else if(d.tone||d.fail){if(S.a.fail=="none")delete S.a.fail;if(d.tone)S.a.fshade=+d.tone;else S.a.fail=d.fail;S.a.fshade&&S.a.fail?nextQ():draw()}
  else if("brand" in d){S.brands=!d.brand?[]:S.brands.includes(d.brand)?S.brands.filter(x=>x!=d.brand):[...S.brands,d.brand];save();draw()}
  else if(d.own){const i=+d.own;S.own=S.own.includes(i)?S.own.filter(x=>x!=i):[...S.own,i];draw()}
  else if(d.tier){S.tier=d.tier;save();draw()}
  else if(d.adj){S.adj=d.adj;save();draw(1)}
  else if(d.out){S.out=d.out;draw()}
});
document.addEventListener("input",e=>{if(e.target.id=="tone"){hero=+e.target.value;paintHero()}});
document.addEventListener("change",e=>{const i=e.target.dataset.ph;if(i&&e.target.files[0])check(i,e.target.files[0])});

/* ---------- inside Telegram the same site opens as a mini-app ---------- */
if(/tgWebApp/.test(location.hash)||window.TelegramWebviewProxy){
  const s=document.createElement("script");s.src="https://telegram.org/js/telegram-web-app.js";
  s.onload=()=>{tg=window.Telegram?.WebApp;if(!tg)return;tg.ready();tg.expand();document.documentElement.classList.add("tg");
    const l=tg.initDataUnsafe?.user?.language_code;if(!load()&&LANGS.includes(l))lang=l;
    tg.BackButton.onClick(()=>history.back());draw()};
  document.head.append(s);
}
window.claude?.hot?.snapshot?.(()=>({S:{...S,ph:{}},lang}));
const boot=d=>{const l=load();if(l?.lang)lang=l.lang;if(d?.S){S=d.S;lang=d.lang}try{history.replaceState({v:S.v,q:S.q,sample:S.sample},"")}catch{}draw();if(S.v=="analyzing")step(1)};
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data);
}
