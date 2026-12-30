{
/* ---------- SETTINGS ---------- */
const TELEGRAM="";              // your Telegram username without @. Used when the database is off
const PRICE={match:99000,glow:249000,plus:299000};
const WRONG_SHADE_COST=216000;
const OPEN_REPORTS=!!window.claude; // the private preview shows full reports so you can check them. On your own site they stay locked until payments work
const CAP=[130000,300000,Infinity]; // most she spends on ONE product: student, middle, premium

/* a made-up customer, for the sample report only */
const SAMPLE={metal:"gold",vein:"green",sun:"mix",white:"cream",lips:"nude",flush:"peach",hair:"brown",eye:"brown",fshade:4,fail:"fits",skin:"comb",finish:"satin",cover:"medium",budget:"middle",store:"both",style:"classic"};
const MAKEUP=["blush","bronzer","lip","eyeshadow"],WORD={foundation:"found",concealer:"conc",blush:"blush",bronzer:"bronz",lip:"lip",eyeshadow:"eye"};
const BUD=["student","middle","premium"],FINS=["matte","satin","dewy"],HAIRHEX={black:"#1d1614",dbrown:"#3f2a20",brown:"#76513a",light:"#b98f5f"};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
/* product rows are text from a table or the database, so they are escaped once, here */
const tidy=rows=>rows.filter(p=>/^https:\/\//.test(p.url)&&/^#[0-9a-f]{6}$/i.test(p.hex)).map(p=>({...Object.fromEntries(Object.entries(p).map(([k,v])=>[k,typeof v=="number"?v:esc(v)])),d:+p.d||0,price:+p.price||0}));
let P=tidy(window.PRODUCTS);

const fresh=()=>({v:"home",q:0,a:{},scan:null,shape:null,own:[],brands:[],tier:null,adj:null,out:null,sample:false,key:null});
let S=fresh(),lang="uz",face=null,view="shades",timer=0,sea="soft_autumn",wall="all",wfin="all",shown=12,hero=30,tg=null,online=false,ordered=false;
const li=()=>LANGS.indexOf(lang);
const uzfix=s=>lang=="uz"?s.replace(/([oOgG])'/g,"$1‘").replace(/'/g,"’"):s;
const pickL=a=>uzfix(a[li()]);
const t=(k,o={})=>{let s=T[k][li()];for(const x in o)s=s.replace("{"+x+"}",o[x]);return uzfix(s)};
const cn=k=>uzfix(C[k][li()+1]);
const som=n=>uzfix(String(n).replace(/\B(?=(\d{3})+$)/g,lang=="en"?",":"\u00a0")+"\u00a0"+["so'm","сум","so'm"][li()]);
const ans=()=>S.sample?SAMPLE:S.a,own=()=>S.sample?[0,3,5]:S.own,tier=()=>S.sample?"plus":S.tier,shape=()=>S.sample?"oval":S.shape;
const R=()=>analyze(ans(),S.adj,S.sample?null:S.scan);
const app=document.getElementById("app"),dlg=document.getElementById("dlg"),$=q=>document.querySelector(q);
const storeName=s=>s=="bloom"?"Bloom":"M\u00a0Cosmetic";

/* ---------- saved on this device: answers and result, never a picture ---------- */
const save=()=>{try{if(!S.sample)localStorage.rangim=JSON.stringify({S,lang})}catch{}};
const load=()=>{try{return JSON.parse(localStorage.rangim||"null")}catch{return null}};

/* ---------- database: used when the site runs on its own server, skipped otherwise ---------- */
const call=(way,path,body)=>fetch("api/"+path,{method:way,headers:{...(body?{"content-type":"application/json"}:{}),...(S.key?{authorization:"Bearer "+S.key}:{})},body:body&&JSON.stringify(body)}).then(async r=>{const j=await r.json();if(!r.ok)throw Object.assign(Error(j.error),{status:r.status});return j});
async function connect(){
  if(!/^http/.test(location.protocol)||window.claude)return;
  try{const rows=tidy(await call("GET","products"));if(!rows.length)return;P=rows;online=true;if(S.v=="home"||S.v=="report")draw()}catch{}
}
let saving=Promise.resolve();
function store(){ // one save at a time, so two quick changes can't create two profiles
  if(!online||S.sample)return saving;const me=S;
  return saving=saving.catch(()=>{}).then(async()=>{
    if(S!=me)return;const r=R(),a=S.a,b={lang,answers:a,brands:S.brands,finish:a.finish,budget:a.budget,store:a.store,scan_depth:S.scan?.depth,scan_lean:S.scan?.lean,face_shape:S.shape,depth:r.d,undertone:r.u,season:r.season,confidence:r.conf,problem:S.adj,
      picks:["foundation","concealer"].flatMap(c=>picks(c).map((g,i)=>({id:g.p.id,category:c,place:i+1})))};
    if(me.key)try{await call("PUT","profile",b);return}catch(e){if(e.status!=401)throw e;me.key=null}
    const k=await call("POST","profile",b);me.key=k.id+"."+k.token;save();
  });
}

/* ---------- matching: only rows from the shade table ---------- */
const CLASH={warm:{warm:0,neutral:.8,olive:.8,cool:2.5},cool:{cool:0,neutral:.8,olive:2,warm:2.5},neutral:{neutral:0,warm:.8,cool:.8,olive:.8},olive:{olive:0,warm:.6,neutral:.8,cool:2.5}};
function picks(cat,b=BUD.indexOf(ans().budget)){
  const r=R(),a=ans(),br=S.sample?[]:S.brands,cap=CAP[b],wantFin=cat=="foundation"&&FINS.includes(a.finish)?a.finish:null;
  const want=cat=="concealer"?r.d-.4:r.d; // concealer a touch lighter
  const score=p=>Math.abs(p.d-want)*2+CLASH[r.u][p.u]+(p.finish&&a.finish!="any"&&p.finish!=a.finish?.3:0)+(p.cover&&a.cover&&p.cover!=a.cover?.2:0)+(b&&p.price<=CAP[b-1]?1:0)+(p.skin&&p.skin!="all"&&p.skin!=a.skin?.4:0)-(p.stock=="yes"?.1:0);
  const rows=P.filter(p=>p.cat==cat),st=p=>a.store=="both"||p.store==a.store,bd=p=>p.price<=cap,bn=p=>!br.length||br.includes(p.brand),fn=p=>!wantFin||p.finish==wantFin;
  const isFar=p=>Math.abs(p.d-want)>1.6||CLASH[r.u][p.u]>2,got=[];
  // a close shade from another brand or store beats a wrong shade from the chosen one. The finish she chose is kept longer than the brand
  const tiers=[[p=>fn(p)&&st(p)&&bd(p)&&bn(p)],[p=>fn(p)&&st(p)&&bd(p),"rel_brand"],[p=>fn(p)&&bd(p),"rel_store"],[p=>st(p)&&bd(p),"rel_finish"],[bd,"rel_store"],[()=>true,"rel_budget"]];
  for(const far of[false,true])for(const[f,why]of tiers)rows.filter(p=>f(p)&&isFar(p)==far&&!got.some(g=>g.p==p||(g.p.hex==p.hex&&g.p.brand==p.brand))).sort((x,y)=>score(x)-score(y)||x.price-y.price).forEach(p=>got.length<2&&got.push({p,why,far}));
  return got;
}
const whyText=(why,p)=>why=="rel_finish"?(p.finish?t(why,{f:pickL(FIN[p.finish])}):t("rel_nofin")):t(why);
function makeup(cat,b=BUD.indexOf(ans().budget)){ // null when the table has nothing suitable
  const r=R(),a=ans(),temp=/summer|winter/.test(r.season)?"cool":"warm";
  return P.filter(p=>p.cat==cat&&(p.u==temp||p.u=="neutral")&&p.price<=CAP[b]&&(a.store=="both"||p.store==a.store)).sort((x,y)=>(y.u==temp)-(x.u==temp)||x.price-y.price)[0]||null;
}

/* ---------- pieces ---------- */
const chip=hex=>`<span class="chip" style="--c:${hex}" aria-hidden="true"></span>`;
const btn=(k,act,dis,alt)=>`<button class="go ${alt?"alt":""}" data-act="${act}" ${dis?"disabled":""}>${t(k)}</button>`;
const link=(k,act)=>`<button class="link" data-act="${act}">${t(k)}</button>`;
const pal=ks=>`<div class="six">${ks.map(k=>`<figure>${chip(C[k][0])}<figcaption>${cn(k)}</figcaption></figure>`).join("")}</div>`;
const langs=()=>`<div class="langs">${LANGS.map(l=>`<button class="lang" data-lang="${l}" aria-pressed="${l==lang}">${l.toUpperCase()}</button>`).join("")}</div>`;
const shopLink=p=>`<a class="shop" href="${p.url}" target="_blank" rel="noopener">${t("shop")}</a>`;
const title=p=>`${p.brand} ${p.line}, ${p.code}`;
const finName=p=>p.finish?`, ${pickL(FIN[p.finish])}`:"";
const items=(cat,open)=>`<h3>${t(WORD[cat])}</h3><div style="margin-top:14px">`+picks(cat).map(({p,why,far},i)=>`<div class="item">${chip(p.hex)}<div><small>${t(i?"test":"best")}</small>${open?`<b>${title(p)}</b>`:`<b class="blur" aria-hidden="true">xxxxxxxx xxxx 000</b>`}${som(p.price)}, ${storeName(p.store)}${finName(p)}${why?`<small>${whyText(why,p)}</small>`:""}${far?`<span class="warn">${t("far")}</span>`:""}${open?`<small>${t("pick_shade",{c:p.code})}</small>${shopLink(p)}`:""}</div></div>`).join("")+"</div>";
const planBody=k=>`${k=="plus"?`<span class="tag">${t("bestv")}</span>`:""}<span class="nm">${TIER[k][0]}</span><span class="pr">${som(PRICE[k])}</span><ul>${TIER[k][li()+1].map(x=>`<li>${uzfix(x)}</li>`).join("")}</ul>`;
const look=()=>{const r=R(),m=SEASON[r.season][3].map(c=>C[c][0]);return{hair:HAIRHEX[ans().hair]||HAIRHEX.dbrown,skin:S.scan&&!S.sample?S.scan.hex:skin(r.d,r.u),blush:m[0],contour:m[1],lip:m[2],scarf:C[SEASON[r.season][1][0]][0],wear:BLUE}};
const heads=(ids,sh,o,bg)=>`<div class="heads">${ids.map((h,i)=>`<figure><div style="background:${bg[i%bg.length]};border-radius:18px;overflow:hidden">${head(h,sh,o)}</div><figcaption><b>${pickL(HAIRN[h][0])}</b>${pickL(HAIRN[h][1])}</figcaption></figure>`).join("")}</div>`;
const suited=()=>{const l=SUITS[shape()||"oval"];return{yes:l.slice(0,3),no:l[3]}};

/* ---------- cloth ---------- */
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),rgb=a=>"#"+a.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,"0")).join("");
const toneAt=x=>{const f=clamp(x,0,99.9)/100*9,i=Math.floor(f),a=hx(DEPTH[i]),b=hx(DEPTH[i+1]);return rgb(a.map((v,j)=>v+(b[j]-v)*(f-i)))};
const BLUE="#2333d6",CORAL="#ff5a3c",SUN="#ffd23f";
const toneRings=x=>["#ffffff",toneAt(x-14),CORAL,toneAt(x),toneAt(x+16),BLUE];
const seaRings=s=>{const w=SEASON[s][1].map(k=>C[k][0]);return{ground:w[0],rings:["#ffffff",w[1],w[2],w[3],w[4],w[0]],pip:w[5]}};
function herRings(){ // her own cloth: skin plus the colors she has chosen so far
  const a=S.a,r=R(),sk=S.scan?S.scan.hex:skin(r.d,r.u);
  let c=/reveal|bag|paywall|preorder|face/.test(S.v)?SEASON[r.season][1].slice(0,4).map(k=>C[k][0]):Object.keys(a).map(k=>(k=="extra"?EXTRA:Q.find(q=>q[0]==k))?.[2].find(o=>o[0]==a[k])?.[4]).filter(Boolean).slice(-4);
  return["#ffffff",sk,...c,...[CORAL,shade(sk,.85)].slice(0,Math.max(0,4-c.length)),BLUE];
}
function paintCloth(){
  const w=(q,o)=>{const c=$(q);if(c&&c.clientWidth)weave(c,o)},m=innerWidth<900;
  w(".hero .cloth",{ground:BLUE,rings:toneRings(hero),pip:SUN,u:m?130:Math.max(190,innerWidth*.15)});
  w(".sea canvas",{...seaRings(sea),u:m?120:210,seed:21});
  w("footer.site canvas",{ground:BLUE,rings:["#ffffff",...[10,30,50,75].map(toneAt),CORAL],pip:SUN,u:m?110:150,seed:5});
  w(".mir canvas",{ground:BLUE,rings:herRings(),pip:SUN,u:m?84:Math.max(170,innerWidth*.13),seed:11});
  w(".rephead canvas",{ground:BLUE,rings:["#ffffff",...SEASON[R().season][1].slice(0,4).map(k=>C[k][0])],pip:SUN,u:m?96:170,seed:11});
}
const ramp=()=>`linear-gradient(90deg,${DEPTH.join(",")})`;
function paintHero(){document.documentElement.style.setProperty("--skin",toneAt(hero));paintCloth()}

/* ---------- landing ---------- */
const wallList=()=>P.filter(p=>(wall=="all"||p.store==wall)&&(wfin=="all"||p.finish==wfin)&&(wfin=="all"||p.cat=="foundation"));
function wallRows(){const l=wallList();return l.slice(0,shown).map(p=>`<a href="${p.url}" target="_blank" rel="noopener">${chip(p.hex)}<span><b>${p.brand} ${p.line}</b><small>${p.code}${finName(p)}</small><small>${som(p.price)}, ${storeName(p.store)}</small></span></a>`).join("")||`<p>${t("none_here")}</p>`}
const wallFill=()=>{$(".wall").innerHTML=wallRows();$("[data-act=more]").hidden=shown>=wallList().length;document.querySelectorAll("[data-wall]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.wall==wall));document.querySelectorAll("[data-wfin]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.wfin==wfin))};
const finCount=f=>P.filter(p=>p.cat=="foundation"&&p.finish==f).length;
function home(){
  const s=SEASON[sea],saved=load();
  return `<div class="hero"><header><button class="brand" data-act="home">Rangim</button><nav><a href="#finish">${t("nav1")}</a><a href="#face">${t("nav0")}</a><a href="#colors">${t("nav2")}</a><a href="#prices">${t("nav3")}</a></nav>${langs()}</header>
  <div class="say"><h1>${t("hero_h")}</h1><p>${t("hero_p")}</p><div class="tone"><label for="tone">${t("slide")}</label><input id="tone" type="range" min="0" max="100" value="${hero}" style="--ramp:${ramp()}"></div>${btn("hero_go","begin")}${saved?.S?.a?.style?`<br><button class="link" data-act="resume">${t("cont_res")}</button>`:""}</div><canvas class="cloth" aria-hidden="true"></canvas></div>
  <section class="band" id="finish"><div class="head"><div><h2>${t("f_h")}</h2><p>${t("f_p")}</p></div></div><div class="fin">${FINS.map((f,i)=>`<button data-fin="${f}" aria-pressed="${S.a.finish==f}"><span class="face ${f}"></span><b>${uzfix(Q[10][2][i][li()+1])}</b><span>${t("fd_"+f)} ${t("f_n",{n:finCount(f)})}</span></button>`).join("")}</div></section>
  <section class="band tint" id="face"><div class="head"><div><h2>${t("face_h")}</h2><p>${t("face_p")} ${t("face_n")}</p></div></div>${heads(["waves","curtain","scarf_soft"],"oval",{hair:"#3f2a20",skin:"#deb18f",blush:"#e58c78",lip:"#b3473f",scarf:CORAL,wear:BLUE},["#ffd0dc","#fff","#ffd23f"])}<div class="row">${btn("hero_go","begin")}</div></section>
  <section class="band" id="shades"><div class="head"><div><h2>${t("wall_h")}</h2><p>${t("wall_p",{n:P.length})}</p></div><div class="filters"><div class="pills">${[["all",t("all")],["bloom","Bloom"],["m_cosmetic","M\u00a0Cosmetic"]].map(([k,n])=>`<button class="pill" data-wall="${k}" aria-pressed="${wall==k}">${n}</button>`).join("")}</div><div class="pills">${[["all",t("all")],...FINS.map((f,i)=>[f,uzfix(Q[10][2][i][li()+1])])].map(([k,n])=>`<button class="pill" data-wfin="${k}" aria-pressed="${wfin==k}">${n}</button>`).join("")}</div></div></div><div class="wall">${wallRows()}</div><div class="row"><button class="go alt" data-act="more" ${shown>=wallList().length?"hidden":""}>${t("more")}</button></div><p class="note">${t("src")}</p></section>
  <section class="sea" id="colors"><canvas aria-hidden="true"></canvas><div><h2>${t("sea_h")}</h2><p>${t("sea_p")}</p><div class="pills" style="margin-top:24px">${Object.keys(SEASON).map(k=>`<button class="pill" data-sea="${k}" aria-pressed="${k==sea}">${pickL(SEASON[k][0])}</button>`).join("")}</div>${pal(s[1])}<p style="font-size:19px;margin-top:26px">${pickL(s[4])}</p></div></section>
  <section class="band"><h2>${t("how_h")}</h2><ol class="steps">${[1,2,3].map(i=>`<li><span class="serif">${i}</span><h3>${t("h"+i)}</h3><p>${t("h"+i+"p")}</p></li>`).join("")}</ol></section>
  <section class="band blue" id="prices"><h2>${t("pl_h")}</h2><p>${t("anchor",{x:som(WRONG_SHADE_COST)})} ${t("once")}</p><div class="plans">${Object.keys(TIER).map(k=>`<div class="plan ${k=="plus"?"best":""}">${planBody(k)}</div>`).join("")}</div><div class="row">${btn("hero_go","begin",0,1)}${link("sample_go","sample")}</div><p class="note">${t("legal")}</p></section>
  <section class="band faq"><h2>${t("faq_h")}</h2><div>${FAQ.map(f=>`<details><summary>${pickL(f[0])}</summary><p>${pickL(f[1])}</p></details>`).join("")}</div></section>
  <footer class="site"><canvas aria-hidden="true"></canvas><div><h2>${t("fin_h")}</h2>${btn("hero_go","begin")}<p>${t("foot")}</p>${saved?link("del","ask"):""}</div></footer>`;
}

/* ---------- the quiz flow ---------- */
const mirror=()=>`<aside class="mir"><canvas aria-hidden="true"></canvas></aside>`;
const inStore=p=>!S.a.store||S.a.store=="both"||p.store==S.a.store;
const priced=b=>P.filter(p=>p.price<=CAP[b]&&inStore(p)).length;
const brandList=()=>{const b=BUD.indexOf(S.a.budget);return[...new Set(P.filter(p=>p.price<=CAP[b]&&inStore(p)&&/foundation|concealer/.test(p.cat)).map(p=>p.brand))].sort()};
const tones=(on,attr)=>`<div class="tones">${DEPTH.map((c,i)=>`<button data-${attr}="${i+1}" aria-label="${t("depth")} ${i+1}" aria-pressed="${on==i+1}" style="background:${c}"></button>`).join("")}</div>`;
let scanning="",scanSay="";
const fileBtn=()=>`<label class="go alt filebtn">${t("sc_file")}<input type="file" accept="image/*" id="facefile"></label>`;
const V={
consent:()=>["<h1>"+t("con_h")+"</h1>"+["con1","con2","con3"].map(k=>`<p>${t(k)}</p>`).join("")+`<p class="info">${t("sc_tip")}</p>${scanSay?`<p class="msg" role="status">${t(scanSay)}</p>`:""}<p>${link("sc_skip","noscan")}</p>`,btn("sc_go","camera")+fileBtn()],
camera:()=>[`<div class="cam"><video muted playsinline></video></div><div class="ring"><i></i></div><p class="tell" role="status">${t("sc_load")}</p><p style="text-align:center;margin-inline:auto">${link("sc_skip","noscan")}</p>`,""],
scan:()=>[`<h1>${t("sc_done")}</h1><div class="saw"><span class="face satin" style="--c:${S.scan.hex}"></span><p>${t("sc_saw")}</p></div>${tones(S.scan.depth,"scan")}<dl class="fact"><dt>${t("depth")}</dt><dd>${S.scan.depth} / 10</dd>${S.shape?`<dt>${t("shape")}</dt><dd>${pickL(FACE[S.shape][0])}</dd>`:""}</dl>${S.shape?`<p>${pickL(FACE[S.shape][1])}</p>`:""}<p>${link("sc_again","begin2")}<br>${link("sh_fix","shapes")}</p>`,btn("next","quiz")],
shapes:()=>[`<h1>${t("sh_h")}</h1><p>${t("sh_p")}</p><div class="opts shapes">${SHAPES.map(s=>`<button class="opt" data-shape="${s}" aria-pressed="${S.shape==s}">${head("",s,look())}${pickL(FACE[s][0])}</button>`).join("")}</div><p>${link("sh_skip","quiz")}</p>`,""],
quiz:()=>{const q=S.q<15?Q[S.q]:EXTRA,a=S.a;let body,h=pickL(q[1]);
  if(q[0]=="found")body=`<p>${t("fshade")}</p>${tones(a.fshade,"tone")}<p style="margin-top:26px">${t("ffail")}</p><div class="pills" style="margin-top:14px">${["fits","yellow","pink","light","dark"].map(f=>`<button class="pill" data-fail="${f}" aria-pressed="${a.fail==f}">${t(f)}</button>`).join("")}</div><p>${link("nofound","nofound")}</p>`;
  else if(q[0]=="finish")body=`<div class="opts look">${q[2].map(o=>`<button class="opt" data-ans="${o[0]}" aria-pressed="${a.finish==o[0]}"><span class="face ${o[0]}" style="--c:${S.scan?S.scan.hex:skin(R().d,R().u)}"></span><b>${uzfix(o[li()+1])}</b><small>${t("fd_"+o[0])}</small></button>`).join("")}</div>`;
  else if(q[0]=="budget"){h=t("b_h");body=`<div class="opts">${q[2].map((o,i)=>`<button class="opt money" data-ans="${o[0]}" aria-pressed="${a.budget==o[0]}"><span><b>${CAP[i]<1e9?t("b"+(i+1),{x:som(CAP[i])}):t("b3")}</b><small>${uzfix(o[li()+1])}. ${t("b_n",{n:priced(i)})}</small></span></button>`).join("")}</div>`}
  else body=`<div class="opts">${q[2].map(o=>`<button class="opt" data-ans="${o[0]}" aria-pressed="${a[q[0]]==o[0]}">${o[4]?chip(o[4]):""}${uzfix(o[li()+1])}</button>`).join("")}</div>`;
  const n=Math.min(S.q+1,15);
  return[`<div class="bar" role="progressbar" aria-label="${n}/15" aria-valuemin="0" aria-valuemax="15" aria-valuenow="${n}"><i style="width:${n/15*100}%"></i></div><h1>${h}</h1>${body}<p>${link("back","qback")}</p>`,""]},
brands:()=>[`<h1>${t("br_h")}</h1><p>${t("br_p")}</p><div class="pills" style="margin-top:28px"><button class="pill" data-brand="" aria-pressed="${!S.brands.length}">${t("br_all")}</button>${brandList().map(b=>`<button class="pill" data-brand="${b}" aria-pressed="${S.brands.includes(b)}">${b}</button>`).join("")}</div><p>${link("back","brback")}</p>`,btn("next","owned")],
owned:()=>[`<h1>${t("own_h")}</h1><p>${t("own_p")}</p><div class="opts">${OWN.map((o,i)=>`<button class="opt" data-own="${i}" aria-pressed="${S.own.includes(i)}">${chip(["#f0a080","#dd8aa0","#b0713f","#8d6a57","#b0644f","#a3182e"][i])}${pickL(o[2])}</button>`).join("")}</div>`,btn(S.own.length?"next":"own_skip","analyzing")],
analyzing:()=>[`<h1>${t("an_h")}</h1><ul class="wait" aria-live="polite">${[1,2,3,4].map(i=>`<li id="st${i}"><span>${t("an"+i)}</span><span></span></li>`).join("")}</ul>`,""],
reveal:()=>{const r=R(),s=SEASON[r.season];return[`<h1>${pickL(UT[r.u])}, ${pickL(s[0])}</h1><p>${t("cloth")}</p><dl class="fact"><dt>${t("undertone")}</dt><dd>${pickL(UT[r.u])}</dd><dt>${t("season")}</dt><dd>${pickL(s[0])}</dd><dt>${t("depth")}</dt><dd>${r.d} / 10</dd>${S.shape?`<dt>${t("shape")}</dt><dd>${pickL(FACE[S.shape][0])}</dd>`:""}<dt>${t("conf")}</dt><dd>${Math.round(r.conf*100)}%</dd></dl><p class="note">${t("conf_n")}</p><h3 style="margin-top:32px">${t("wear")}</h3>${pal(s[1])}<p>${link("share","share")}</p>`,btn("seebag","bag")+(S.shape?btn("seeface","facefree",0,1):"")]},
facefree:()=>[`<h1>${t("fr_h")}</h1>${shot("shape")}<h3 style="margin-top:28px">${pickL(FACE[S.shape][0])}</h3><p>${pickL(FACE[S.shape][1])}</p><div style="margin-top:28px;max-width:300px">${heads([suited().yes[0]],S.shape,look(),["#ffd0dc"]).replace('class="heads"','class="heads" style="display:block;margin:0;padding:0"')}</div><p class="info">${t("fr_lock")}</p><p>${link("sh_fix","shapes")}</p>`,btn("seebag","bag")],
bag:()=>[`<h1>${t("bag_h")}</h1><p>${t("bag_p")}</p><div style="margin-top:28px">${items("foundation")}</div><div style="margin-top:28px">${items("concealer")}</div><p class="note">${t("src")}</p>`,btn("unlock","paywall")],
paywall:()=>[`<h1>${t("pay_h")}</h1><p>${t("anchor",{x:som(WRONG_SHADE_COST)})} ${t("local")}</p><div class="pay">${Object.keys(TIER).map(k=>`<button class="plan ${k=="plus"?"best":""}" data-tier="${k}" aria-pressed="${S.tier==k}">${planBody(k)}</button>`).join("")}</div><p>${t("once")} ${link("sample_go","sample")}</p><p class="info">${t("honest")}</p>`,S.tier?`<button class="go" data-act="preorder">${t("cont",{p:TIER[S.tier][0],x:som(PRICE[S.tier])})}</button>`:btn("pick","",1)],
preorder:()=>{const o={p:TIER[S.tier][0],x:som(PRICE[S.tier])},m=t("pre_msg",o),tail=`<p>${OPEN_REPORTS?link("open","report"):link("sample_go","sample")}<br>${link("other","paywall")}<br>${link("del","ask")}</p>`,h=`<h1>${t("pre_h",o)}</h1>`;
  if(online)return ordered?[`${h}<p class="info" role="status">${t("con_ok")}</p>${tail}`,btn("sample_go","sample",0,1)]:[`${h}<p>${t("pre_p2")}</p><label class="field">${t("con_l")}<input id="contact" autocomplete="off" maxlength="32" placeholder="${t("con_ph")}"></label><p class="msg" id="cp" role="status"></p>${tail}`,btn("con_go","order")];
  return[`${h}<p>${t("pre_p")}</p><p class="info" id="msg">${m}</p><p class="msg" id="cp" role="status"></p>${tail}`,TELEGRAM?`<a class="go" target="_blank" rel="noopener" href="https://t.me/${TELEGRAM}?text=${encodeURIComponent(m)}">${t("pre_go")}</a>`:btn("pre_copy","copy")]}
};

/* ---------- face report ---------- */
function shot(v){ // her own picture while this page is open, a drawing otherwise
  if(face&&!S.sample)return`<div class="shot ${v=="shades"?"":"flip"}"><canvas id="shot" data-view="${v}" aria-label="${t("vn_"+v)}"></canvas></div><p class="note">${t("vn_"+v)}</p>`;
  return`<div class="shot">${head("bun",shape()||"oval",look())}</div>`;
}
function paintShot(){const c=$("#shot");if(!c||!face)return;const l=look();paint(c,face,c.dataset.view,{...l,shape:S.shape,hex:picks("foundation").map(g=>g.p.hex)})}
function faceReport(){
  const sh=shape();if(!sh)return`<section class="part tint"><h2>${t("fr_h")}</h2><p>${t("sh_h")}</p><div class="row">${btn("sh_fix","shapes",0,1)}</div></section>`;
  const f=FACE[sh],o=look(),h=suited(),m=S.sample?null:S.scan?.m,ft=m&&traits(m),mine=face&&!S.sample,s=SEASON[R().season];
  return`<section class="part"><div class="duo"><div>${mine?`<div class="pills">${["shades","makeup","brows","shape"].map(v=>`<button class="pill" data-view="${v}" aria-pressed="${view==v}">${t("v_"+v)}</button>`).join("")}</div>`:""}${shot(mine?view:"shape")}</div><div><h2>${t("fr_h")}</h2><h3 style="margin-top:22px">${t("shape")}: ${pickL(f[0])}</h3><p>${pickL(f[1])}</p>${S.sample?"":`<p>${link("sh_fix","shapes")}</p>`}</div></div></section>
  <section class="part pinkish"><h2>${t("hair_h")}</h2><div style="margin-top:28px">${heads(h.yes,sh,o,["#fff"])}</div><div class="duo" style="margin-top:40px;align-items:start"><div style="display:grid;grid-template-columns:130px 1fr;gap:18px;align-items:center"><div style="background:#fff;border-radius:18px;overflow:hidden">${head(h.no,sh,o)}</div><div><h3>${t("hair_no")}</h3><p style="margin-top:4px">${pickL(HAIRN[h.no][0])}. ${pickL(HAIRN[h.no][1])}</p></div></div><div style="display:grid;grid-template-columns:130px 1fr;gap:18px;align-items:center"><div style="background:#fff;border-radius:18px;overflow:hidden">${head(SCARF[sh],sh,o)}</div><div><h3>${t("scarf_h")}</h3><p style="margin-top:4px">${pickL(HAIRN[SCARF[sh]][0])}. ${pickL(HAIRN[SCARF[sh]][1])}</p></div></div></div><p><b>${t("hair_c")}.</b> ${pickL(s[5])}</p></section>
  <section class="part"><h2>${t("tip_h")}</h2><div class="tips">${[["brow",f[2]],["blushp",f[3]],["contp",f[4]],...(ft?[["eyes",FEAT.set[ft.set],FEAT.lift[ft.lift]],["lipsp",FEAT.lips[ft.lips]]]:[])].map(([k,...x])=>`<div><h3>${t(k)}</h3><p>${x.map(pickL).join(" ")}</p></div>`).join("")}</div></section>`;
}
function report(){
  const r=R(),s=SEASON[r.season],k=tier()||"plus",g=k!="match",p=k=="plus";
  let h=`<section class="part"><h2>${t("shades")}</h2><div class="duo" style="margin-top:28px;align-items:start"><div>${items("foundation",1)}</div><div>${items("concealer",1)}</div></div><div class="duo" style="margin-top:28px;align-items:start"><p class="info">${t("jaw")}</p><div><h3>${t("re_q")}</h3>${S.adj?`<p>${t("re_d")}</p>`:`<p style="margin-top:4px">${t("re_p")}</p><div class="pills" style="margin-top:14px">${["light","dark","yellow","pink"].map(x=>`<button class="pill" data-adj="${x}">${t(x)}</button>`).join("")}</div>`}</div></div><p class="note">${t("src")}</p></section>`;
  if(g)h+=faceReport()+`<section class="part tint"><h2>${t("mk")}</h2><p>${pickL(s[4])}</p><div class="four">${s[3].map((c,i)=>{const m=makeup(MAKEUP[i]);return`<figure>${chip(C[c][0])}<figcaption><b>${t(WORD[MAKEUP[i]])}</b><br>${cn(c)}<br>${m?`${title(m)}, ${som(m.price)}<br>${shopLink(m)}`:t("noprod")}</figcaption></figure>`}).join("")}</div></section>
    <section class="part"><div class="duo" style="align-items:start"><div><h2>${t("wear")}</h2>${pal(s[1])}</div><div><h2>${t("avoid")}</h2>${pal(s[2])}</div></div></section>
    <section class="part tint"><h2>${t("bags")}</h2><div class="cards">${BUD.map((b,i)=>{const all=[picks("foundation",i)[0],picks("concealer",i)[0]].filter(x=>x.p.price<=CAP[i]).map(x=>x.p).concat(MAKEUP.map(c=>makeup(c,i)).filter(Boolean)),mine=ans().budget==b;return`<div class="card ${mine?"mine":""}">${uzfix(Q[12][2][i][li()+1])}${mine?`, ${t("yours")}`:""}<span class="serif">${som(all.reduce((n,x)=>n+x.price,0))}</span><ul>${all.map(x=>`<li><a href="${x.url}" target="_blank" rel="noopener">${title(x)}</a><br>${som(x.price)}, ${storeName(x.store)}</li>`).join("")}</ul></div>`}).join("")}</div></section>
    <section class="part"><h2>${t("audit")}</h2><div style="margin-top:20px">${own().length?own().map(i=>{const o=OWN[i],temp=/summer|winter/.test(r.season)?"cool":"warm",v=o[1]==temp?"keep":r.u=="neutral"||o[0]=="lip"?"diff":"rep";return`<div class="aud"><b>${pickL(o[2])}: ${t(v)}</b><br>${t(v+"_r")}</div>`}).join(""):`<p>${t("audit0")}</p>`}</div></section>`;
  if(p)h+=`<section class="part pinkish"><h2>${t("dress")}</h2><p>${pickL(DRESS[ans().style])}</p><h3 style="margin-top:28px">${t("outfit")}</h3><p style="margin-top:4px">${t("outfit_p")}</p><div class="outs">${["white","black","ivory","camel","mustard","orange","terracotta","burgundy","fuchsia","rose","lavender","royal","navy","teal","emerald","olive","sage","silver"].map(k=>`<button data-out="${k}" aria-label="${cn(k)}" aria-pressed="${S.out==k}" style="background:${C[k][0]}"></button>`).join("")}</div>${S.out?`<p role="status"><b>${cn(S.out)}.</b> ${s[1].includes(S.out)?t("o_y"):s[2].includes(S.out)?t("o_n",{c:cn(s[1][0])}):t("o_m")}</p>`:""}<p>${t("upd")}</p></section>`;
  const next=S.sample?(S.a.style?btn("choose","paywall"):btn("sam_go","begin")):btn("share","share");
  return `<div class="rephead"><canvas aria-hidden="true"></canvas><header><button class="brand" data-act="home">Rangim</button>${langs()}</header><div class="in"><h1>${t(S.sample?"sam_h":"rep_h")}</h1>${S.sample?`<p>${t("sam_p")}</p>`:""}<p>${pickL(UT[r.u])}, ${pickL(s[0])}. ${t("depth")} ${r.d}/10. ${t("conf")} ${Math.round(r.conf*100)}%.</p></div></div><div class="rep">${h}</div><div class="act" style="max-width:none;padding-inline:var(--gut)">${next}${S.sample?"":link("del","ask")}</div>`;
}

/* ---------- moving between screens ---------- */
function draw(top){
  document.documentElement.lang=lang;
  if((S.v=="scan"&&!S.scan)||S.v=="photo")S.v="consent";
  if(S.v=="facefree"&&!S.shape)S.v="reveal";
  if(S.v=="home"){app.innerHTML=home();paintHero()}
  else if(S.v=="report"){app.innerHTML=report();paintCloth();paintShot()}
  else{const[b,f]=V[S.v]();app.innerHTML=`<div class="flow">${mirror()}<div class="pane"><header><button class="brand" data-act="home">Rangim</button>${langs()}</header><main>${b}</main>${f?`<div class="act">${f}</div>`:""}</div></div>`;paintCloth();paintShot()}
  if(top)scrollTo({top:0,behavior:"instant"});
  if(tg)S.v=="home"?tg.BackButton.hide():tg.BackButton.show();
}
function push(){try{history.pushState({v:S.v,q:S.q,sample:S.sample},"")}catch{}}
function go(v,quiet){
  clearTimeout(timer);if(v!="camera"&&scanning){scanning="";Scan.stop()}
  if(v=="camera"&&quiet)v="consent"; // going back never turns the camera on by itself
  if(v=="preorder"&&!S.tier)v="paywall";
  S.v=v;if(v!="report"&&v!="home")S.sample=false;if(!quiet)push();if(v!="home"&&v!="camera")save();draw(1);if(v=="analyzing"){store().catch(()=>{});step(1)}if(v=="camera")camera();
}
addEventListener("popstate",e=>{const s=e.state;if(!s){if(location.hash)return;return go("home",1)}S.q=s.q;S.sample=s.sample;go(s.v=="analyzing"?"owned":s.v,1);if(s.sample&&s.v=="report"){S.sample=true;draw(1)}});
function step(i){const e=document.getElementById("st"+i),p=document.getElementById("st"+(i-1));if(p){p.className="ok";p.lastChild.textContent=t("done")}if(!e){timer=setTimeout(()=>go("reveal"),350);return}e.className="on";timer=setTimeout(()=>step(i+1),550)}
function nextQ(){ // 15 questions, plus one more only when confidence is under 0.6
  S.q++;S.brands=S.brands.filter(b=>S.a.budget&&S.a.store?brandList().includes(b):1);
  if(S.q<15||(S.q==15&&!S.a.extra&&analyze(S.a,null,S.scan).conf<.6)){push();save();return draw(1)}
  go("brands");
}
function clearAll(){Scan.stop();face=null;scanning=scanSay="";ordered=false;view="shades";S=fresh()}

/* ---------- scan ---------- */
function took(r){face=r.face&&cropFace(r.face);S.scan={depth:r.depth,lean:r.lean,hex:r.hex,m:r.m};S.shape=shapeOf(r.m);scanSay="";go("scan")}
async function camera(){
  const me=scanning={},v=$(".cam video"),say=$(".tell"),bar=$(".ring i");let last="";
  try{
    const r=await Scan.live(v,(s,p)=>{if(scanning!=me)return;bar.style.width=Math.min(100,p*100)+"%";if(s!=last){last=s;say.textContent=t("sc_"+s)}});
    if(scanning==me){scanning="";took(r)}
  }catch(e){if(scanning!=me)return;scanning="";scanSay=/NotAllowed|NotFound|NotReadable|Overconstrained|Security/.test(e.name)||e.message=="nocamera"?"sc_nocam":"sc_err";go("consent",1)}
}
async function photo(file){
  scanSay="sc_load";draw();const me=S;let r;try{r=await Scan.photo(file)}catch{r={say:"err"}}
  if(S!=me||S.v!="consent")return;if(r.say){scanSay="sc_"+r.say;draw()}else took(r);
}

/* ---------- share card: her own cloth ---------- */
async function share(){
  const r=R(),s=SEASON[r.season],c=document.createElement("canvas");c.width=1080;c.height=1350;const x=c.getContext("2d"),q=document.createElement("canvas");q.width=1080;q.height=800;
  try{await Promise.all([document.fonts.load('600 90px "El Messiri"',"Aя"),document.fonts.load('30px "Golos Text"',"Aя")])}catch{}
  weave(q,{ground:BLUE,rings:["#ffffff",skin(r.d,r.u),...s[1].slice(0,4).map(k=>C[k][0]),BLUE],pip:SUN,u:270,seed:11});
  x.fillStyle=BLUE;x.fillRect(0,0,1080,1350);x.drawImage(q,0,0,1080,800);x.fillStyle="#fff";x.textBaseline="top";
  const fit=(str,y,z,f)=>{do{x.font="600 "+z+"px "+f;z-=4}while(x.measureText(str).width>940);x.fillText(str,70,y)};
  fit(pickL(UT[r.u]),850,110,'"El Messiri",serif');fit(pickL(s[0]),970,110,'"El Messiri",serif');
  s[1].forEach((k,i)=>{x.fillStyle=C[k][0];x.beginPath();x.ellipse(110+i*88,1170,30,46,0,0,7);x.fill()});x.fillStyle="#fff";fit("Rangim",1254,54,'"El Messiri",serif');
  dlg.innerHTML=`<img alt="${pickL(UT[r.u])}, ${pickL(s[0])}" src="${c.toDataURL("image/png")}"><p class="note" style="margin:12px 0">${t("hold")}</p>${btn("close","close")}`;dlg.showModal();
}
const say=k=>{const e=document.getElementById("cp");if(e)e.textContent=k?t(k):""};
const ACT={
  home(){S.sample=false;go("home")},
  begin(){const k=S.tier,f=S.a.style?null:S.a.finish,key=S.key;clearAll();S.tier=k;S.key=key;if(f)S.a.finish=f;go("consent")},
  begin2(){scanSay="";go("consent")},noscan(){S.scan=null;face=null;go("shapes")},
  resume(){const d=load();if(d){S={...fresh(),...d.S,sample:false};go("reveal")}},
  sample(){S.sample=true;S.out=null;go("report")},more(){shown+=24;wallFill()},
  close(){dlg.close()},share,quiz(){S.q=0;go("quiz")},qback(){S.q?(S.q--,draw(1)):go(S.scan?"scan":"shapes")},brback(){S.q=14;go("quiz")},
  nofound(){delete S.a.fshade;S.a.fail="none";nextQ()},
  async copy(){let k="copied";try{await navigator.clipboard.writeText(document.getElementById("msg").textContent)}catch{k="nocopy"}say(k)},
  async order(){const b=$("[data-act=order]"),c=document.getElementById("contact").value.trim();b.disabled=true;say("");try{if(!S.key)await store();await call("POST","preorder",{tier:S.tier,contact:c});ordered=true;draw(1)}catch(e){b.disabled=false;say(e.message=="bad_contact"?"con_bad":"con_err")}},
  ask(){dlg.innerHTML=`<p style="margin:0 0 16px">${t("del_q")}</p><p class="msg" id="cp" role="status"></p><div class="row" style="margin:0">${btn("del_y","wipe")}${link("del_n","close")}</div>`;dlg.showModal()},
  async wipe(){ // the server copy goes first; if that fails she is told, and nothing is forgotten locally
    const k=S.key||load()?.S?.key;if(online&&k){S.key=k;try{await saving.catch(()=>{});await call("DELETE","profile")}catch(e){if(e.status!=401)return say("del_err")}}
    dlg.close();clearAll();try{localStorage.removeItem("rangim")}catch{}go("home")}
};
const keep=f=>{const y=scrollY;f();scrollTo({top:y,behavior:"instant"})};
document.addEventListener("click",e=>{
  const b=e.target.closest("button,[href^='#']");if(!b)return;const d=b.dataset;
  if(b.hash){e.preventDefault();$(b.hash)?.scrollIntoView();return}
  if(d.act)ACT[d.act]?ACT[d.act]():go(d.act);
  else if(d.lang){lang=d.lang;clearTimeout(timer);if(S.v!="home")save();if(S.v=="camera")return go("consent",1);keep(()=>draw());if(S.v=="analyzing")step(1)}
  else if(d.wall||d.wfin){if(d.wall)wall=d.wall;else wfin=d.wfin;shown=12;wallFill()}
  else if(d.fin){S.a.finish=S.a.finish==d.fin?undefined:d.fin;document.querySelectorAll("[data-fin]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.fin==S.a.finish))}
  else if(d.sea){sea=d.sea;keep(()=>draw())}
  else if(d.view){view=d.view;keep(()=>draw())}
  else if(d.shape){const back=S.a.style;S.shape=d.shape;if(back){store().catch(()=>{});go(OPEN_REPORTS&&S.tier?"report":"reveal")}else ACT.quiz()}
  else if(d.scan){S.scan.depth=+d.scan;S.scan.hex=DEPTH[d.scan-1];save();draw()}
  else if(d.ans){S.a[(Q[S.q]||EXTRA)[0]]=d.ans;nextQ()}
  else if(d.tone||d.fail){if(S.a.fail=="none")delete S.a.fail;if(d.tone)S.a.fshade=+d.tone;else S.a.fail=d.fail;S.a.fshade&&S.a.fail?nextQ():keep(()=>draw())}
  else if("brand" in d){S.brands=!d.brand?[]:S.brands.includes(d.brand)?S.brands.filter(x=>x!=d.brand):[...S.brands,d.brand];save();keep(()=>draw())}
  else if(d.own){const i=+d.own;S.own=S.own.includes(i)?S.own.filter(x=>x!=i):[...S.own,i];keep(()=>draw())}
  else if(d.tier){S.tier=d.tier;ordered=false;save();keep(()=>draw())}
  else if(d.adj){S.adj=d.adj;save();store().catch(()=>{});draw(1)}
  else if(d.out){S.out=d.out;keep(()=>draw())}
});
document.addEventListener("input",e=>{if(e.target.id=="tone"){hero=+e.target.value;paintHero()}});
document.addEventListener("change",e=>{if(e.target.id=="facefile"&&e.target.files[0])photo(e.target.files[0])});
let wide=innerWidth;addEventListener("resize",()=>{if(innerWidth!=wide){wide=innerWidth;paintCloth()}});
addEventListener("pagehide",()=>Scan.stop());
/* ---------- inside Telegram the same site opens as a mini-app ---------- */
if(/tgWebApp/.test(location.hash)||window.TelegramWebviewProxy){
  const s=document.createElement("script");s.src="https://telegram.org/js/telegram-web-app.js";
  s.onload=()=>{tg=window.Telegram?.WebApp;if(!tg)return;tg.ready();tg.expand();document.documentElement.classList.add("tg");
    const l=tg.initDataUnsafe?.user?.language_code;if(!load()&&LANGS.includes(l))lang=l;
    tg.BackButton.onClick(()=>history.back());draw()};
  document.head.append(s);
}
window.claude?.hot?.snapshot?.(()=>({S,lang}));
const boot=d=>{const l=load();if(l?.lang)lang=l.lang;if(d?.S){S={...fresh(),...d.S};lang=d.lang}if(S.v=="camera")S.v="consent";try{history.replaceState({v:S.v,q:S.q,sample:S.sample},"")}catch{}draw();if(S.v=="analyzing")step(1);connect()};
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data);
}
