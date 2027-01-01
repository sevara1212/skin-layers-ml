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

const fresh=()=>({v:"hello",i:0,a:{finish:"satin",budget:"middle",store:"both"},scan:null,shape:null,brands:[],tier:null,adj:null,tab:"face",part:"face",look:"day",lip:null,out:null,scarf:false,done:false,sample:false,key:null});
let S=fresh(),lang="uz",face=null,timer=0,tg=null,online=false,ordered=false,eye=null; // face: her picture, eye: the viewer that shows it
const li=()=>LANGS.indexOf(lang),L=a=>uzfix(a[li()]);
const uzfix=s=>lang=="uz"?s.replace(/([oOgG])'/g,"$1‘").replace(/'/g,"’"):s;
const t=(k,o={})=>{let s=T[k][li()];for(const x in o)s=s.replace("{"+x+"}",o[x]);return uzfix(s)};
const two=s=>{const[a,b]=s.split("|");return b?`${a} <span class="tw">${b}</span>`:s}; // two-tone headline
const pickL=L,cn=k=>uzfix(C[k][li()+1]);
const som=n=>uzfix(String(n).replace(/\B(?=(\d{3})+$)/g,lang=="en"?",":"\u00a0")+"\u00a0"+["so'm","сум","so'm"][li()]);
const ans=()=>S.a,R=()=>analyze(S.a,S.adj,S.scan);
const app=document.getElementById("app"),dlg=document.getElementById("dlg"),$=q=>document.querySelector(q);
const storeName=s=>s=="bloom"?"Bloom":"M\u00a0Cosmetic",pic=(n,alt="",c="")=>`<img src="img/${n}.webp" alt="${alt}" class="${c}" loading="lazy" draggable="false">`;

/* ---------- saved on this device: answers and result, never a picture ---------- */
const save=()=>{try{localStorage.rangim3=JSON.stringify({S:S.sample?load()?.S:S,lang})}catch{}}; // the example never replaces her own result
const load=()=>{try{return JSON.parse(localStorage.rangim3||"null")}catch{return null}};

/* ---------- database: used when the site runs on its own server, skipped otherwise ---------- */
const call=(way,path,body)=>fetch("api/"+path,{method:way,headers:{...(body?{"content-type":"application/json"}:{}),...(S.key?{authorization:"Bearer "+S.key}:{})},body:body&&JSON.stringify(body)}).then(async r=>{const j=await r.json();if(!r.ok)throw Object.assign(Error(j.error),{status:r.status});return j});
async function connect(){
  if(!/^http/.test(location.protocol)||window.claude)return;
  try{const rows=tidy(await call("GET","products"));if(!rows.length)return;P=rows;online=true;if(S.v=="result")panel()}catch{}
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
const btn=(k,act,alt,dis)=>`<button class="go ${alt?"alt":""}" data-act="${act}" ${dis?"disabled":""}>${t(k)}</button>`;
const link=(k,act)=>`<button class="link" data-act="${act}">${t(k)}</button>`;
const langs=()=>`<div class="langs">${LANGS.map(l=>`<button data-lang="${l}" aria-pressed="${l==lang}">${l.toUpperCase()}</button>`).join("")}</div>`;
const title=p=>`${p.brand} ${p.line}, ${p.code}`,finName=p=>p.finish?`, ${L(FIN[p.finish])}`:"";
const pills=(attr,list,on,c="")=>`<div class="pills ${c}">${list.map(([k,n,sw])=>`<button data-${attr}="${k}" aria-pressed="${Array.isArray(on)?on.includes(k):on==k}">${sw?`<i style="background:${sw}"></i>`:""}${n}</button>`).join("")}</div>`;
const inStore=p=>S.a.store=="both"||p.store==S.a.store;
const brandList=()=>{const b=BUD.indexOf(S.a.budget);return[...new Set(P.filter(p=>p.price<=CAP[b]&&inStore(p)&&/foundation|concealer/.test(p.cat)).map(p=>p.brand))].sort()};
const quizQ=k=>Q.find(q=>q[0]==k),optsOf=k=>quizQ(k)[2].map(o=>[o[0],uzfix(o[li()+1]),o[4]]);
const depthRow=(on,attr)=>`<div class="tones">${DEPTH.map((c,i)=>`<button data-${attr}="${i+1}" aria-label="${t("depth")} ${i+1}" aria-pressed="${on==i+1}" style="background:${c}"></button>`).join("")}</div>`;
const backBtn=()=>`<button class="back" data-act="back" aria-label="${t("back")}"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>`;
const finList=()=>[...FINS.map((f,i)=>["finish:"+f,uzfix(quizQ("finish")[2][i][li()+1])]),["finish:any",t("any")]],budList=()=>BUD.map((b,i)=>["budget:"+b,CAP[i]<1e9?t("b"+(i+1),{x:som(CAP[i])}):t("b3")]),stoList=()=>optsOf("store").map(([k,n])=>["store:"+k,n]);
const prefs=()=>[["finish",finList()],["budget",budList()],["stores",stoList()]].map(([k,l])=>`<b class="lab">${t(k)}</b>${pills("set",l,[k=="stores"?"store:"+S.a.store:k+":"+S.a[k]])}`).join("");

/* ---------- her face, or the example ---------- */
const sampleFace=async()=>{const im=new Image();im.src="img/face.webp";await im.decode();const cv=document.createElement("canvas");cv.width=im.naturalWidth;cv.height=im.naturalHeight;cv.getContext("2d").drawImage(im,0,0);const p=[];for(let i=0;i<SAMPLE.p.length;i+=2)p.push({x:SAMPLE.p[i],y:SAMPLE.p[i+1]});const sc=document.createElement("canvas");sc.width=640;sc.height=800;sc.getContext("2d").drawImage(cv,0,0,640,800);return{cv,p,small:{cv:sc,p}}};
let sam=null;const getSample=()=>sam||(sam=sampleFace().catch(e=>{sam=null;throw e}));
const LIPS={cool:["rose","rnude","berry","burgundy","fuchsia"],warm:["nude","softpeach","coral","brick","terracotta"]};
const temp=()=>/summer|winter/.test(R().season)?"cool":"warm",lipNow=()=>S.lip&&LIPS[temp()].includes(S.lip)?S.lip:LIPS[temp()].includes(SEASON[R().season][3][2])?SEASON[R().season][3][2]:LIPS[temp()][0];
const look=()=>{const m=SEASON[R().season][3].map(c=>C[c][0]);return{mode:"makeup",split:.5,look:S.look,blush:m[0],contour:temp()=="cool"?"#a88a7c":"#b08a6c",lip:C[lipNow()][0],eye:m[3]=="#3b4a66"?"#8d6a57":m[3]}};
const label=x=>/^[a-z]/.test(x)?t(x):x;
function showFace(v,o){ // points the viewer at whatever the page is about
  const b={m:S.scan.m,shape:S.shape,label};
  if(o)return v.show(o.part,{...b,...o});
  if(S.tab=="face")v.show(S.part,b);
  if(S.tab=="makeup")v.show("makeup",{...b,...look()});
  if(S.tab=="shades")v.show("shades",{...b,mode:"shades",hex:picks("foundation").map(g=>g.p.hex)});
  if(S.tab=="color")v.show("color",{...b,mode:"drape",hex:C[S.out||SEASON[R().season][1][0]][0]});
}

/* ---------- questions: one small sheet over her own picture ---------- */
const steps=()=>["tone","vein","metal","sun","looks","found",...(S.a.extra||(S.a.fail&&analyze(S.a,null,S.scan).conf<.6)?["extra"]:[]),"prefs"]; // the extra question appears only when her answers disagree
const list=(k,o)=>`<div class="opts">${o.map(([id,txt,sw])=>`<button data-ans="${id}" data-k="${k}" aria-pressed="${S.a[k]==id}">${sw?`<i style="background:${sw}"></i>`:""}<span>${txt}</span></button>`).join("")}</div>`;
const ASK={
  tone:()=>[t("q_tone"),`<p>${t("q_tone_p")}</p><div class="mine"><i style="background:${DEPTH[S.scan.depth-1]}"></i><b>${S.scan.depth}<small> / 10</small></b></div>${depthRow(S.scan.depth,"scan")}${btn("yes","next")}`],
  looks:()=>[t("q_looks"),`<b class="lab">${t("hairq")}</b>${pills("pick",optsOf("hair").map(([k,...x])=>["hair:"+k,...x]),"hair:"+S.a.hair)}<b class="lab">${t("eyeq")}</b>${pills("pick",optsOf("eye").map(([k,...x])=>["eye:"+k,...x]),"eye:"+S.a.eye)}${S.a.hair&&S.a.eye?btn("next","next"):""}`],
  found:()=>[L(quizQ("found")[1]),`<p>${t("fshade")}</p>${depthRow(S.a.fshade,"tone")}<b class="lab">${t("ffail")}</b>${pills("fail",["fits","yellow","pink","light","dark"].map(f=>[f,t(f)]),S.a.fail)}${link("nofound","nofound")}`],
  extra:()=>[L(EXTRA[1]),list("extra",EXTRA[2].map(o=>[o[0],uzfix(o[li()+1]),o[4]]))],
  prefs:()=>[t("q_prefs"),prefs()+btn("show","finish")]
};
function sheet(){const l=steps(),k=l[S.i],[h,b]=ASK[k]?ASK[k]():[L(quizQ(k)[1]),list(k,optsOf(k))];return`<div class="bars" role="img" aria-label="${t("step",{a:S.i+1,b:l.length})}">${l.map((_,i)=>`<i class="${i<=S.i?"on":""}"></i>`).join("")}</div><h1>${two(h)}</h1>${b}`}
const Q_AT={tone:"skin",vein:"face",metal:"face",sun:"skin",looks:"eyes",found:"skin",extra:"hair",prefs:"hair"};

/* ---------- screens ---------- */
let note="";
const nav=(end,jump=[])=>`<header class="nav"><button class="logo" data-act="home">Rangim</button>${jump.length?`<nav>${jump.map(k=>`<button data-jump="${k}">${t("n_"+k)}</button>`).join("")}</nav>`:""}${langs()}${end||""}</header>`;
const PARTS=["face","eyes","brows","cheeks","lips","skin","hair"];
/* ---------- home: the four cards under the tabs ---------- */
const GRID=["face","makeup","hair","color"],tag=k=>`<span class="tag">${t(k)}</span>`;
const CARDS={
  face:()=>["face","eyes","brows","lips"].map(k=>[t("p_"+k),demoTip(k),{part:k}]),
  makeup:()=>{const f=FACE[SAMPLE.shape],ft=traits(SAMPLE.m),d=SHOW2("day"),e=SHOW2("evening");return[[t("blush"),L(f[3]),{...e,part:"cheeks",split:0}],[t("eye"),L(FEAT.set[ft.set]),{...e,part:"eyes",split:0,bare:1}],[t("lip"),L(FEAT.lips[ft.lips]),{...e,part:"lips",split:0,bare:1}],[t("found"),t("sh_p"),{part:"shades",mode:"shades",hex:SHADE2()}]]},
  hair:()=>[...SUITS[SAMPLE.shape].slice(0,3),SCARF[SAMPLE.shape]].map(k=>[L(HAIRN[k][0]),L(HAIRN[k][1]),/^scarf/.test(k)?"h_scarf":"h_"+k]),
  color:()=>["terracotta","sage","teal","camel"].map(k=>[cn(k),t("o_y"),{part:"color",mode:"drape",hex:C[k][0]}])
};
const cards=k=>CARDS[k]().map(([h,p,x],i)=>`<article><h3>${h}</h3><p>${p}</p>${typeof x=="string"?pic(x):`<div class="view" data-card="${i}"></div>`}</article>`).join("");
const SHADE2=()=>{const r={d:SAMPLE.depth,u:"neutral"};return P.filter(p=>p.cat=="foundation"&&p.u==r.u).sort((a,b)=>Math.abs(a.d-r.d)-Math.abs(b.d-r.d)).slice(0,2).map(p=>p.hex)};
const fillCards=(k,f)=>CARDS[k]().forEach(([,,x],i)=>{const e=$(`[data-card="${i}"]`);if(e&&typeof x=="object"){const v=Viewer(e,f.small);v.show(x.part,{m:SAMPLE.m,shape:SAMPLE.shape,label,...x});if(x.bare)e.querySelector("svg").innerHTML=e.querySelector(".tags").innerHTML=""}});
const V={
hello:()=>`<section class="hero"><img src="img/face.webp" alt=""><div class="veil"></div>${nav(`<button class="mini" data-act="scan">${t("w_go2")}</button>`,["why","how","faq"])}
  <div class="say"><p class="over1">${t("w_top")}</p><h1>${two(t("w_h"))}</h1><p>${t("w_p")}</p><div class="two">${load()?.S?.done?btn("w_back","resume"):btn("w_go","scan")}<button class="go glass" data-act="sample">${t("w_sam")}</button></div><ul class="facts">${[1,2,3].map(i=>`<li><b>${t("f"+i)}</b>${t("f"+i+"p")}</li>`).join("")}</ul></div></section>
  <div class="rails">
  <section class="row new" id="why"><div class="txt">${tag("g_new")}<h2>${two(t("l2_h"))}</h2><p>${t("l2_p")}</p><ol class="br">${[1,2,3,4,5].map(i=>`<li>${t("w"+i)}</li>`).join("")}</ol></div><div class="duo"><div class="view cmp" data-cmp="day"></div><div class="view cmp" data-cmp="evening"></div></div></section>
  <section class="row"><h2 class="big">${two(t("st_h"))}</h2>${pills("grid",GRID.map(k=>[k,t("g_"+k)]),"face","bar")}<div class="four" id="four">${cards("face")}</div></section>
  <section class="row mid" id="how">${tag("g_way")}<h2>${two(t("way_h"))}</h2><p>${t("way_p")}</p>${["old","new"].map(w=>`<div class="way ${w}"><h3>${t("way_"+w)}</h3><ol>${[1,2,3,4,5].map(i=>`<li><small>${t("way_s",{n:i})}</small>${t(w+i)}</li>`).join("")}</ol></div>`).join("")}</section>
  <section class="row mid all">${tag("g_all")}<h2>${two(t("all_h"))}</h2><p>${t("l1_p")}</p><div class="view" id="v1"></div>${pills("demo",PARTS.slice(0,5).map(k=>[k,t("p_"+k)]),"eyes","bar")}<p class="tip" id="demotip">${demoTip("eyes")}</p></section>
  <section class="row mid">${tag("g_plan")}<h2>${two(t("plan_h"))}</h2><p>${t("once")} ${t("legal")}</p><div class="three">${Object.keys(TIER).map(k=>`<article class="${k=="plus"?"best":""}"><h3>${TIER[k][0]}${k=="plus"?`<em>${t("bestv")}</em>`:""}</h3><strong>${som(PRICE[k])}</strong><ul>${TIER[k][li()+1].map(x=>`<li>${uzfix(x)}</li>`).join("")}</ul></article>`).join("")}</div></section>
  <section class="row faq" id="faq"><div class="txt">${tag("g_faq")}<h2>${two(t("faq_h"))}</h2></div><div>${[1,2,3,4,5].map(i=>`<details><summary>${t("a"+i)}</summary><p>${t("a"+i+"p")}</p></details>`).join("")}</div></section>
  </div>
  <section class="last"><h2>${two(t("l4_h"))}</h2><p>${t("l4_p")}</p>${btn("w_go","scan")}<small>${t("foot")}</small></section>`,
scan:()=>`<section class="dark"><header class="nav">${backBtn()}${langs()}</header><div class="cam"><div class="oval">${pic("face")}</div></div><div class="low"><h1>${two(t("sc_h"))}</h1>${note?`<p class="msg" role="status">${t(note)}</p>`:`<ul class="tips">${[1,2,3].map(i=>`<li>${t("sc_t"+i)}</li>`).join("")}</ul>`}<div class="two">${btn("sc_go","camera")}<label class="go glass">${t("sc_file")}<input type="file" accept="image/*" id="facefile"></label></div><p class="note">${t(FACE_API?"fc_api":"fc_priv")}</p></div></section>`,
camera:()=>`<section class="dark live"><header class="nav">${backBtn()}</header><div class="cam"><div class="oval"><video muted playsinline></video></div><svg class="ring" viewBox="0 0 100 132" aria-hidden="true"><ellipse cx="50" cy="66" rx="48.500" ry="64.500"/><ellipse class="on" pathLength="1" cx="50" cy="66" rx="48.500" ry="64.500"/></svg></div><div class="low"><p class="tell" role="status">${t("sc_load")}</p><p class="note">${t(FACE_API?"fc_api":"fc_priv")}</p></div></section>`,
map:()=>`<section class="dark map"><canvas id="map"></canvas><div class="low"><h1>${two(t("mp_h"))}</h1><ul class="read" aria-live="polite"></ul></div></section>`,
q:()=>`<section class="ask"><div class="view" id="eye"></div><header class="nav">${backBtn()}${langs()}</header><main class="sheet">${sheet()}</main></section>`,
result:()=>`<section class="rep"><div class="top"><div class="view" id="eye"></div><header class="nav"><button class="logo" data-act="home">Rangim</button>${S.sample?`<em>${t("sam")}</em>`:""}${langs()}</header><div class="over" id="over"></div></div><main id="panel"></main><nav class="tabs">${["face","makeup","shades","color"].map(k=>`<button data-tab="${k}">${t("t_"+k)}</button>`).join("")}</nav></section>`,
pay:()=>plain(t("pay_h"),`<p>${t("anchor",{x:som(WRONG_SHADE_COST)})} ${t("once")}</p><div class="plans">${Object.keys(TIER).map(k=>`<button data-tier="${k}" aria-pressed="${S.tier==k}"><span><b>${TIER[k][0]}</b>${k=="plus"?`<em>${t("bestv")}</em>`:""}</span><strong>${som(PRICE[k])}</strong><ul>${TIER[k][li()+1].map(x=>`<li>${uzfix(x)}</li>`).join("")}</ul></button>`).join("")}</div><p class="note">${t("honest")} ${t("legal")}</p>`,S.tier?`<button class="go" data-act="topre">${t("cont",{p:TIER[S.tier][0],x:som(PRICE[S.tier])})}</button>`:btn("pick","",0,1)),
order:()=>{const o={p:TIER[S.tier][0],x:som(PRICE[S.tier])},m=t("pre_msg",o),h=t("pre_h",o),tail=`<p class="msg" id="cp" role="status"></p><p>${link("del","ask")}</p>`;
  if(online)return ordered?plain(h,`<p class="info" role="status">${t("con_ok")}</p>${tail}`,btn("w_back","toresult",1)):plain(h,`<p>${t("pre_p2")}</p><label class="field">${t("con_l")}<input id="contact" autocomplete="off" maxlength="32" placeholder="${t("con_ph")}"></label>${tail}`,btn("con_go","order"));
  return plain(h,`<p>${t("pre_p")}</p><p class="info" id="msg">${m}</p>${tail}`,TELEGRAM?`<a class="go" target="_blank" rel="noopener" href="https://t.me/${TELEGRAM}?text=${encodeURIComponent(m)}">${t("pre_go")}</a>`:btn("pre_copy","copy"))}
};
const plain=(h,b,f)=>`<section class="plain"><header class="nav">${backBtn()}${langs()}</header><main><h1>${h}</h1>${b}</main><footer>${f}</footer></section>`;

/* ---------- report ---------- */
const stats=l=>`<dl class="stats">${l.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const tipsOf=l=>`<ol class="steps">${l.map(([k,x])=>`<li><b>${k}</b><p>${x}</p></li>`).join("")}</ol>`;
const locked=()=>`<div class="lock"><h3>${t("lock_h")}</h3><p>${t("lock_p")}</p>${btn("lock_go","topay")}</div>`;
const head=(h,p="")=>`<h1>${two(h)}</h1>${p?`<p class="lead">${p}</p>`:""}`;
const eyeTip=ft=>[[t("liner"),L(FEAT.lift[ft.lift])],[t("shadow"),L(FEAT.set[ft.set])]];
const demoTip=k=>{const f=FACE[SAMPLE.shape],ft=traits(SAMPLE.m);return{face:L(f[1]),eyes:L(FEAT.lift[ft.lift]),brows:L(f[2]),cheeks:L(f[3]),lips:L(FEAT.lips[ft.lips])}[k]};
const SHOW={ // one part of the face each
  face(m){const f=FACE[S.shape];return head(t("is_face",{x:L(f[0])}),L(f[1]))+stats([[t("m_len"),m.long.toFixed(2)],[t("m_fore"),m.fore.toFixed(2)],[t("m_cheek"),"1.00"],[t("m_jaw"),m.jaw.toFixed(2)]])+`<p class="note">${t("m_note")}</p>`},
  eyes(m,ft){return head(t("e_"+ft.lift))+stats([[t("m_tilt"),(m.lift>0?"+":"")+m.lift.toFixed(0)+"°"],[t("m_set"),m.set.toFixed(2)]])+`<p class="note">${t("m_set_n")}</p>`+(OPEN_REPORTS?tipsOf(eyeTip(ft)):locked())},
  brows(){return head(t("b_t"))+tipsOf([1,2,3].map(i=>[i,t("b_"+i)])).replace("steps","steps num")+(OPEN_REPORTS?tipsOf([[t("b_s"),L(FACE[S.shape][2])]]):locked())},
  cheeks(){return head(t("c_t"))+(OPEN_REPORTS?tipsOf([[t("blushp"),L(FACE[S.shape][3])],[t("contp"),L(FACE[S.shape][4])]]):locked())},
  lips(m,ft){const c=lipNow();return head(t("i_"+ft.lips))+stats([[t("m_up"),m.upper.toFixed(2)]])+(OPEN_REPORTS?tipsOf([[t("i_tip"),L(FEAT.lips[ft.lips])]])+`<div class="tint"><i style="background:${C[c][0]}"></i><div><small>${t("i_col")}</small><b>${cn(c)}</b></div></div>`:locked())},
  skin(){const r=R();return head(t("s_t",{x:L(UT[r.u])}),t("s_p"))+stats([[t("depth"),r.d+" / 10"],[t("season"),L(SEASON[r.season][0])],[t("conf"),Math.round(r.conf*100)+"%"]])+`<p class="note">${t("conf_n")}</p>`},
  hair(){const h=SUITS[S.shape],one=k=>`<figure>${pic("h_"+k)}<figcaption><b>${L(HAIRN[k][0])}</b>${L(HAIRN[k][1])}</figcaption></figure>`,sc=HAIRN[SCARF[S.shape]];
    return head(t("h_t"))+pills("scarf",[["",t("h_hair")],["1",t("h_scarf")]],S.scarf?"1":"")+(S.scarf?`<div class="hair"><figure>${pic("h_scarf")}<figcaption><b>${L(sc[0])}</b>${L(sc[1])}</figcaption></figure></div>`:`<div class="hair">${h.slice(0,OPEN_REPORTS?3:1).map(one).join("")}</div>`+(OPEN_REPORTS?`<div class="tint">${pic("h_"+h[3])}<div><small>${t("less")}</small><b>${L(HAIRN[h[3]][0])}</b></div></div>`+tipsOf([[t("hair_c"),L(SEASON[R().season][5])]]):locked()))}
};
const prod=(p,x="")=>`<span>${title(p)}</span><span>${som(p.price)}, ${storeName(p.store)}${x}</span><a href="${p.url}" target="_blank" rel="noopener">${t("shop")}</a>`;
const TAB={
face(){const m=S.scan.m;return`<section>${SHOW[S.part](m,traits(m))}</section>`},
makeup(){const s=SEASON[R().season],ft=traits(S.scan.m),f=FACE[S.shape],lips=LIPS[temp()],now=lipNow();
  const row=(k,hex,name,tip,cat)=>{const p=cat&&makeup(cat);return`<article><i style="background:${hex}"></i><div><b>${t(k)}${name?`, ${name}`:""}</b><p>${tip}</p>${cat?p?`<div class="buy">${prod(p)}</div>`:`<small>${t("noprod")}</small>`:""}</div></article>`};
  return`<section>${head(t("mk_t"),L(s[4]))}${pills("look",["day","evening"].map(k=>[k,t(k=="day"?"mk_day":"mk_eve")]),S.look)}<b class="lab">${t("mk_lip")}</b><div class="dots">${lips.map(k=>`<button data-lip="${k}" aria-label="${cn(k)}" aria-pressed="${k==now}" style="background:${C[k][0]}"></button>`).join("")}<span>${cn(now)}</span></div></section>
  <section><h2>${two(t("mk_how"))}</h2>${OPEN_REPORTS?`<div class="mk">${row("brow","#5a4036","",L(f[2]))}${row("eye",C[s[3][3]][0],cn(s[3][3]),L(FEAT.set[ft.set])+" "+L(FEAT.lift[ft.lift]),"eyeshadow")}${row("blush",C[s[3][0]][0],cn(s[3][0]),L(f[3]),"blush")}${row("bronz",C[s[3][1]][0],cn(s[3][1]),L(f[4]),"bronzer")}${row("lip",C[now][0],cn(now),L(FEAT.lips[ft.lips]),"lip")}</div>`:locked()}</section>`},
shades(){const r=R(),mine=skin(r.d,r.u),open=OPEN_REPORTS;
  const row=cat=>`<h2>${t(WORD[cat])}</h2><div class="cards">`+picks(cat).map(({p,why,far},i)=>`<article class="shade"><div class="pair"><span style="background:${mine}">${t("you")}</span><span style="background:${p.hex}">${cat=="foundation"?i+1:""}</span></div><div class="inf"><small>${t(i?"test":"best")}</small>${open?`<b>${title(p)}</b>`:`<b class="blur" aria-hidden="true">xxxxxxxx xxxx 000</b>`}<span>${som(p.price)}, ${storeName(p.store)}${finName(p)}</span>${why?`<small>${whyText(why,p)}</small>`:""}${far?`<small class="warn">${t("far")}</small>`:""}${open?`<a href="${p.url}" target="_blank" rel="noopener">${t("shop")}</a>`:""}</div></article>`).join("")+`</div>`;
  return`<section>${head(t("sh_t"),t("sh_p"))}<div class="set">${prefs()}<details><summary>${t("brands")}: ${S.brands.length?S.brands.join(", "):t("br_all")}</summary>${pills("brand",[["",t("br_all")],...brandList().map(b=>[b,b])],S.brands.length?S.brands:[""])}</details></div></section>
  <section>${row("foundation")}<p class="info">${t("jaw")}</p>${row("concealer")}</section>
  ${open?`<section><h2>${t("re_q")}</h2>${S.adj?`<p>${t("re_d")}</p>`:`<p>${t("re_p")}</p>${pills("adj",["light","dark","yellow","pink"].map(x=>[x,t(x)]),"")}`}<p class="note">${t("src")}</p></section>`:`<section>${locked()}<p class="note">${t("src")}</p></section>`}`},
color(){const s=SEASON[R().season],now=S.out||s[1][0],row=l=>`<div class="pal">${l.map(k=>`<button data-out="${k}" aria-pressed="${k==now}"><i style="background:${C[k][0]}"></i>${cn(k)}</button>`).join("")}</div>`,rest=["white","ivory","camel","mustard","orange","terracotta","burgundy","fuchsia","rose","lavender","royal","navy","teal","emerald","olive","black"].filter(k=>!s[1].includes(k)&&!s[2].includes(k));
  return`<section>${head(L(s[0]),t("co_p"))}<p class="info" role="status"><b>${cn(now)}.</b> ${s[1].includes(now)?t("o_y"):s[2].includes(now)?t("o_n",{c:cn(s[1][0])}):t("o_m")}</p><h3>${t("co_yes")}</h3>${row(s[1])}<h3>${t("co_no")}</h3>${row(s[2])}${OPEN_REPORTS?`<h3>${t("co_all")}</h3>${row(rest)}`:""}</section>`}
};
function panel(){ // everything under the picture. The picture itself stays, so it can move
  $("#panel").innerHTML=TAB[S.tab]()+`<section class="end">${S.sample?btn("sam_go","scan"):btn("share","share")}<p class="note">${FACE_API||S.sample?"":t("demo")}</p>${S.sample?"":`<p>${link("again","scan")} ${link("again_all","restart")} ${link("del","ask")}</p>`}</section>`;
  document.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-current",b.dataset.tab==S.tab));
  $("#over").innerHTML=!face?`<div class="gone"><h2>${two(t("gone_h"))}</h2><p>${t("gone_p")}</p>${btn("again","scan")}</div>`:S.tab=="makeup"?cmp():"";
  $("#over").insertAdjacentHTML("beforeend",S.tab=="face"?pills("part",PARTS.map(k=>[k,t("p_"+k)]),S.part,"glass"):"");
  if(face&&eye)showFace(eye);$(".glass [aria-pressed=true]")?.scrollIntoView({block:"nearest",inline:"center"});
}
const cmp=(r="made")=>`<em>${t("bare")}</em><em class="r">${t(r)}</em><input type="range" class="split" min="0" max="100" value="50" aria-label="${t("slide")}"><u></u>`;

/* ---------- moving between screens ---------- */
let demo1=null,demo2={};
const SHOW2=l=>({mode:"makeup",split:.5,part:"makeup",look:l,blush:"#d98f78",contour:"#b08a6c",lip:l=="day"?C.nude[0]:C.brick[0],eye:"#a5714e",m:SAMPLE.m,shape:SAMPLE.shape});
function draw(top){
  document.documentElement.lang=lang;if(!V[S.v]||(S.v!="hello"&&S.v!="scan"&&S.v!="camera"&&!S.scan))S.v="hello";
  if(/^(q|map)$/.test(S.v)&&!face)S.v=S.done?"result":"scan";
  app.innerHTML=V[S.v]();app.className="is-"+S.v;eye=null;
  document.querySelector("meta[name=theme-color]").content=/pay|order/.test(S.v)?"#ffffff":"#24151b";
  if(top)scrollTo({top:0,behavior:"instant"});
  if(S.v=="hello")getSample().then(f=>{if(S.v!="hello"||!$("#v1"))return;demo1=Viewer($("#v1"),f);demo1.show("eyes",{m:SAMPLE.m,shape:SAMPLE.shape,label});
    document.querySelectorAll("[data-cmp]").forEach(e=>{const k=e.dataset.cmp;e.innerHTML=`<div class="fill"></div>${cmp(k=="day"?"mk_day":"mk_eve")}`;(demo2[k]=Viewer(e.firstChild,f)).show("makeup",SHOW2(k))});
    fillCards($("[data-grid][aria-pressed=true]").dataset.grid,f)}).catch(()=>{});
  if((S.v=="result"||S.v=="q")&&face){const wide=matchMedia("(min-width:900px)").matches;eye=Viewer($("#eye"),face,()=>S.v=="q"?[60,wide?40:$(".sheet").offsetHeight-20]:[64,S.tab=="face"?70:20]);if(S.v=="q")showFace(eye,{part:Q_AT[steps()[S.i]]})}
  if(S.v=="result"){panel();if(!face&&S.sample)getSample().then(f=>{face=f;if(S.v=="result")draw()}).catch(()=>{})}
  if(S.v=="map")mapping();if(S.v=="camera")camera();
  if(tg)S.v=="hello"?tg.BackButton.hide():tg.BackButton.show();
}
const push=()=>{try{history.pushState({v:S.v,i:S.i,tab:S.tab},"")}catch{}};
function go(v,quiet){
  clearTimeout(timer);if(v!="camera"&&scanning){scanning="";Scan.stop()}
  if(quiet&&v=="camera")v="scan"; // going back never turns the camera on by itself
  if(quiet&&v=="map")v="result";if(v=="scan"&&quiet)note="";
  S.v=v;if(!quiet)push();if(!/hello|scan|camera|map/.test(v))save();draw(1);
}
addEventListener("popstate",e=>{const s=e.state;if(!s)return go("hello",1);S.i=s.i||0;S.tab=s.tab||"face";go(s.v,1)});
function next(){const l=steps();if(S.i>=l.length-1)return finish();S.i++;push();save();ask2()}
function ask2(){$(".sheet").innerHTML=sheet();$(".sheet").scrollTop=0;showFace(eye,{part:Q_AT[steps()[S.i]]})} // same picture, next question
function finish(){S.done=true;S.tab="face";S.part="face";store().catch(()=>{});go("result")}
function wipeLocal(){Scan.stop();face=null;scanning=note="";ordered=false;S=fresh()}

/* ---------- the map: points appear on her face from top to bottom ---------- */
function mapping(){
  const c=$("#map"),x=c.getContext("2d"),f=face,ul=$(".read"),k=Math.min(2,devicePixelRatio||1),still=matchMedia("(prefers-reduced-motion:reduce)").matches,T=still?900:4200,t0=performance.now();let n=0;
  const says=[["f1",t("f1p")],["shape",L(FACE[S.shape][0])],["m_set",S.scan.m.set.toFixed(2)],["depth",S.scan.depth+" / 10"]];
  const order=f.p.slice(0,468).map((q,i)=>({...q,i})).sort((a,b)=>a.y-b.y),y0=order[0].y,y1=order[467].y;
  const frame=now=>{
    if(S.v!="map"||c!=$("#map"))return;const w=c.clientWidth,h=c.clientHeight;if(c.width!=w*k){c.width=w*k;c.height=h*k}
    const p=Math.min(1,(now-t0)/T),sc=Math.max(w/FACE_W,h/FACE_H)*(1+.06*p),ox=w/2-FACE_W*sc/2,oy=clamp(h*.4-FACE_H*sc*.5,h-FACE_H*sc,0),at=q=>[ox+q.x*FACE_W*sc,oy+q.y*FACE_H*sc];
    x.setTransform(k,0,0,k,0,0);x.drawImage(f.cv,ox,oy,FACE_W*sc,FACE_H*sc);
    const e=still?1:Math.min(1,p*1.35),line=y0+(y1-y0)*e;
    for(const q of order){if(q.y>line)break;const a=at(q),d=(line-q.y)/(y1-y0);x.fillStyle=`rgba(255,255,255,${Math.max(.5,1-d*1.4)})`;x.beginPath();x.arc(a[0],a[1],d<.05?2.4:1.3,0,7);x.fill()}
    if(e<1){const ly=at({x:0,y:line})[1],l=at(f.p[234])[0],r=at(f.p[454])[0],g=x.createLinearGradient(l-60,0,r+60,0);g.addColorStop(0,"#ffffff00");g.addColorStop(.5,"#ffffff");g.addColorStop(1,"#ffffff00");x.fillStyle=g;x.fillRect(l-60,ly,r-l+120,1.5)}
    else{x.strokeStyle=`rgba(255,255,255,${Math.min(1,(p*1.35-1)*4)||1})`;x.lineWidth=1.5;for(const ids of[LINE.oval,LINE.lips,[...LINE.lidR,...LINE.lowR],[...LINE.lidL,...LINE.lowL]]){x.beginPath();ids.forEach((i,m)=>x[m?"lineTo":"moveTo"](...at(f.p[i])));x.closePath();x.stroke()}}
    while(n<says.length&&p>(n+.6)/(says.length+.6)){ul.insertAdjacentHTML("beforeend",`<li><b>${t(says[n][0])}</b>${says[n][1]}</li>`);n++}
    if(p<1)return requestAnimationFrame(frame);timer=setTimeout(()=>{if(S.v!="map")return;if(S.done){S.tab="face";go("result")}else{S.i=0;go("q")}},600);
  };requestAnimationFrame(frame);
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
async function took(r){
  const me=S;r=await ask(r);if(S!=me)return;if(!r.face){note="sc_err";return go("scan",1)}
  if(S.sample){const key=S.key;S=fresh();S.key=key}
  face=cropFace(r.face);S.scan={depth:r.depth,lean:r.lean,hex:r.hex,m:r.m};S.shape=r.shape||shapeOf(r.m);note="";if(S.done)store().catch(()=>{});go("map");
}
async function camera(){
  const me=scanning={},v=$(".live video"),say=$(".tell"),ring=$(".ring .on");let last="";
  try{const r=await Scan.live(v,(s,p)=>{if(scanning!=me)return;ring.style.strokeDashoffset=1-Math.min(1,p);if(s!=last){last=s;say.textContent=t("sc_"+s)}});
    if(scanning==me){scanning="";took(r)}
  }catch(e){if(scanning!=me)return;scanning="";note=/NotAllowed|NotFound|NotReadable|Overconstrained|Security/.test(e.name)||e.message=="nocamera"?"sc_nocam":"sc_err";go("scan",1)}
}
async function photo(file){
  note="sc_load";draw();const me=S;let r;try{r=await Scan.photo(file)}catch{r={say:"err"}}
  if(S!=me||S.v!="scan")return;if(r.say){note="sc_"+r.say;draw()}else took(r);
}

/* ---------- share card: shape and colors only, never her photo ---------- */
async function share(){
  const r=R(),s=SEASON[r.season],c=document.createElement("canvas"),x=c.getContext("2d");c.width=1080;c.height=1350;
  try{await Promise.all([document.fonts.load('300 90px "Onest"',"Aя"),document.fonts.load('400 34px "Onest"',"Aя")])}catch{}
  const g=x.createLinearGradient(0,0,0,1350);g.addColorStop(0,"#7a4a58");g.addColorStop(1,"#24151b");x.fillStyle=g;x.fillRect(0,0,1080,1350);
  const d=outline(S.shape).match(/ d="([^"]+)"/g).map(q=>new Path2D(q.slice(4,-1)));x.save();x.translate(240,70);x.scale(5,5);x.strokeStyle="#fff";x.lineWidth=.5;x.stroke(d[0]);x.globalAlpha=.55;x.lineWidth=.3;x.stroke(d[1]);x.restore();
  x.fillStyle="#fff";x.textBaseline="top";const fit=(q,y,z,col)=>{x.fillStyle=col;do{x.font="300 "+z+'px "Onest",sans-serif';z-=4}while(x.measureText(q).width>920);x.fillText(q,80,y)};
  fit(t("is_face",{x:L(FACE[S.shape][0])}).replace("|"," "),770,92,"#fff");fit(L(s[0]),885,64,"#f0c4cf");
  s[1].forEach((k,i)=>{x.fillStyle=C[k][0];x.beginPath();x.arc(130+i*128,1080,50,0,7);x.fill()});x.fillStyle="#fff";x.font='400 44px "Onest",sans-serif';x.fillText("Rangim",80,1220);
  dlg.innerHTML=`<img alt="Rangim" src="${c.toDataURL("image/jpeg",.92)}"><p class="note">${t("hold")}</p>${btn("close","close")}`;dlg.showModal();
}
const say=k=>{const e=document.getElementById("cp");if(e)e.textContent=k?t(k):""};
const own=()=>{const d=load()?.S;return d?.done&&!d.sample?d:null};
const ACT={
  home(){go("hello")},
  scan(){note="";if(S.sample){const d=own();S=d?{...fresh(),...d}:{...fresh(),key:S.key};face=null}go("scan")},
  sample(){const key=S.key||load()?.S?.key;S={...fresh(),sample:true,done:true,key,shape:SAMPLE.shape,scan:{depth:SAMPLE.depth,lean:SAMPLE.lean,hex:SAMPLE.hex,m:SAMPLE.m},a:{vein:"mix",metal:"both",sun:"tan",hair:"dbrown",eye:"brown",fshade:4,fail:"fits",finish:"satin",budget:"middle",store:"both"}};face=null;getSample().then(f=>{face=f;go("result")}).catch(()=>go("result"))},
  resume(){const d=own();if(d){const keep=face&&!S.sample;S={...fresh(),...d};if(!keep)face=null;S.tab="face";go("result")}},
  restart(){const key=S.key;wipeLocal();S.key=key;go("scan")},back(){history.length>1&&history.state?history.back():go("hello",1)},
  next,finish,camera(){go("camera")},nofound(){delete S.a.fshade;S.a.fail="none";next()},
  topay(){go("pay")},topre(){go("order")},toresult(){go("result")},close(){dlg.close()},share,
  async copy(){let k="copied";try{await navigator.clipboard.writeText(document.getElementById("msg").textContent)}catch{k="nocopy"}say(k)},
  async order(){const b=$("[data-act=order]"),c=document.getElementById("contact").value.trim();b.disabled=true;say("");try{if(!S.key)await store();await call("POST","preorder",{tier:S.tier,contact:c});ordered=true;draw(1)}catch(e){b.disabled=false;say(e.message=="bad_contact"?"con_bad":"con_err")}},
  ask(){dlg.innerHTML=`<p>${t("del_q")}</p><p class="msg" id="cp" role="status"></p>${btn("del_y","wipe")}${link("del_n","close")}`;dlg.showModal()},
  async wipe(){ // the server copy goes first; if that fails she is told, and nothing is forgotten locally
    const k=S.key||load()?.S?.key;if(online&&k){S.key=k;try{await saving.catch(()=>{});await call("DELETE","profile")}catch(e){if(e.status!=401)return say("del_err")}}
    dlg.close();wipeLocal();try{for(const n of["rangim","rangim2","rangim3"])localStorage.removeItem(n)}catch{}go("hello")}
};
const upd=()=>{const o=$("details")?.open,y=scrollY,py=$("#panel").scrollTop;panel();if(o&&$("details"))$("details").open=true;scrollTo({top:y,behavior:"instant"});$("#panel").scrollTop=py};
const changed=()=>{save();store().catch(()=>{});upd()};
const mark=(b)=>b.parentNode.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x==b));
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.act)ACT[d.act]();
  else if(d.lang){lang=d.lang;const y=scrollY;if(!/hello|scan/.test(S.v))save();draw();scrollTo({top:y,behavior:"instant"})}
  else if(d.demo){mark(b);demo1?.show(d.demo,{m:SAMPLE.m,shape:SAMPLE.shape,label});$("#demotip").textContent=demoTip(d.demo)}
  else if(d.grid){mark(b);$("#four").innerHTML=cards(d.grid);getSample().then(f=>fillCards(d.grid,f)).catch(()=>{})}
  else if(d.jump)document.getElementById(d.jump).scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"});
  else if(d.ans){S.a[d.k]=d.ans;next()}
  else if(d.pick){const[k,v]=d.pick.split(":");S.a[k]=v;save();ask2()}
  else if(d.tone||d.fail){if(S.a.fail=="none")delete S.a.fail;if(d.tone)S.a.fshade=+d.tone;else S.a.fail=d.fail;S.a.fshade&&S.a.fail?next():ask2()}
  else if(d.scan){S.scan.depth=+d.scan;save();ask2()}
  else if(d.tab){if(S.tab==d.tab)return;S.tab=d.tab;push();save();panel();scrollTo({top:0,behavior:"instant"});$("#panel").scrollTop=0}
  else if(d.part){S.part=d.part;save();const x=$(".pills.glass").scrollLeft;panel();$(".pills.glass").scrollLeft=x;$(".glass [aria-pressed=true]").scrollIntoView({block:"nearest",inline:"center",behavior:"smooth"})}
  else if("scarf" in d){S.scarf=!!d.scarf;save();upd()}
  else if(d.look){S.look=d.look;S.lip=null;save();upd()}
  else if(d.lip){S.lip=d.lip;save();upd()}
  else if(d.out){S.out=d.out;save();upd();scrollTo({top:0,behavior:"smooth"})}
  else if(d.set){const[k,v]=d.set.split(":");S.a[k]=v;S.brands=S.brands.filter(x=>brandList().includes(x));S.v=="q"?(save(),ask2()):changed()}
  else if("brand" in d){S.brands=!d.brand?[]:S.brands.includes(d.brand)?S.brands.filter(x=>x!=d.brand):[...S.brands,d.brand];changed()}
  else if(d.tier){S.tier=d.tier;ordered=false;save();const y=scrollY;draw();scrollTo({top:y,behavior:"instant"})}
  else if(d.adj){S.adj=d.adj;changed()}
});
document.addEventListener("change",e=>{if(e.target.id=="facefile"&&e.target.files[0])photo(e.target.files[0])});
document.addEventListener("input",e=>{if(!e.target.matches(".split"))return;const v=e.target.value/100;e.target.parentNode.style.setProperty("--x",v*100+"%");(S.v=="hello"?demo2[e.target.parentNode.dataset.cmp]:eye)?.split(v||.001)});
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
const boot=d=>{const l=load();if(l?.lang)lang=l.lang;if(d?.S?.a){S={...fresh(),...d.S};lang=d.lang}if(/camera|map|q/.test(S.v))S.v="scan";try{history.replaceState({v:S.v,i:S.i,tab:S.tab},"")}catch{}draw();connect()};
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data);
}
