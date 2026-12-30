{
/* ---------- SETTINGS ---------- */
const TELEGRAM="";              // your Telegram username without @. Used when the database is off
const FACE_API="";              // later: address of your face-analysis service, for example "api/face". Empty = demo, measured on the phone (see README)
const PRICE={match:99000,glow:249000,plus:299000};
const WRONG_SHADE_COST=216000;
const OPEN_REPORTS=!!window.claude; // the private preview shows full reports. On your own site they stay locked until payments work
const CAP=[130000,300000,Infinity]; // most she spends on ONE product: student, middle, premium

const MAKEUP=["blush","bronzer","lip","eyeshadow"],WORD={foundation:"found",concealer:"conc",blush:"blush",bronzer:"bronz",lip:"lip",eyeshadow:"eye"};
const BUD=["student","middle","premium"],FINS=["matte","satin","dewy"];
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
/* product rows are text from a table or the database, so they are escaped once, here */
const tidy=rows=>rows.filter(p=>/^https:\/\//.test(p.url)&&/^#[0-9a-f]{6}$/i.test(p.hex)).map(p=>({...Object.fromEntries(Object.entries(p).map(([k,v])=>[k,typeof v=="number"?v:esc(v)])),d:+p.d||0,price:+p.price||0}));
let P=tidy(window.PRODUCTS);

const fresh=()=>({v:"hello",i:0,a:{},likes:{},scan:null,shape:null,brands:[],tier:null,adj:null,out:null,tab:"style",key:null});
let S=fresh(),lang="uz",face=null,view="shape",timer=0,tg=null,online=false,ordered=false,busy=false;
const li=()=>LANGS.indexOf(lang),L=a=>uzfix(a[li()]);
const uzfix=s=>lang=="uz"?s.replace(/([oOgG])'/g,"$1‘").replace(/'/g,"’"):s;
const t=(k,o={})=>{let s=T[k][li()];for(const x in o)s=s.replace("{"+x+"}",o[x]);return uzfix(s)};
const two=s=>{const[a,b]=s.split("|");return b?`${a} <span class="tw">${b}</span>`:s}; // two-tone headline
const pickL=L,cn=k=>uzfix(C[k][li()+1]);
const som=n=>uzfix(String(n).replace(/\B(?=(\d{3})+$)/g,lang=="en"?",":"\u00a0")+"\u00a0"+["so'm","сум","so'm"][li()]);
const ans=()=>S.a,R=()=>analyze(S.a,S.adj,S.scan),M=()=>mix(S.a,S.likes);
const app=document.getElementById("app"),dlg=document.getElementById("dlg"),$=q=>document.querySelector(q);
const storeName=s=>s=="bloom"?"Bloom":"M\u00a0Cosmetic",pic=(n,alt="",c="")=>`<img src="img/${n}.webp" alt="${alt}" class="${c}" decoding="sync" draggable="false">`;

/* ---------- saved on this device: answers and result, never a picture ---------- */
const save=()=>{try{localStorage.rangim2=JSON.stringify({S,lang})}catch{}};
const load=()=>{try{return JSON.parse(localStorage.rangim2||"null")}catch{return null}};

/* ---------- database: used when the site runs on its own server, skipped otherwise ---------- */
const call=(way,path,body)=>fetch("api/"+path,{method:way,headers:{...(body?{"content-type":"application/json"}:{}),...(S.key?{authorization:"Bearer "+S.key}:{})},body:body&&JSON.stringify(body)}).then(async r=>{const j=await r.json();if(!r.ok)throw Object.assign(Error(j.error),{status:r.status});return j});
async function connect(){
  if(!/^http/.test(location.protocol)||window.claude)return;
  try{const rows=tidy(await call("GET","products"));if(!rows.length)return;P=rows;online=true;if(S.v=="result")draw()}catch{}
}
let saving=Promise.resolve();
function store(){ // one save at a time, so two quick changes can't create two profiles
  if(!online)return saving;const me=S;
  return saving=saving.catch(()=>{}).then(async()=>{
    if(S!=me)return;const r=R(),a=S.a,m=M(),b={lang,answers:{...a,style:m[0][0],style2:m[1]?.[0]},brands:S.brands,finish:a.finish,budget:a.budget,store:a.store,scan_depth:S.scan?.depth,scan_lean:S.scan?.lean,face_shape:S.shape,depth:r.d,undertone:r.u,season:r.season,confidence:r.conf,problem:S.adj,
      picks:["foundation","concealer"].flatMap(c=>picks(c).map((g,i)=>({id:g.p.id,category:c,place:i+1})))};
    if(me.key)try{await call("PUT","profile",b);return}catch(e){if(e.status!=401)throw e;me.key=null}
    const k=await call("POST","profile",b);me.key=k.id+"."+k.token;save();
  });
}

/* ---------- matching: only rows from the shade table ---------- */
const CLASH={warm:{warm:0,neutral:.8,olive:.8,cool:2.5},cool:{cool:0,neutral:.8,olive:2,warm:2.5},neutral:{neutral:0,warm:.8,cool:.8,olive:.8},olive:{olive:0,warm:.6,neutral:.8,cool:2.5}};
function picks(cat,b=BUD.indexOf(ans().budget)){
  const r=R(),a=ans(),br=S.brands,cap=CAP[b],wantFin=cat=="foundation"&&FINS.includes(a.finish)?a.finish:null;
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
const dot=(hex,c="")=>`<i class="dot ${c}" style="background:${hex}"></i>`;
const btn=(k,act,alt,dis)=>`<button class="go ${alt?"alt":""}" data-act="${act}" ${dis?"disabled":""}>${t(k)}</button>`;
const link=(k,act)=>`<button class="link" data-act="${act}">${t(k)}</button>`;
const langs=()=>`<div class="langs">${LANGS.map(l=>`<button data-lang="${l}" aria-pressed="${l==lang}">${l.toUpperCase()}</button>`).join("")}</div>`;
const title=p=>`${p.brand} ${p.line}, ${p.code}`,finName=p=>p.finish?`, ${L(FIN[p.finish])}`:"";
const pills=(attr,list,on)=>`<div class="pills">${list.map(([k,n])=>`<button data-${attr}="${k}" aria-pressed="${Array.isArray(on)?on.includes(k):on==k}">${n}</button>`).join("")}</div>`;
const skinHex=()=>{const r=R();return S.scan?.hex||skin(r.d,r.u)};
const inStore=p=>!S.a.store||S.a.store=="both"||p.store==S.a.store;
const brandList=()=>{const b=BUD.indexOf(S.a.budget);return[...new Set(P.filter(p=>p.price<=CAP[b]&&inStore(p)&&/foundation|concealer/.test(p.cat)).map(p=>p.brand))].sort()};
const FEEL=["sweet","calm","strong","free","cool"],TONES={pale:["#f2d5dc","#dfe3f0","#e9efe2","#f4ecd9"],plain:["#ffffff","#d8d0c4","#a89a88","#5d5a58"],rich:["#a3182e","#0e7a5a","#2544a8","#c9972b"],dark:["#17130f","#2c3444","#4a1c2a","#3a3f2c"]};

/* ---------- questions, one per screen ---------- */
const quizQ=k=>Q.find(q=>q[0]==k);
const BASE=["covered","swipe","feel","tones","glam","face","metal","vein","sun","white","flush","hair","eye","found","extra","skin","finish","budget","store","brands"];
const steps=()=>BASE.filter(k=>k!="extra"||S.a.extra||(S.a.fail&&analyze(S.a,null,S.scan).conf<.6)); // the extra question appears only when her answers disagree
const part=k=>BASE.indexOf(k)<5?0:BASE.indexOf(k)<13?1:2;
function bars(){
  const l=steps(),k=l[S.i],n=part(k);
  return`<div class="prog" role="img" aria-label="${t("step",{a:S.i+1,b:l.length})}">${[0,1,2].map(p=>{const g=l.filter(x=>part(x)==p),d=p<n?1:p>n?0:g.indexOf(k)/g.length;return`<div class="${p==n?"on":""}"><span><i style="width:${d*100}%"></i></span>${t("p"+(p+1))}</div>`}).join("")}</div>`;
}
const list=(k,o,on)=>`<div class="opts">${o.map(([id,txt,sw])=>`<button data-ans="${id}" data-k="${k}" aria-pressed="${on==id}">${sw?dot(sw):""}<span>${txt}</span></button>`).join("")}</div>`;
const rows=(k,o,on)=>`<div class="opts tall">${o.map(([id,txt,img,sub])=>`<button data-ans="${id}" data-k="${k}" aria-pressed="${on==id}"><span>${txt}${sub?`<small>${sub}</small>`:""}</span>${pic(img)}</button>`).join("")}</div>`;
const MOOD={metal:"h_bun",vein:"mi2",sun:"bo3",white:"mi1",flush:"m_none",hair:"h_waves",eye:"hello",skin:"f_satin",budget:"k_bag",store:"k_shop",found:"m_soft",extra:"h_layers"}; // the picture above a plain question
const depthRow=(on,attr)=>`<div class="tones">${DEPTH.map((c,i)=>`<button data-${attr}="${i+1}" aria-label="${t("depth")} ${i+1}" aria-pressed="${on==i+1}" style="background:${c}"></button>`).join("")}</div>`;
let faceSay="",deckNow=[];
const ASK={
  covered:a=>[t("q_cov"),rows("covered",[["scarf",t("cov_scarf"),"h_scarf"],["long",t("cov_long"),"ro1"],["open",t("cov_open"),"ro4"]],a.covered)],
  swipe:a=>{deckNow=deck(a.covered);const n=deckNow.filter(k=>k in S.likes).length,k=deckNow[n],nx=deckNow[n+1];
    return[t("sw_h"),`<p>${t("sw_p")}</p><div class="deck">${nx?`<div class="card under">${pic(nx)}</div>`:""}<div class="card" id="card">${pic(k)}<em class="y">${t("yes")}</em><em class="n">${t("no")}</em></div></div>`,`<div class="yn"><button data-like="0" aria-label="${t("no")}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><span>${n+1} / ${deckNow.length}</span><button data-like="1" class="y" aria-label="${t("yes")}"><svg viewBox="0 0 24 24"><path d="M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20z"/></svg></button></div>`]},
  feel:a=>[t("q_feel"),rows("feel",FEEL.map((k,i)=>[k,t("fe_"+k),["ro2","cl3","gl1","bo1","st1"][i]]),a.feel)],
  tones:a=>[t("q_tones"),`<div class="opts sw">${Object.entries(TONES).map(([k,c])=>`<button data-ans="${k}" data-k="tones" aria-pressed="${a.tones==k}"><span class="four">${c.map(x=>`<i style="background:${x}"></i>`).join("")}</span><span>${t("to_"+k)}</span></button>`).join("")}</div>`],
  glam:a=>[t("q_glam"),rows("glam",["none","soft","bold"].map(k=>[k,t("gm_"+k),"m_"+k]),a.glam)],
  face:()=>[t("fc_h"),`<p>${t("fc_p")}</p><div class="frame">${S.scan?"":pic("h_bun")}<i></i><i></i><i></i><i></i></div>${faceSay?`<p class="msg" role="status">${t(faceSay)}</p>`:`<p class="note">${t("sc_tip")}</p>`}<p class="note">${t(FACE_API?"fc_api":"fc_priv")}</p>`,btn("sc_go","camera")+`<label class="go alt">${t("sc_file")}<input type="file" accept="image/*" id="facefile"></label>`+link("sc_skip","noscan")],
  found:a=>[L(quizQ("found")[1]),`<p>${t("fshade")}</p>${depthRow(a.fshade,"tone")}<p style="margin-top:30px">${t("ffail")}</p>${pills("fail",["fits","yellow","pink","light","dark"].map(f=>[f,t(f)]),a.fail)}`,link("nofound","nofound")],
  extra:a=>[L(EXTRA[1]),list("extra",EXTRA[2].map(o=>[o[0],uzfix(o[li()+1]),o[4]]),a.extra)],
  finish:a=>[L(quizQ("finish")[1]),rows("finish",FINS.map((f,i)=>[f,uzfix(quizQ("finish")[2][i][li()+1]),"f_"+f,t("fd_"+f)]),a.finish),`<button class="link" data-ans="any" data-k="finish">${t("any")}</button>`],
  budget:a=>[t("b_h"),list("budget",BUD.map((b,i)=>[b,CAP[i]<1e9?t("b"+(i+1),{x:som(CAP[i])}):t("b3")]),a.budget)],
  brands:()=>[t("br_h"),`<p>${t("br_p")}</p><div class="pills"><button data-brand="" aria-pressed="${!S.brands.length}">${t("br_all")}</button>${brandList().map(b=>`<button data-brand="${b}" aria-pressed="${S.brands.includes(b)}">${b}</button>`).join("")}</div>`,btn("next","finishq")]
};
const plain=k=>{const q=quizQ(k);return[L(q[1]),list(k,q[2].map(o=>[o[0],uzfix(o[li()+1]),o[4]]),S.a[k])]};

/* ---------- screens ---------- */
/* measured points of the welcome portrait, found with the same scanner */
const H={10:[560,419],152:[501,955],54:[347,453],284:[717,494],234:[284,616],454:[716,658],172:[327,816],397:[646,842],50:[371,690],105:[395,520]};
const hello=()=>{const s=load()?.S,ln=(a,b)=>`<path d="M${H[a]}L${H[b]}"/>`,pt=a=>`<circle cx="${H[a][0]}" cy="${H[a][1]}" r="6"/>`;
  return`<section class="hello"><div class="hero"><svg viewBox="0 0 1000 1250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="img/hello.webp" width="1000" height="1250"/><g class="ln">${ln(10,152)+ln(54,284)+ln(234,454)+ln(172,397)}<path d="M716 658L800 700"/><path d="M371 690L190 800"/></g><g class="pt">${[10,152,54,284,234,454,172,397,50].map(pt).join("")}</g></svg><div class="tag a">${t("c_shape")}<b>${L(FACE.oval[0])}</b></div><div class="tag b">${t("c_skin")}<b>${dot("#d9a183")}4 / 10</b></div><header><div><span class="logo">Rangim</span>${langs()}</div></header></div>
  <div class="say"><h1>${two(t("w_h"))}</h1><p>${t("w_p")}</p>${btn("w_go","begin")}${s?.a?.store?link("w_back","resume"):`<small>${t("w_t")}</small>`}</div></section>`};
const wrap=(h,b,f,o={})=>`<section class="q"><header><button class="back" data-act="back" aria-label="${t("back")}"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>${o.bar||`<span class="logo">Rangim</span>`}${langs()}</header><main><h1>${two(h)}</h1>${b}</main>${f?`<footer>${f}</footer>`:""}</section>`;
const V={
hello,
q:()=>{const k=steps()[S.i],[h,b,f]=(ASK[k]||(()=>plain(k)))(S.a);return wrap(h,(MOOD[k]?`<div class="mood">${pic(MOOD[k])}</div>`:"")+b,f,{bar:bars()})},
camera:()=>wrap(t("fc_h"),`<div class="frame live"><video muted playsinline></video><i></i><i></i><i></i><i></i></div><div class="run"><i></i></div><p class="tell" role="status">${t("sc_load")}</p>`,link("sc_skip","noscan"),{bar:bars()}),
got:()=>wrap(t("got_h"),`${shot("shape")}<div class="mine"><span style="background:${S.scan.hex}"></span><div><b>${t("c_skin")} ${S.scan.depth} / 10</b><p>${t("got_p")}</p></div></div>${depthRow(S.scan.depth,"scan")}${S.shape?`<div class="find"><small>${t("c_shape")}</small><h2>${L(FACE[S.shape][0])}</h2><p>${L(FACE[S.shape][1])}</p></div>`:""}`,btn("next","nextq")+link("again","rescan"),{bar:bars()}),
shapes:()=>wrap(t("sh_h"),`<p>${t("sh_p")}</p><div class="forms">${SHAPES.map(s=>`<button data-shape="${s}" aria-pressed="${S.shape==s}">${outline(s)}<b>${L(FACE[s][0])}</b></button>`).join("")}</div>`,link("sh_skip","skipshape"),{bar:S.a.store?"":bars()}),
wait:()=>`<section class="wait"><div class="scanpic">${pic(M()[0][0]+"1")}<i></i></div><h1>${two(t("an_t"))}</h1><ul aria-live="polite">${[1,2,3].map(i=>`<li id="st${i}">${t("an_s"+i)}</li>`).join("")}</ul></section>`,
result,
pay:()=>wrap(t("pay_h"),`<p>${t("anchor",{x:som(WRONG_SHADE_COST)})} ${t("once")}</p><div class="plans">${Object.keys(TIER).map(k=>`<button data-tier="${k}" aria-pressed="${S.tier==k}"><span><b>${TIER[k][0]}</b>${k=="plus"?`<em>${t("bestv")}</em>`:""}</span><strong>${som(PRICE[k])}</strong><ul>${TIER[k][li()+1].map(x=>`<li>${uzfix(x)}</li>`).join("")}</ul></button>`).join("")}</div><p class="note">${t("honest")}</p><p class="note">${t("legal")}</p>`,S.tier?`<button class="go" data-act="topre">${t("cont",{p:TIER[S.tier][0],x:som(PRICE[S.tier])})}</button>`:btn("pick","",0,1)),
order:()=>{const o={p:TIER[S.tier][0],x:som(PRICE[S.tier])},m=t("pre_msg",o),h=t("pre_h",o),tail=`<p class="msg" id="cp" role="status"></p><p>${link("del","ask")}</p>`;
  if(online)return ordered?wrap(h,`<p class="info" role="status">${t("con_ok")}</p>${tail}`,btn("w_back","toresult",1)):wrap(h,`<p>${t("pre_p2")}</p><label class="field">${t("con_l")}<input id="contact" autocomplete="off" maxlength="32" placeholder="${t("con_ph")}"></label>${tail}`,btn("con_go","order"));
  return wrap(h,`<p>${t("pre_p")}</p><p class="info" id="msg">${m}</p>${tail}`,TELEGRAM?`<a class="go" target="_blank" rel="noopener" href="https://t.me/${TELEGRAM}?text=${encodeURIComponent(m)}">${t("pre_go")}</a>`:btn("pre_copy","copy"))}
};

/* ---------- result: four tabs ---------- */
function shot(v){
  if(face)return`<div class="shot ${v=="shades"?"":"flip"}"><canvas id="shot" data-view="${v}" aria-label="${t("vn_"+v)}"></canvas>${v=="makeup"?`<canvas id="bare" aria-hidden="true"></canvas><em>${t("bare")}</em><em class="r">${t("made")}</em><input type="range" id="split" min="0" max="100" value="50" aria-label="${t("slide")}"><u></u>`:""}</div>`;
  return`<div class="shot form">${outline(S.shape||"oval")}</div>`;
}
const look=()=>{const m=SEASON[R().season][3].map(c=>C[c][0]);return{blush:m[0],contour:m[1],lip:m[2]}};
function paintShot(){const c=$("#shot");if(c&&face)paint(c,face,c.dataset.view,{...look(),shape:S.shape||"oval",hex:S.a.budget?picks("foundation").map(g=>g.p.hex):[]});const b=$("#bare");if(b&&face){b.width=face.cv.width;b.height=face.cv.height;b.getContext("2d").drawImage(face.cv,0,0)}}
const locked=()=>`<div class="lock"><h2>${t("lock_h")}</h2><p>${t("lock_p")}</p>${btn("lock_go","topay")}</div>`;
const tintOf=(k,pal)=>k in TINT?pal[TINT[k]]:null;
const mine=st=>{const ok=k=>LOOKS[k][2]||S.a.covered=="open",of=n=>Object.keys(LOOKS).filter(k=>LOOKS[k][n]==st&&ok(k)),l=of(0);return l.length<3?[...l,...of(1).slice(0,3-l.length)]:l}; // photos of a style, never fewer than three
function outfit(st,ids,pal,n){ // a photo of her style and the pieces, colored from her own palette
  const l=S.a.covered=="scarf"?["scarf",...ids]:ids;
  const ph=mine(st);return`<article class="fit">${pic(ph[(n+1)%ph.length])}<div><h3>${t("o"+(n+1))}</h3><ul>${l.map(k=>{const c=tintOf(k,pal);return`<li>${dot(c?C[c][0]:OWNHEX[k]||(S.a.metal=="silver"?"#c2c7cf":"#d9ac4a"))}<span><b>${L(PIECE[k])}</b>${c?`<small>${cn(c)}</small>`:""}</span></li>`}).join("")}</ul></div></article>`;
}
const lead=()=>{const p=mine(M()[0][0]);return p.find(k=>S.likes[k])||p[0]};
const TAB={
style(){const m=M(),s=STYLES[m[0][0]],pal=SEASON[R().season][1],cov=S.a.covered,top=lead(),liked=deck(cov).filter(k=>S.likes[k]);
  return`<div class="lead">${pic(top,L(s.n))}<div><small>${t("is")}</small><h1>${L(s.n)}</h1>${m[1]&&m[1][1]>=12?`<p>${t("withx",{x:L(STYLES[m[1][0]].edge)})}</p>`:""}</div></div>
  <section><p class="big">${L(s.d)}</p><h3>${t("mix")}</h3><dl class="mix">${m.map(([k,p])=>`<div><dt>${L(STYLES[k].n)}</dt><dd>${p}%</dd><i style="width:${p}%"></i></div>`).join("")}</dl></section>
  <section><h2>${two(t("outs_h"))}</h2><p>${t("fits_p")}</p><div class="fits">${s.fit.slice(0,OPEN_REPORTS?3:1).map((f,i)=>outfit(m[0][0],f,pal,i)).join("")}</div></section>
  ${OPEN_REPORTS?`<section><h2>${t("keyp")}</h2><ul class="keys">${s.key.map(k=>`<li>${L(PIECE[k])}</li>`).join("")}</ul><h3>${t("skipit")}</h3><p>${L(s.no)}</p><h3>${t("mkup")}</h3><p>${L(s.mk)} ${L(SEASON[R().season][4])}</p></section>`:locked()}
  ${liked.length?`<section><h2>${two(t("why"))}</h2><div class="liked">${liked.map(k=>pic(k)).join("")}</div></section>`:""}`},
face(){const sh=S.shape;if(!sh)return`<section class="first"><h1>${t("sh_your")}</h1><p>${t("noface")}</p>${btn("sc_go","rescan")}${btn("sh_h","reshape",1)}</section>`;
  const f=FACE[sh],m=S.scan?.m,ft=m&&traits(m),h=SUITS[sh],hr=k=>`<figure>${pic("h_"+k)}<figcaption><b>${L(HAIRN[k][0])}</b>${L(HAIRN[k][1])}</figcaption></figure>`,v=["shape","brows","makeup","shades"];
  const bar=(k,x,lo,hi)=>`<div><dt>${t(k)}</dt><dd>${x.toFixed(2)}</dd><span><i style="left:${clamp((x-lo)/(hi-lo)*100,2,98)}%"></i></span></div>`;
  return`<section class="first"><small>${t("sh_your")}</small><h1>${L(f[0])}</h1><p class="big">${L(f[1])}</p>${shot(face?view:"shape")}${face?pills("view",(OPEN_REPORTS?v:v.slice(0,1)).map(k=>[k,t("v_"+k)]),view)+`<p class="note">${t("vn_"+view)}</p>`:`<p class="note">${t("noface")}</p>${btn("sc_go","rescan",1)}`}${m?`<dl class="meas">${bar("m_len",m.long,1,1.6)+bar("m_fore",m.fore,.7,1)+bar("m_jaw",m.jaw,.65,1)+bar("m_eye",m.set,.7,1.5)}</dl><p class="note">${t("m_note")}</p>`:""}${link("fix","reshape")}</section>
  <section><h2>${two(t(S.a.covered=="scarf"?"scarf_h":"best_hair"))}</h2>${S.a.covered=="scarf"?`<div class="hair one"><figure>${pic("h_scarf")}<figcaption><b>${L(HAIRN[SCARF[sh]][0])}</b>${L(HAIRN[SCARF[sh]][1])}</figcaption></figure></div><h3>${t("best_hair").replace("|"," ")}</h3>`:""}<div class="hair">${h.slice(0,OPEN_REPORTS?3:1).map(hr).join("")}</div>${OPEN_REPORTS?`<div class="less">${pic("h_"+h[3])}<div><small>${t("less")}</small><b>${L(HAIRN[h[3]][0])}</b><p>${L(HAIRN[h[3]][1])}</p></div></div><p><b>${t("hair_c")}.</b> ${L(SEASON[R().season][5])}</p>`:""}</section>
  ${OPEN_REPORTS?`<section><h2>${t("tip_h")}</h2><dl class="tips">${[["brow",f[2]],["blushp",f[3]],["contp",f[4]],...(ft?[["eyes",FEAT.set[ft.set],FEAT.lift[ft.lift]],["lipsp",FEAT.lips[ft.lips]]]:[])].map(([k,...x])=>`<div><dt>${t(k)}</dt><dd>${x.map(L).join(" ")}</dd></div>`).join("")}</dl></section>`:locked()}`},
tone(){const r=R(),mine=skinHex(),s=SEASON[r.season],open=OPEN_REPORTS;
  const row=cat=>`<h3>${t(WORD[cat])}</h3>`+picks(cat).map(({p,why,far},i)=>`<article class="shade"><div class="pair"><span style="background:${mine}">${t("you")}</span><span style="background:${p.hex}">${open?p.code:""}</span></div><div class="inf"><small>${t(i?"test":"best")}</small>${open?`<b>${title(p)}</b>`:`<b class="blur" aria-hidden="true">xxxxxxxx xxxx 000</b>`}<span>${som(p.price)}, ${storeName(p.store)}${finName(p)}</span>${why?`<small>${whyText(why,p)}</small>`:""}${far?`<small class="warn">${t("far")}</small>`:""}${open?`<a href="${p.url}" target="_blank" rel="noopener">${t("shop")}</a>`:""}</div></article>`).join("");
  return`<section class="first"><h1>${two(t("t_h"))}</h1><p>${t("t_p")}</p><div class="set"><b>${t("finish")}</b>${pills("set",[...FINS.map((f,i)=>[f,uzfix(quizQ("finish")[2][i][li()+1])]),["any",t("any")]].map(([k,n])=>["finish:"+k,n]),"finish:"+S.a.finish)}<b>${t("budget")}</b>${pills("set",BUD.map((b,i)=>["budget:"+b,CAP[i]<1e9?t("b"+(i+1),{x:som(CAP[i])}):t("b3")]),"budget:"+S.a.budget)}<details><summary>${t("brands")}: ${S.brands.length?S.brands.join(", "):t("br_all")}</summary>${pills("brand",[["",t("br_all")],...brandList().map(b=>[b,b])],S.brands.length?S.brands:[""])}</details></div>
  ${row("foundation")}${row("concealer")}<p class="info">${t("jaw")}</p>${open?`<h3>${t("re_q")}</h3>${S.adj?`<p>${t("re_d")}</p>`:`<p>${t("re_p")}</p>${pills("adj",["light","dark","yellow","pink"].map(x=>[x,t(x)]),"")}`}`:""}<p class="note">${t("src")}</p></section>
  ${open?`<section><h2>${t("mk")}</h2><div class="mk">${s[3].map((c,i)=>{const p=makeup(MAKEUP[i]);return`<article><span style="background:${C[c][0]}"></span><div><b>${t(WORD[MAKEUP[i]])}, ${cn(c)}</b>${p?`<small>${title(p)}, ${som(p.price)}</small><a href="${p.url}" target="_blank" rel="noopener">${t("shop")}</a>`:`<small>${t("noprod")}</small>`}</div></article>`}).join("")}</div></section>`:locked()}`},
color(){const r=R(),s=SEASON[r.season],pal=(l,c="")=>`<div class="pal ${c}">${l.map(k=>`<figure><span style="background:${C[k][0]}"></span><figcaption>${cn(k)}</figcaption></figure>`).join("")}</div>`;
  return`<section class="first"><small>${t("c_h")}</small><h1>${L(s[0])}</h1><dl class="fact"><div><dt>${t("undertone")}</dt><dd>${L(UT[r.u])}</dd></div><div><dt>${t("depth")}</dt><dd>${r.d} / 10</dd></div><div><dt>${t("conf")}</dt><dd>${Math.round(r.conf*100)}%</dd></div></dl><p>${t("c_p")}</p>${pal(s[1])}<h3>${t("avoid")}</h3>${pal(s[2],"sm")}</section>
  <section><h2>${t("outfit")}</h2><p>${t("outfit_p")}</p><div class="outs">${["white","black","ivory","camel","mustard","orange","terracotta","burgundy","fuchsia","rose","lavender","royal","navy","teal","emerald","olive","sage","silver"].map(k=>`<button data-out="${k}" aria-label="${cn(k)}" aria-pressed="${S.out==k}" style="background:${C[k][0]}"></button>`).join("")}</div>${S.out?`<p class="info" role="status"><b>${cn(S.out)}.</b> ${s[1].includes(S.out)?t("o_y"):s[2].includes(S.out)?t("o_n",{c:cn(s[1][0])}):t("o_m")}</p>`:""}</section>`}
};
function result(){
  return`<section class="res"><header><button class="logo" data-act="home">Rangim</button>${langs()}</header><div class="body">${TAB[S.tab]()}<section class="end">${S.tab=="style"?btn("share","share"):""}<p class="note">${FACE_API?"":t("demo")} ${t("conf_n")}</p><p>${link("again_all","restart")} ${link("del","ask")}</p></section></div><nav>${["style","face","tone","color"].map(k=>`<button data-tab="${k}" aria-current="${S.tab==k}">${ICON[k]}${t("t_"+k)}</button>`).join("")}</nav></section>`;
}
const ICON=Object.fromEntries(Object.entries({style:"M9 4l3 2 3-2 5 3-2 4-2-1v10H8V10l-2 1-2-4z",face:"M12 3c4.200 0 6.500 3 6.500 7.500S15.500 21 12 21s-6.500-6-6.500-10.500S7.800 3 12 3zM9 11h.01M15 11h.01M10 15.500q2 1.200 4 0",tone:"M9 9h6v12H9zM10 9V6l4-3v6",color:"M12 3a9 9 0 1 0 0 18c1.500 0 1.800-1 1.300-2-.6-1.300.2-2.500 1.700-2.500h2A4 4 0 0 0 21 12.500C21 7 17 3 12 3zM8 11h.01M11 7.500h.01M15.500 8.500h.01"}).map(([k,d])=>[k,`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`]));

/* ---------- moving between screens ---------- */
function draw(top){
  document.documentElement.lang=lang;
  if(S.v=="got"&&!S.scan)S.v="q";if(!V[S.v])S.v="hello";
  const k=S.v=="q"?steps()[S.i]:"",side=S.v=="result"?lead():S.v=="q"&&part(k)==0?"cl3":"hello";
  app.innerHTML=`<aside>${S.v=="hello"?"":pic(side)}</aside><div class="phone v-${S.v}">${V[S.v]()}</div>`;app.className=S.v=="hello"?"first":"";
  document.documentElement.style.setProperty("--skin",S.scan?.hex||"#d9a183");
  paintShot();if(k=="swipe")drag();if(top)scrollTo({top:0,behavior:"instant"});
  if(tg)S.v=="hello"?tg.BackButton.hide():tg.BackButton.show();
}
const push=()=>{try{history.pushState({v:S.v,i:S.i,tab:S.tab},"")}catch{}};
function go(v,quiet){
  clearTimeout(timer);if(v!="camera"&&scanning){scanning="";Scan.stop()}
  if(v=="camera"&&quiet)v="q"; // going back never turns the camera on by itself
  S.v=v;if(!quiet)push();if(v!="hello"&&v!="camera")save();draw(1);
  if(v=="wait"){store().catch(()=>{});tick(1)}if(v=="camera")camera();
}
addEventListener("popstate",e=>{const s=e.state;if(!s)return go("hello",1);S.i=s.i;S.tab=s.tab||"style";go(s.v=="wait"?"q":s.v,1)});
function tick(i){const e=document.getElementById("st"+i),p=document.getElementById("st"+(i-1));if(p)p.className="ok";if(!e){timer=setTimeout(()=>{S.tab="style";go("result")},300);return}e.className="on";timer=setTimeout(()=>tick(i+1),750)}
function next(){const l=steps();if(S.i>=l.length-1)return go("wait");S.i++;go("q")}
function wipeLocal(){Scan.stop();face=null;scanning=faceSay="";ordered=false;view="shape";S=fresh()}

/* ---------- swiping outfits ---------- */
function like(v){
  if(busy)return;const k=deckNow.find(x=>!(x in S.likes)),c=$("#card");if(!k)return;busy=true;c.style.transition="transform .22s ease-in,opacity .22s";c.classList.add(v?"yes":"nope");c.style.transform=`translateX(${v?120:-120}%) rotate(${v?14:-14}deg)`;c.style.opacity=0;
  setTimeout(()=>{busy=false;S.likes[k]=v;save();deckNow.every(x=>x in S.likes)?next():draw()},matchMedia("(prefers-reduced-motion:reduce)").matches?0:200);
}
function drag(){
  const c=$("#card");if(!c)return;let x0=null,dx=0;
  c.onpointerdown=e=>{x0=e.clientX;c.setPointerCapture(e.pointerId);c.style.transition="none"};
  c.onpointermove=e=>{if(x0==null)return;dx=e.clientX-x0;c.style.transform=`translateX(${dx}px) rotate(${dx/22}deg)`;c.classList.toggle("yes",dx>30);c.classList.toggle("nope",dx<-30)};
  c.onpointerup=c.onpointercancel=()=>{if(x0==null)return;x0=null;if(Math.abs(dx)>80)like(dx>0?1:0);else{c.style.transition="transform .2s";c.style.transform="";c.classList.remove("yes","nope")}dx=0};
}

/* ---------- scan ---------- */
let scanning="";
/* Your own service later. It gets {image:"data:image/jpeg;base64,..."} and answers any of {depth:1-10,lean:-1|0|1,hex:"#rrggbb",shape:"oval"}.
   Whatever it leaves out, or if it fails, stays as measured on the phone. */
async function ask(r){
  if(!FACE_API||!r.face)return r;
  try{const j=await(await fetch(FACE_API,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({image:r.face.cv.toDataURL("image/jpeg",.88)}),signal:AbortSignal.timeout(20000)})).json(),o={...r};
    if(Number.isInteger(j.depth)&&j.depth>0&&j.depth<11)o.depth=j.depth;if([-1,0,1].includes(j.lean))o.lean=j.lean;if(/^#[0-9a-f]{6}$/i.test(j.hex))o.hex=j.hex;if(SHAPES.includes(j.shape))o.shape=j.shape;return o}catch{return r}
}
async function took(r){const me=S;r=await ask(r);if(S!=me)return;face=r.face&&cropFace(r.face);S.scan={depth:r.depth,lean:r.lean,hex:r.hex,m:r.m};S.shape=r.shape||shapeOf(r.m);faceSay="";view="shape";if(S.a.store)store().catch(()=>{});go("got")}
async function camera(){
  const me=scanning={},v=$(".live video"),say=$(".tell"),bar=$(".run i");let last="";
  try{const r=await Scan.live(v,(s,p)=>{if(scanning!=me)return;bar.style.width=Math.min(100,p*100)+"%";if(s!=last){last=s;say.textContent=t("sc_"+s)}});
    if(scanning==me){scanning="";took(r)}
  }catch(e){if(scanning!=me)return;scanning="";faceSay=/NotAllowed|NotFound|NotReadable|Overconstrained|Security/.test(e.name)||e.message=="nocamera"?"sc_nocam":"sc_err";go("q",1)}
}
async function photo(file){
  faceSay="sc_load";draw();const me=S;let r;try{r=await Scan.photo(file)}catch{r={say:"err"}}
  if(S!=me||S.v!="q")return;if(r.say){faceSay="sc_"+r.say;draw()}else took(r);
}

/* ---------- share card: her style photo, name and colors ---------- */
async function share(){
  const m=M(),s=STYLES[m[0][0]],r=R(),c=document.createElement("canvas"),x=c.getContext("2d"),im=new Image();c.width=1080;c.height=1620;im.src=$(".lead img").src;
  try{await Promise.all([im.decode(),document.fonts.load('300 90px "Onest"',"Aя"),document.fonts.load('400 34px "Onest"',"Aя")])}catch{}
  x.fillStyle="#fff";x.fillRect(0,0,1080,1620);if(im.naturalWidth){const h=1150,k=Math.max(1080/im.naturalWidth,h/im.naturalHeight),w=1080/k,hh=h/k;x.drawImage(im,(im.naturalWidth-w)/2,0,w,hh,0,0,1080,h)}
  x.fillStyle="#35202a";x.textBaseline="top";const fit=(q,y,z,f)=>{do{x.font="300 "+z+"px "+f;z-=4}while(x.measureText(q).width>960);x.fillText(q,60,y)};
  fit(L(s.n),1200,96,'"Onest",sans-serif');x.fillStyle="#b9667d";if(m[1]&&m[1][1]>=12)fit(t("withx",{x:L(STYLES[m[1][0]].edge)}),1320,38,'"Onest",sans-serif');
  SEASON[r.season][1].forEach((k,i)=>{x.fillStyle=C[k][0];x.fillRect(60+i*110,1420,100,100)});x.fillStyle="#35202a";x.textAlign="right";x.font='300 44px "Onest",sans-serif';x.fillText("Rangim",1020,1450);
  dlg.innerHTML=`<img alt="${L(s.n)}" src="${c.toDataURL("image/jpeg",.9)}"><p class="note">${t("hold")}</p>${btn("close","close")}`;dlg.showModal();
}
const say=k=>{const e=document.getElementById("cp");if(e)e.textContent=k?t(k):""};
const preload=()=>[...Object.values(MOOD),...deck("open"),...deck("long"),"h_scarf","m_none","m_soft","m_bold","f_matte","f_satin","f_dewy"].forEach(n=>{new Image().src=`img/${n}.webp`}); // so no question opens with an empty picture
const ACT={
  home(){go("hello")},begin(){preload();const key=S.key||load()?.S?.key;wipeLocal();S.key=key||null;go("q")},
  resume(){const d=load();if(d){S={...fresh(),...d.S};S.tab="style";go("result")}},
  restart(){ACT.begin()},back(){history.length>1?history.back():go("hello",1)},
  noscan(){S.scan=null;face=null;faceSay="";go("shapes")},skipshape(){S.shape=null;S.a.store?go("result"):next()},
  rescan(){faceSay="";S.i=steps().indexOf("face");go("q")},reshape(){go("shapes")},
  nextq(){S.a.store&&S.a.finish?(S.tab="face",go("result")):next()},finishq(){go("wait")},
  nofound(){delete S.a.fshade;S.a.fail="none";next()},
  topay(){go("pay")},topre(){go("order")},toresult(){go("result")},camera(){go("camera")},
  close(){dlg.close()},share,
  async copy(){let k="copied";try{await navigator.clipboard.writeText(document.getElementById("msg").textContent)}catch{k="nocopy"}say(k)},
  async order(){const b=$("[data-act=order]"),c=document.getElementById("contact").value.trim();b.disabled=true;say("");try{if(!S.key)await store();await call("POST","preorder",{tier:S.tier,contact:c});ordered=true;draw(1)}catch(e){b.disabled=false;say(e.message=="bad_contact"?"con_bad":"con_err")}},
  ask(){dlg.innerHTML=`<p>${t("del_q")}</p><p class="msg" id="cp" role="status"></p>${btn("del_y","wipe")}${link("del_n","close")}`;dlg.showModal()},
  async wipe(){ // the server copy goes first; if that fails she is told, and nothing is forgotten locally
    const k=S.key||load()?.S?.key;if(online&&k){S.key=k;try{await saving.catch(()=>{});await call("DELETE","profile")}catch(e){if(e.status!=401)return say("del_err")}}
    dlg.close();wipeLocal();try{localStorage.removeItem("rangim2");localStorage.removeItem("rangim")}catch{}go("hello")}
};
const keep=f=>{const y=scrollY,o=$("details")?.open;f();if(o&&$("details"))$("details").open=true;scrollTo({top:y,behavior:"instant"})};
const changed=()=>{save();store().catch(()=>{});keep(()=>draw())};
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.act)ACT[d.act]();
  else if(d.lang){lang=d.lang;clearTimeout(timer);if(S.v!="hello")save();if(S.v=="camera")return go("q",1);keep(()=>draw());if(S.v=="wait")tick(1)}
  else if(d.like)like(+d.like);
  else if(d.ans){if(d.k=="covered"&&S.a.covered!=d.ans)S.likes={};S.a[d.k]=d.ans;if(d.k=="store"||d.k=="budget")S.brands=S.brands.filter(x=>S.a.budget&&S.a.store?brandList().includes(x):1);next()}
  else if(d.tone||d.fail){if(S.a.fail=="none")delete S.a.fail;if(d.tone)S.a.fshade=+d.tone;else S.a.fail=d.fail;S.a.fshade&&S.a.fail?next():keep(()=>draw())}
  else if(d.scan){S.scan.depth=+d.scan;S.scan.hex=DEPTH[d.scan-1];save();keep(()=>draw())}
  else if(d.shape){S.shape=d.shape;if(S.a.store){store().catch(()=>{});S.tab="face";go("result")}else next()}
  else if(d.tab){S.tab=d.tab;go("result")}
  else if(d.view){view=d.view;keep(()=>draw())}
  else if(d.set){const[k,v]=d.set.split(":");S.a[k]=v;S.brands=S.brands.filter(x=>brandList().includes(x));changed()}
  else if("brand" in d){S.brands=!d.brand?[]:S.brands.includes(d.brand)?S.brands.filter(x=>x!=d.brand):[...S.brands,d.brand];S.v=="result"?changed():(save(),keep(()=>draw()))}
  else if(d.tier){S.tier=d.tier;ordered=false;save();keep(()=>draw())}
  else if(d.adj){S.adj=d.adj;changed()}
  else if(d.out){S.out=d.out;keep(()=>draw())}
});
addEventListener("keydown",e=>{if($("#card")&&/^Arrow(Left|Right)$/.test(e.key))like(e.key=="ArrowRight"?1:0)});
document.addEventListener("change",e=>{if(e.target.id=="facefile"&&e.target.files[0])photo(e.target.files[0])});
document.addEventListener("input",e=>{if(e.target.id=="split")e.target.parentNode.style.setProperty("--x",e.target.value+"%")});
addEventListener("pagehide",()=>Scan.stop());
/* ---------- inside Telegram the same site opens as a mini-app ---------- */
if(/tgWebApp/.test(location.hash)||window.TelegramWebviewProxy){
  const s=document.createElement("script");s.src="https://telegram.org/js/telegram-web-app.js";
  s.onload=()=>{tg=window.Telegram?.WebApp;if(!tg)return;tg.ready();tg.expand();
    const l=tg.initDataUnsafe?.user?.language_code;if(!load()&&LANGS.includes(l))lang=l;
    tg.BackButton.onClick(()=>history.back());draw()};
  document.head.append(s);
}
window.claude?.hot?.snapshot?.(()=>({S,lang}));
const boot=d=>{const l=load();if(l?.lang)lang=l.lang;if(d?.S?.likes){S={...fresh(),...d.S};lang=d.lang}if(S.v=="camera"||S.v=="wait")S.v="q";try{history.replaceState({v:S.v,i:S.i,tab:S.tab},"")}catch{}draw();connect()};
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data);
}
