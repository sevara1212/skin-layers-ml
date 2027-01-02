{
/* ---------- SETTINGS ---------- */
const TELEGRAM="";              // your Telegram username without @. Used when the database is off
const FACE_API="";              // later: address of your face-analysis service, for example "api/face". Empty = demo, measured on the phone (see README)
const PRICE={match:99000,glow:249000,plus:299000};
const WRONG_SHADE_COST=216000;
const OPEN_REPORTS=true; // the private preview shows full reports. On your own site they stay locked until payments work
const CAP=[130000,300000,Infinity],TOTAL=[400000,900000,Infinity]; // TOTAL: most she spends on the whole set // most she spends on ONE product: student, middle, premium

const MAKEUP=["blush","bronzer","lip","eyeshadow"],WORD={foundation:"found",concealer:"conc",blush:"blush",bronzer:"bronz",lip:"lip",eyeshadow:"eye"};
const BUD=["student","middle","premium"],FINS=["matte","satin","dewy"];
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
/* product rows are text from a table or the database, so they are escaped once, here */
const tidy=rows=>rows.filter(p=>/^https:\/\//.test(p.url)&&/^#[0-9a-f]{6}$/i.test(p.hex)).map(p=>({...Object.fromEntries(Object.entries(p).map(([k,v])=>[k,typeof v=="number"?v:esc(v)])),d:+p.d||0,price:+p.price||0,img:/^img\/p\/[a-z0-9]+\.webp$/.test(p.img||"")?p.img:""}));
let P=tidy(window.PRODUCTS);

const fresh=()=>({v:"hello",i:0,a:{finish:"satin",budget:"middle",store:"both",skin:"normal"},scan:null,shape:null,brands:[],tier:null,adj:null,tab:"face",hair:null,hl:false,look:"evening",lip:null,out:null,scarf:null,wrap:null,done:false,sample:false,key:null});
let S=fresh(),lang="uz",face=null,timer=0,tg=null,online=false,ordered=false,eye=null; // face: her picture, eye: the viewer that shows it
const li=()=>LANGS.indexOf(lang),L=a=>uzfix(a[li()]);
const uzfix=s=>lang=="uz"?s.replace(/([oOgG])'/g,"$1‘").replace(/'/g,"’"):s;
const t=(k,o={})=>{let s=T[k][li()];for(const x in o)s=s.replace("{"+x+"}",o[x]);return uzfix(s)};
const two=s=>s.replace("|"," ");
const tone=s=>{const l=s.split("|");return l.length<2?s:l.map((x,i)=>x[0]=="~"||(i&&!s.includes("~"))?`<span>${x.replace("~","")}</span>`:x).join(" ")};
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
    if(S!=me)return;const r=R(),a=S.a,b={lang,answers:a,brands:S.brands,finish:a.finish,budget:a.budget,store:a.store,skin:a.skin,total:TOTAL[BUD.indexOf(a.budget)]<1e9?TOTAL[BUD.indexOf(a.budget)]:null,scan_depth:S.scan?.depth,scan_lean:S.scan?.lean,face_shape:S.shape,depth:r.d,undertone:r.u,season:r.season,confidence:r.conf,problem:S.adj,
      picks:[...["foundation","concealer"].flatMap(c=>picks(c).map((g,i)=>({id:g.p.id,category:c,place:i+1}))),...kit().items.map(k=>({id:k.p.id,category:k.cat,place:9}))]};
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
/* makeup products picked by color: nearest shade in the table to the color we recommend, right undertone first */
const rgbOf=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),gap=(x,y)=>{const a=rgbOf(x),b=rgbOf(y);return Math.hypot((a[0]-b[0])*.6,(a[1]-b[1])*.8,(a[2]-b[2])*.5)};
function near(cat,hex,n=2,b=BUD.indexOf(ans().budget)){const a=ans(),tp=temp();
  return P.filter(p=>p.cat==cat&&p.hex&&p.price<=CAP[b]&&(a.store=="both"||p.store==a.store)).map(p=>({p,g:gap(p.hex,hex)+(p.u==tp||p.u=="neutral"?0:40)})).sort((x,y)=>x.g-y.g).slice(0,n)}
/* the set: one product per step, swapped for cheaper close matches until it fits her total budget */
const KIT=["foundation","concealer","lip","blush","bronzer"];
function kit(){const r=R(),a=ans(),tot=TOTAL[BUD.indexOf(a.budget)],st=p=>a.store=="both"||p.store==a.store;
  const list=KIT.map(cat=>{let l;if(/foundation|concealer/.test(cat)){const want=cat=="concealer"?r.d-.4:r.d,sc=p=>Math.abs(p.d-want)*2+CLASH[r.u][p.u]+(p.skin&&p.skin!="all"&&a.skin&&p.skin!=a.skin?.4:0);
      l=[...picks(cat).map(g=>g.p),...P.filter(p=>p.cat==cat&&st(p)&&Math.abs(p.d-want)<=1.6&&CLASH[r.u][p.u]<=2).sort((x,y)=>sc(x)-sc(y)||x.price-y.price)]}
    else l=near(cat,target(cat),8,2).filter(x=>x.g<70).map(x=>x.p);
    return{cat,l:[...new Set(l)],i:0}}).filter(k=>k.l.length);
  const sum=()=>list.reduce((s,k)=>s+k.l[k.i].price,0);
  for(let n=0;n<40&&sum()>tot;n++){let best=null;for(const k of list){const j=k.l.findIndex((p,x)=>x>k.i&&p.price<k.l[k.i].price);if(j>0){const save=k.l[k.i].price-k.l[j].price;if(!best||save>best.save)best={k,j,save}}}if(!best)break;best.k.i=best.j}
  return{items:list.map(k=>({cat:k.cat,p:k.l[k.i],swapped:k.i>0})),sum:sum(),tot}}
const target=cat=>cat=="lip"?C[lipNow()][0]:cat=="blush"?tones().blush:cat=="bronzer"?tones().contour:C[SEASON[R().season][3][3]][0];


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
const finList=()=>[...FINS.map((f,i)=>["finish:"+f,uzfix(quizQ("finish")[2][i][li()+1])]),["finish:any",t("any")]],budList=()=>BUD.map((b,i)=>["budget:"+b,TOTAL[i]<1e9?t("b"+(i+1),{x:som(TOTAL[i])}):t("b3")]),skinList=()=>optsOf("skin").map(([k,n])=>["skin:"+k,n]),stoList=()=>optsOf("store").map(([k,n])=>["store:"+k,n]);
const prefs=()=>[["skint",skinList()],["finish",finList()],["budget",budList()],["stores",stoList()]].map(([k,l])=>`<b class="lab">${t(k)}</b>${pills("set",l,[k=="stores"?"store:"+S.a.store:k=="skint"?"skin:"+S.a.skin:k+":"+S.a[k]])}`).join("");
const brandPick=()=>`<b class="lab">${t("brands")}</b>${pills("brand",[["",t("br_all")],...brandList().map(b=>[b,b])],S.brands.length?S.brands:[""])}`;

/* ---------- her face, or the example ---------- */
const IM={},img=n=>IM[n]||(IM[n]=(async()=>{const i=new Image();i.src=`img/${n}.webp`;await i.decode();return i})().catch(e=>{delete IM[n];throw e}));
const sampleFace=async()=>{const im=new Image();im.src="img/face.webp";await im.decode();const cv=document.createElement("canvas");cv.width=im.naturalWidth;cv.height=im.naturalHeight;cv.getContext("2d").drawImage(im,0,0);const p=[];for(let i=0;i<SAMPLE.p.length;i+=2)p.push({x:SAMPLE.p[i],y:SAMPLE.p[i+1]});const[hair,shirt]=await Promise.all([img("face_hair"),img("face_shirt")]);return{cv,p,hair,shirt}};
let sam=null;const getSample=()=>sam||(sam=sampleFace().catch(e=>{sam=null;throw e}));
const LIPS={cool:["rose","rnude","berry","burgundy","fuchsia"],warm:["nude","softpeach","coral","brick","terracotta"]};
const temp=()=>/summer|winter/.test(R().season)?"cool":"warm",DAY={cool:"rnude",warm:"nude"},EVE={cool:"berry",warm:"brick"},lipNow=(l=S.look)=>S.lip&&LIPS[temp()].includes(S.lip)?S.lip:(l=="evening"?EVE:DAY)[temp()];
/* blush and contour are mixed from her own measured skin color, so they sit on her skin instead of on top of it */
const mixHex=(a,b,k)=>"#"+[1,3,5].map(n=>Math.round(parseInt(a.slice(n,n+2),16)*(1-k)+parseInt(b.slice(n,n+2),16)*k).toString(16).padStart(2,"0")).join("");
const tones=()=>{const s=S.scan?.hex||"#d9b08f",cool=temp()=="cool";return{blush:mixHex(s,cool?"#d8577a":"#e8663f",.5),contour:mixHex(mixHex(s,"#000000",.3),cool?"#8a7f86":"#8a6a4c",.3)}};
const look=(l=S.look)=>{const m=SEASON[R().season][3].map(c=>C[c][0]);return{mode:"makeup",look:l,...tones(),lip:C[lipNow(l)][0],eye:m[3]=="#3b4a66"?"#8d6a57":m[3]}};
/* the example model has finished photos for these colors, plain and with highlights */
const SHOTS=["cocoa","chestnut","wine","ash","blueblack"];
const hairList=()=>S.sample?SHOTS:HAIRC_FOR[temp()],hairNow=()=>hairList().includes(S.hair)?S.hair:hairList()[0];
const label=x=>/^[a-z]/.test(x)?t(x):x;
/* ---------- pictures: every <div data-see="..."> gets her face, drawn only when it comes into view ---------- */
const small=f=>{if(!f.sm){const w=Math.min(900,f.cv.width),cv=document.createElement("canvas");cv.width=w;cv.height=w*f.cv.height/f.cv.width;cv.getContext("2d").drawImage(f.cv,0,0,cv.width,cv.height);f.sm={cv,p:f.p}}f.sm.hair=f.hair;f.sm.shirt=f.shirt;return f.sm};
const SEE={ // her own report: [what to look at, what to paint]
  all0:()=>["haircolor"],all1:()=>["haircolor",S.sample?{pic:"p_after"}:{...look(),mode:"hair+makeup",hex:HAIRC[hairNow()][0]}],
  mk0:()=>["makeup"],mk1:()=>["makeup",S.sample?{pic:S.look=="day"?"p_day":"p_wed",mode:S.lip?"lips":"pic",lip:C[lipNow()][0]}:look()],
  hr0:()=>["haircolor",S.sample?{pic:"p_day"}:{}],hr1:()=>["haircolor",S.sample?{pic:(S.hl?"hl_":"c_")+hairNow()}:{mode:"hair",hex:HAIRC[hairNow()][0]}],
  br0:()=>["browfix"],br1:()=>["browfix",{pic:"p_brow"}],
  shades:()=>["shades",{mode:"shades",hex:picks("foundation").map(g=>g.p.hex)}],
  drape:()=>["color",{mode:"drape",hex:C[S.out||SEASON[R().season][1][0]][0]}]
};
const SEE0={ // the example on the home page
  hero:()=>["haircolor",{pic:"p_after",split:.5}],all:()=>["haircolor",{pic:"p_after"}],br1:()=>["brows",{pic:"p_day"}],
  mk0:()=>["makeup"],mk1:()=>["makeup",{pic:"p_day"}],mk2:()=>["makeup",{pic:"p_wed"}],hr0:()=>["haircolor"],hr1:()=>["haircolor",{pic:"hl_cocoa"}],hr2:()=>["haircolor",{pic:"c_wine"}]
};
let watch=null;
function fillViews(root,f,base,see){
  watch?.disconnect();const put=el=>{const k=el.dataset.see,[part,o={}]=see[k]?see[k]():[k],v=Viewer(el,small(f)),show=o=>v.show(part,{...base,label,...o});el.viewer=v;
    if(o.pic){show({});img(o.pic).then(im=>show({...o,base:im,mode:o.mode||"pic"})).catch(()=>{})}else show(o)};
  watch=new IntersectionObserver(l=>l.forEach(e=>{if(e.isIntersecting){watch.unobserve(e.target);put(e.target)}}),{rootMargin:"300px"});
  root.querySelectorAll("[data-see]").forEach(el=>{const b=el.getBoundingClientRect();b.top<innerHeight&&b.bottom>0?put(el):watch.observe(el)});
}
/* headscarf: always on the example model, in the chosen look and color; drawn when it nears the screen */
const scarfView=(k,look="turk",note,cap="")=>`<figure><div class="view still"><canvas data-veil="${k}" data-hj="${look}" role="img" aria-label="${t("hj_"+look)}, ${cn(k)}"></canvas></div>${note?`<figcaption>${t("eg")}</figcaption>`:cap?`<figcaption>${cap}</figcaption>`:""}</figure>`;
const drawScarf=c=>{const k=c.dataset.hj,col=c.dataset.veil;Promise.all([img("hj_"+k),img("hj_"+k+"_m")]).then(([p,m])=>{if(c.dataset.hj!=k||c.dataset.veil!=col)return;const x=c.getContext("2d",{willReadFrequently:true});c.width=816;c.height=1020;x.drawImage(p,0,0,816,1020);cloth(x,816,1020,m,C[col][0])}).catch(()=>{})};
const nearScarf=window.IntersectionObserver?new IntersectionObserver(l=>l.forEach(e=>{if(e.isIntersecting){nearScarf.unobserve(e.target);drawScarf(e.target)}}),{rootMargin:"700px"}):null;
const fillScarf=(root,now)=>root.querySelectorAll("[data-veil]").forEach(c=>now||!nearScarf?drawScarf(c):nearScarf.observe(c));
const view=(k,cap="")=>`<figure><div class="view" data-see="${k}"></div>${cap?`<figcaption>${cap}</figcaption>`:""}</figure>`;
const pair=(k,after=t("after"))=>`<div class="two">${view(k+"0",t("before"))}${view(k+"1",after)}</div>`;
const showFace=(v,o)=>v.show(o.part,{m:S.scan.m,shape:S.shape,label}); // the picture behind the questions

/* ---------- questions: one small sheet over her own picture ---------- */
const steps=()=>["tone","vein","metal","sun","looks","found",...(S.a.extra||(S.a.fail&&analyze(S.a,null,S.scan).conf<.6)?["extra"]:[]),"prefs"]; // the extra question appears only when her answers disagree
const list=(k,o)=>`<div class="opts">${o.map(([id,txt,sw])=>`<button data-ans="${id}" data-k="${k}" aria-pressed="${S.a[k]==id}">${sw?`<i style="background:${sw}"></i>`:""}<span>${txt}</span></button>`).join("")}</div>`;
const ASK={
  tone:()=>[t("q_tone"),`<p>${t("q_tone_p")}</p><div class="mine"><i style="background:${DEPTH[S.scan.depth-1]}"></i><b>${S.scan.depth}<small> / 10</small></b></div>${depthRow(S.scan.depth,"scan")}${btn("yes","next")}`],
  looks:()=>[t("q_looks"),`<b class="lab">${t("hairq")}</b>${pills("pick",optsOf("hair").map(([k,...x])=>["hair:"+k,...x]),"hair:"+S.a.hair)}<b class="lab">${t("eyeq")}</b>${pills("pick",optsOf("eye").map(([k,...x])=>["eye:"+k,...x]),"eye:"+S.a.eye)}${S.a.hair&&S.a.eye?btn("next","next"):""}`],
  found:()=>[L(quizQ("found")[1]),`<p>${t("fshade")}</p>${depthRow(S.a.fshade,"tone")}<b class="lab">${t("ffail")}</b>${pills("fail",["fits","yellow","pink","light","dark"].map(f=>[f,t(f)]),S.a.fail)}${link("nofound","nofound")}`],
  extra:()=>[L(EXTRA[1]),list("extra",EXTRA[2].map(o=>[o[0],uzfix(o[li()+1]),o[4]]))],
  prefs:()=>[t("q_prefs"),prefs()+brandPick()+btn("show","finish")]
};
function sheet(){const l=steps(),k=l[S.i],[h,b]=ASK[k]?ASK[k]():[L(quizQ(k)[1]),list(k,optsOf(k))];return`<div class="bars" role="img" aria-label="${t("step",{a:S.i+1,b:l.length})}">${l.map((_,i)=>`<i class="${i<=S.i?"on":""}"></i>`).join("")}</div><h1>${two(h)}</h1>${b}`}
const LOOKS=["tone","looks","found"]; // on a phone her picture shows only for these
const Q_AT={tone:"skin",vein:"face",metal:"face",sun:"skin",looks:"eyes",found:"skin",extra:"hair",prefs:"hair"};

/* ---------- screens ---------- */
let note="";
const nav=(mid="",left=`<button class="logo" data-act="home">Porla</button>`)=>`<header class="nav">${left}${mid}${langs()}</header>`;
const PARTS=["face","eyes","brows","cheeks","lips","skin"],HOME=["face","eyes","brows","lips"];
const TABS={ // the report, with a small drawing for the bar
  face:"M12 3c4.200 0 7 3 7 7.500S16 21 12 21s-7-6-7-10.500S7.800 3 12 3zM9.500 15.300q2.500 1.700 5 0",makeup:"M9.500 12V7.500l5-3V12M7.500 12h9v8.500h-9z",hair:"M4.500 5h15v4h-15zM6.500 9v10M10.200 9v10M13.800 9v10M17.500 9v10",
  shades:"M12 3s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10 12 3 12 3z",color:"M12 8.500V7a1.900 1.900 0 1 0-1.900-1.900M12 8.500l8.600 7c.9.800.4 2.200-.7 2.200H4.100c-1.100 0-1.600-1.400-.7-2.200z"};
const V={
hello:()=>`${nav(`<nav class="links">${["why","how","faq"].map(k=>`<button data-go="s_${k}">${t("n_"+k)}</button>`).join("")}</nav><button class="mini" data-act="${load()?.S?.done?"resume":"scan"}">${t(load()?.S?.done?"w_back":"w_go")}</button>`)}${(e=>`<section class="top1"><div class="h1t"><h1>${tone(t("w_h"))}</h1><p>${t("w_p")}</p><div class="cta">${load()?.S?.done?btn("w_back","resume"):btn("w_go","scan")}<button class="ghost" data-go="s_how">${t("n_how")}</button></div><ul class="trust">${[3,4].map(i=>`<li>${t("tr"+i)}</li>`).join("")}</ul></div><div class="shot"><div class="slide"><figure><div class="view" data-see="hero"></div><figcaption>${t("before")}</figcaption><figcaption class="r">${t("after")}</figcaption><i class="knob"></i><input type="range" min="4" max="96" value="50" aria-label="${t("before")} / ${t("after")}"></figure></div><div class="hres"><small>${t("hs_h")}</small><ul>${[["hs_f",e.found],["hs_l",[e.lip]],["hs_hr",[e.hair]],["hs_c",e.wear.slice(0,4).map(k=>C[k][0])]].map(([k,l])=>`<li>${t(k)}<b>${l.map(h=>`<i style="background:${h}"></i>`).join("")}</b></li>`).join("")}</ul></div></div></section>`)(egPicks())}
  <section class="blk cmp"><div><h2>${tone(t("tf_h"))}</h2><ul class="ticks">${[1,2,3,4].map(i=>`<li>${t("tf"+i)}</li>`).join("")}</ul><p class="fine">${t("tf_n")}</p></div><div><div class="duos">${[["all","hr0"],["mk2","mk0"],["hr2","hr0"]].map(([k,b],i)=>`<div class="duo${i?"":" on"}" data-k="${k}"><figure><div class="view" data-see="${b}"></div><figcaption>${t("before")}</figcaption></figure><figure><div class="view" data-see="${k}"></div><figcaption>${t("after")}</figcaption></figure></div>`).join("")}</div>${pills("pair",[["all",t("tf_c1")],["mk2",t("tf_c2")],["hr2",t("tf_c3")]],"all")}</div></section>
  <section class="blk nway" id="s_why"><h2>${tone(t("nw_h"))}</h2><p class="lead">${t("nw_p")}</p>${[["old","nw_old","o"],["new","nw_new","w"]].map(([c,h,k])=>`<div class="way ${c}"><h3>${t(h)}</h3><ol>${[1,2,3,4].map(i=>`<li>${t(k+i)}</li>`).join("")}</ol></div>`).join("")}</section>
  <section class="blk ana"><h2>${tone(t("all_h"))}</h2><p class="lead">${t("an_p")}</p>${(r=>`<div class="anab"><div class="anac">${r.slice(0,3).join("")}</div><figure class="anaf"><div class="view" id="v1"></div><figcaption id="demotip">${demoTip("eyes")}</figcaption></figure><div class="anac">${r.slice(3).join("")}</div></div>`)(readings())}<p class="fine">${t("an_note")}</p></section>
  <section class="blk acct"><h2>${tone(t("tq_h"))}</h2><p class="lead">${t("tq_p")}</p><ul>${["skin","finish","budget","store"].map(k=>Q.find(q=>q[0]==k)).map(q=>`<li><b>${L(q[1])}</b><span>${q[2].map(o=>`<i>${uzfix(o[1+li()])}</i>`).join("")}</span></li>`).join("")}</ul></section>
  <section class="blk get"><em class="eb">${t("eb_rep")}</em><h2>${tone(t("get_h"))}</h2><div class="tiles">${[["mk",`<div class="view" data-see="mk2"></div>`],["hr",`<div class="view" data-see="hr1"></div>`],["br",`<div class="view" data-see="br1"></div>`],["sf",scarfView("navy","cross")],["sh",`<div class="view sw two">${egPicks().found.map(h=>`<i style="background:${h}"></i>`).join("")}</div>`],["cl",`<div class="view sw">${egPicks().wear.slice(0,4).map(k=>`<i style="background:${C[k][0]}"></i>`).join("")}</div>`]].map(([k,v])=>`<article class="tile">${v}<h3>${t("g_"+k)}</h3><p>${t("g_"+k+"_p")}</p></article>`).join("")}</div><p class="more">${link("ex_h","sample")}</p></section>
  <section class="blk how" id="s_how"><em class="eb">${t("eb_how")}</em><h2>${tone(t("how_h"))}</h2><ol>${[1,2,3].map(i=>`<li><b>${i}</b><h3>${t("how"+i)}</h3><p>${t("how"+i+"p")}</p></li>`).join("")}</ol></section>
  <section class="half flip"><div class="veils hj3">${[["loose","slate"],["turk","rose"],["wrap","greige"]].map(([k,c])=>scarfView(c,k,0,t("hj_"+k)+`<span>, ${t("fb_"+HIJAB[k]).toLowerCase()}</span>`)).join("")}</div><div><h2>${two(t("ro_h"))}</h2><p>${t("ro_p")}</p>${link("ro_go","scarf")}</div></section>
  <section class="blk calm"><div><h2>${t("cm_h")}</h2><ul class="ticks">${[1,2,3].map(i=>`<li>${t("cm"+i)}</li>`).join("")}</ul></div><div><h2>${t("pv_h")}</h2><ul class="ticks">${[1,2,3].map(i=>`<li>${t("pv"+i)}</li>`).join("")}</ul></div></section>
  <section class="thin" id="s_faq"><h2>${t("faq_h")}</h2>${[1,2,3,4,5].map(i=>`<details><summary>${t("a"+i)}</summary><p>${t("a"+i+"p")}</p></details>`).join("")}</section>
  <section class="blk end"><h2>${t("end_h")}</h2><p>${t("end_p")}</p>${btn("w_go","scan")}</section>
  <footer class="foot"><small>${t("foot")}</small></footer>`,
scan:()=>`${nav("",backBtn())}<section class="scan"><div class="cam"><div class="oval">${pic("face")}</div></div><div class="low"><h1>${two(t("sc_h"))}</h1>${note?`<p class="msg" role="status">${t(note)}</p>`:`<ul class="tips">${[1,2,3].map(i=>`<li>${t("sc_t"+i)}</li>`).join("")}</ul>`}${btn("sc_go","camera")}<label class="link file">${t("sc_file")}<input type="file" accept="image/*" id="facefile"></label><p class="note">${t(FACE_API?"fc_api":"fc_priv")}</p></div></section>`,
camera:()=>`${nav("",backBtn())}<section class="scan live"><div class="cam"><div class="oval"><video muted playsinline></video></div><svg class="ring" viewBox="0 0 100 132" aria-hidden="true"><ellipse cx="50" cy="66" rx="48.500" ry="64.500"/><ellipse class="on" pathLength="1" cx="50" cy="66" rx="48.500" ry="64.500"/></svg></div><div class="low"><p class="tell" role="status">${t("sc_load")}</p><p class="note">${t(FACE_API?"fc_api":"fc_priv")}</p></div></section>`,
map:()=>`${nav()}<section class="map"><canvas id="map"></canvas><div class="low"><h1>${two(t("mp_h"))}</h1><ul class="read" aria-live="polite"></ul></div></section>`,
q:()=>`${nav("",backBtn())}<section class="ask"><div class="view" id="eye"></div><main class="sheet">${sheet()}</main></section>`,
result:()=>`${nav(`<nav class="tabs">${Object.keys(TABS).map(k=>`<button data-tab="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TABS[k]}"/></svg>${t("t_"+k)}</button>`).join("")}</nav>`,`<button class="logo" data-act="home">Porla</button>${S.sample?`<small class="ex">${t("sam")}</small>`:""}`)}<main id="panel"></main>`,
pay:()=>plain(t("pay_h"),`<p>${t("anchor",{x:som(WRONG_SHADE_COST)})} ${t("once")}</p><div class="plans">${Object.keys(TIER).map(k=>`<button data-tier="${k}" aria-pressed="${S.tier==k}"><span><b>${TIER[k][0]}</b>${k=="plus"?`<em>${t("bestv")}</em>`:""}</span><strong>${som(PRICE[k])}</strong><ul>${TIER[k][li()+1].map(x=>`<li>${uzfix(x)}</li>`).join("")}</ul></button>`).join("")}</div><p class="note">${t("honest")} ${t("legal")}</p>`,S.tier?`<button class="go" data-act="topre">${t("cont",{p:TIER[S.tier][0],x:som(PRICE[S.tier])})}</button>`:btn("pick","",0,1)),
order:()=>{const o={p:TIER[S.tier][0],x:som(PRICE[S.tier])},m=t("pre_msg",o),h=t("pre_h",o),tail=`<p class="msg" id="cp" role="status"></p><p>${link("del","ask")}</p>`;
  if(online)return ordered?plain(h,`<p class="info" role="status">${t("con_ok")}</p>${tail}`,btn("w_back","toresult",1)):plain(h,`<p>${t("pre_p2")}</p><label class="field">${t("con_l")}<input id="contact" autocomplete="off" maxlength="32" placeholder="${t("con_ph")}"></label>${tail}`,btn("con_go","order"));
  return plain(h,`<p>${t("pre_p")}</p><p class="info" id="msg">${m}</p>${tail}`,TELEGRAM?`<a class="go" target="_blank" rel="noopener" href="https://t.me/${TELEGRAM}?text=${encodeURIComponent(m)}">${t("pre_go")}</a>`:btn("pre_copy","copy"))}
};
const plain=(h,b,f)=>`${nav("",backBtn())}<section class="plain"><main><h1>${h}</h1>${b}</main><footer>${f}</footer></section>`;

/* ---------- report ---------- */
const stats=l=>`<dl class="stats">${l.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const tipsOf=l=>`<ol class="steps">${l.map(([k,x])=>`<li><b>${k}</b><p>${x}</p></li>`).join("")}</ol>`;
const locked=()=>`<div class="lock"><h3>${t("lock_h")}</h3><p>${t("lock_p")}</p>${btn("lock_go","topay")}</div>`;
const head=(h,p="")=>`<h1>${two(h)}</h1>${p?`<p class="lead">${p}</p>`:""}`;
const eyeTip=ft=>[[t("liner"),L(FEAT.lift[ft.lift])],[t("shadow"),L(FEAT.set[ft.set])]];
const SAMPLE_A={vein:"mix",metal:"both",sun:"tan",hair:"dbrown",eye:"brown",fshade:3,fail:"fits",finish:"satin",budget:"middle",store:"both"};
const sampleState=()=>({...fresh(),sample:true,done:true,look:"day",hair:"cocoa",hl:true,shape:SAMPLE.shape,scan:{depth:SAMPLE.depth,lean:SAMPLE.lean,hex:SAMPLE.hex,m:SAMPLE.m},a:{...SAMPLE_A}});
/* what the example report recommends, shown on the home page: same rules and the same shade table as the report itself */
const egPicks=()=>{const keep=S;S=sampleState();try{return{found:picks("foundation").map(g=>g.p.hex),lip:C[lipNow("day")][0],hair:HAIRC.cocoa[0],wear:SEASON[R().season][1]}}finally{S=keep}};
/* the readings around the example face: every number comes from the example scan */
const readings=()=>{const m=SAMPLE.m,n=v=>v.toFixed(2),u=analyze(SAMPLE_A,null,{depth:SAMPLE.depth,lean:SAMPLE.lean}).u,
  bar=(k,v)=>`<i style="--v:${v}"><em>${t(k)}</em><b>${n(v)}</b></i>`,y=(22-56*Math.tan(m.lift/57.3)).toFixed(1),
  rd=(k,on,h)=>`<button class="rd" data-demo="${k}" aria-pressed="${on}">${h}</button>`;
  return[rd("face",false,`<small>${t("p_face")}</small><strong>${L(FACE[SAMPLE.shape][0])}</strong><span class="cap">${t("an_lw")} ${n(m.long)}</span><span class="viz rbar">${bar("m_fore",m.fore)}${bar("m_cheek",1)}${bar("m_jaw",m.jaw)}</span>`),
  rd("eyes",true,`<small>${t("p_eyes")}</small><strong>${m.lift>0?"+":""}${m.lift.toFixed(0)}°<svg viewBox="0 0 64 26" aria-hidden="true"><path class="d" d="M4 22H60"/><path d="M4 22L60 ${y}"/><circle cx="4" cy="22" r="2.5"/><circle cx="60" cy="${y}" r="2.5"/></svg></strong><span class="cap">${t("m_tilt")}</span><span class="viz"><span class="trk" style="--x:${clamp((m.set-.8)/.6,0,1)*100}%"><u></u></span><span class="cap">${t("m_set")} × ${n(m.set)}</span></span>`),
  rd("brows",false,`<small>${t("p_brows")}</small><strong>× ${n(m.brow)}</strong><span class="cap">${t("an_brow")}</span><span class="viz"><svg viewBox="0 0 120 38" aria-hidden="true"><path d="M8 30C34 6 66 2 112 20"/>${[[8,30,1],[64,7,2],[112,20,3]].map(([cx,cy,i])=>`<circle cx="${cx}" cy="${cy}" r="3"/><text x="${cx}" y="${cy+ (i==2?15:-8)}">${i}</text>`).join("")}</svg></span>`),
  rd("lips",false,`<small>${t("p_lips")}</small><strong>${n(m.upper)}</strong><span class="cap">${t("an_lip")}</span><span class="viz rbar">${bar("an_up",Math.min(1,m.upper))}${bar("an_low",Math.min(1,1/m.upper))}</span>`),
  rd("skin",false,`<small>${t("tk5")}</small><strong><i style="background:${SAMPLE.hex}"></i>${SAMPLE.depth} / 10</strong><span class="cap">${t("tk5p")}</span><span class="viz"><span class="ramp" style="--x:${(SAMPLE.depth-1)/9*100}%;background:linear-gradient(90deg,${DEPTH.join(",")})"><u></u></span></span>`),
  rd("skin",false,`<small>${t("tk6")}</small><strong>${L(UT[u])}</strong><span class="cap">${t("an_ut")}</span><span class="viz"><span class="ramp" style="--x:${{cool:12,neutral:50,olive:66,warm:88}[u]}%;background:linear-gradient(90deg,#eaa4bd,#ecc3ae,#f4a987)"><u></u></span></span>`)]};
const demoTip=k=>{const f=FACE[SAMPLE.shape],ft=traits(SAMPLE.m);return{face:L(f[1]),eyes:L(FEAT.lift[ft.lift]),brows:L(f[2]),cheeks:L(f[3]),lips:L(FEAT.lips[ft.lips]),skin:t("s_p")}[k]};
const sub=(h,p="")=>`<h2>${two(h)}</h2>${p?`<p class="lead">${p}</p>`:""}`;
const SHOW={ // one part of the face each
  face(m){const f=FACE[S.shape];return sub(t("is_face",{x:L(f[0])}),L(f[1]))+stats([[t("m_len"),m.long.toFixed(2)],[t("m_fore"),m.fore.toFixed(2)],[t("m_cheek"),"1.00"],[t("m_jaw"),m.jaw.toFixed(2)]])+`<p class="note">${t("m_note")}</p>`},
  eyes(m,ft){return sub(t("e_"+ft.lift))+stats([[t("m_tilt"),(m.lift>0?"+":"")+m.lift.toFixed(0)+"°"],[t("m_set"),m.set.toFixed(2)]])+`<p class="note">${t("m_set_n")}</p>`+(OPEN_REPORTS?tipsOf(eyeTip(ft)):"")},
  brows(){return sub(t("b_t"))+tipsOf([1,2,3].map(i=>[i,t("b_"+i)])).replace("steps","steps num")+(OPEN_REPORTS?tipsOf([[t("b_s"),L(FACE[S.shape][2])]]):"")},
  cheeks(){return sub(t("c_t"))+(OPEN_REPORTS?tipsOf([[t("blushp"),L(FACE[S.shape][3])],[t("contp"),L(FACE[S.shape][4])]]):"")},
  lips(m,ft){const c=lipNow();return sub(t("i_"+ft.lips))+stats([[t("m_up"),m.upper.toFixed(2)]])+(OPEN_REPORTS?tipsOf([[t("i_tip"),L(FEAT.lips[ft.lips])]])+`<div class="tint"><i style="background:${C[c][0]}"></i><div><small>${t("i_col")}</small><b>${cn(c)}</b></div></div>`:"")},
  skin(){const r=R();return sub(t("s_t",{x:L(UT[r.u])}),t("s_p"))+stats([[t("depth"),r.d+" / 10"],[t("season"),L(SEASON[r.season][0])],[t("conf"),Math.round(r.conf*100)+"%"]])+`<p class="note">${t("conf_n")}</p>`}
};
const scarfNow=()=>{const l=SEASON[R().season][1];return l.includes(S.scarf)?S.scarf:l[0]};
/* hijab looks for her face shape, grouped by fabric; the picture, the how-to and the fabric tip follow the one she taps */
const wraps=()=>HIJAB_FOR[S.shape]||HIJAB_FOR.oval,wrapNow=()=>HIJAB[S.wrap]?S.wrap:wraps()[0];
const scarfInfo=()=>{const o=wraps(),now=wrapNow(),f0=HIJAB[now],col=SEASON[R().season][1];
  return`<h2>${two(t("sf_h"))}</h2><p class="lead">${L(HAIRN[SCARF[S.shape]][1])}</p><b class="lab">${t("hj_lab")}</b><div class="hjs">${[...new Set(o.map(k=>HIJAB[k]))].map(f=>`<div><small>${t("fb_"+f)}</small>${o.filter(k=>HIJAB[k]==f).map(k=>`<button data-wrap="${k}" aria-pressed="${k==now}" aria-label="${t("hj_"+k)}, ${t("fb_"+f)}">${pic("hj_"+k+"_s")}</button>`).join("")}</div>`).join("")}</div>
  <div class="hjn" role="status"><b>${t("hj_"+now)}, ${t("fb_"+f0).toLowerCase()}</b>${o.indexOf(now)<3?`<em>${t("hj_fit")}</em>`:""}<p>${t("hj_"+now+"p")}</p><p>${t("fb_"+f0+"p")}</p></div><b class="lab">${t("sf_c")}</b>${dots("scarf",col,scarfNow(),k=>C[k][0],cn)}`};
const cnH=k=>uzfix(HAIRC[k][li()+1]);
/* finds her hair once, when the report opens */
async function findHair(){const f=face;if(!f||f.hair!==undefined||f.looking)return;f.looking=true;let h=null;try{h=await Scan.hair(f.cv)}catch{}f.hair=h;if(face==f&&S.v=="result"&&/face|hair/.test(S.tab))upd()}
const prod=(p,x="")=>`<a href="${p.url}" target="_blank" rel="noopener">${title(p)}</a><span>${som(p.price)}, ${storeName(p.store)}${x}</span>`;
const card=(k,html)=>`<section class="card">${face?k=="brows"&&S.sample?`<div class="two">${view("br0",t("before"))}${view("br1",t("after"))}</div>`:view(k):""}<div>${html}</div></section>`;
const dots=(attr,l,on,hex,name)=>`<div class="dots">${l.map(k=>`<button data-${attr}="${k}" aria-label="${name(k)}" aria-pressed="${k==on}" style="background:${hex(k)}"></button>`).join("")}<span>${name(on)}</span></div>`;
const gone=()=>`<div class="gone"><h2>${two(t("gone_h"))}</h2><p>${t("gone_p")}</p>${btn("again","scan")}</div>`;
const TAB={
/* the answer first: her face before and after, then what changed, then why */
face(){const m=S.scan.m,ft=traits(m),now=hairNow(),g=picks("foundation")[0],col=SEASON[R().season][1],go=(tab,hex,k,v)=>`<li><button data-tab="${tab}"><i style="background:${hex}"></i><span><b>${t(k)}</b>${v}</span></button></li>`;
  return`<section class="top">${face?pair("all"):gone()}<div><h1>${t("rs_h")}</h1><p class="lead">${t("rs_p")}</p><ul class="what">${S.sample?go("hair",HAIRC.cocoa[0],"id_haircolor",cnH("cocoa")+", "+t("hl_on").toLowerCase()):go("hair",HAIRC[now][0],"id_haircolor",cnH(now))}${go("makeup",C[lipNow()][0],"t_makeup",cn(lipNow()))}${g?go("shades",g.p.hex,"found",OPEN_REPORTS?title(g.p):t("sh_two")):""}${go("color",C[col[0]][0],"wear",col.slice(0,3).map(cn).join(", "))}</ul><p class="note" role="status">${t(face&&face.hair===null?"hc_none":"rs_n")}</p></div></section>
  ${PARTS.map(k=>card(k,SHOW[k](m,ft))).join("")}${OPEN_REPORTS?`<section class="txt"><h2>${two(t("sk_h"))}</h2><p class="lead">${t("sk_p")}</p>${tipsOf([1,2,3,4].map(i=>[t("sk_"+i),t("sk_"+i+"p")]))}</section>`:`<section class="txt">${locked()}</section>`}`},
hair(){const now=hairNow(),h=HAIRC[now],st=SUITS[S.shape],one=k=>`<figure>${pic("h_"+k)}<figcaption><b>${L(HAIRN[k][0])}</b>${L(HAIRN[k][1])}</figcaption></figure>`;
  return`<section class="top">${face?face.hair===null?`<div class="two one">${view("hr0")}</div>`:pair("hr",cnH(now)):gone()}<div><h1>${two(t("hc_h"))}</h1>${S.sample?`<div class="seg">${[0,1].map(k=>`<button data-hl="${k}" aria-pressed="${!!S.hl==!!k}">${t(k?"hl_on":"hl_off")}</button>`).join("")}</div>`:""}${dots("hair",hairList(),now,k=>HAIRC[k][0],cnH)}<p class="lead">${t(S.sample&&S.hl?"hl_p":h[4]?"hc_light":"hc_dark")}</p><p class="note" role="status">${face?t(face.hair===undefined?"hc_wait":face.hair?"hc_note":"hc_none"):""}</p>${OPEN_REPORTS?tipsOf([[t("i_step"),t("i_step1")],[t("i_patch"),t("i_patch1")]]):""}</div></section>
  <section class="txt"><h2>${two(t("h_t"))}</h2><div class="hair">${st.slice(0,OPEN_REPORTS?3:1).map(one).join("")}</div>${OPEN_REPORTS?`<p class="note">${t("less")}: ${L(HAIRN[st[3]][0])}</p>`:""}</section>
  <section class="card" id="scarf">${scarfView(scarfNow(),wrapNow(),S.sample?0:1)}<div id="hjx">${scarfInfo()}</div></section>${OPEN_REPORTS?"":`<section class="txt">${locked()}</section>`}`},
makeup(){const s=SEASON[R().season],ft=traits(S.scan.m),f=FACE[S.shape],lips=LIPS[temp()],now=lipNow();
  const row=(k,hex,name,tip,cat)=>{const p=cat&&(near(cat,hex,1)[0]?.p||null);return`<article><i style="background:${hex}"></i><div><b>${t(k)}${name?`, ${name}`:""}</b><p>${tip}</p>${cat?p?`<div class="buy">${prod(p)}</div>`:`<small>${t("noprod")}</small>`:""}</div></article>`};
  return`<section class="top">${face?pair("mk",t(S.look=="day"?"mk_day":"mk_eve")):gone()}<div><h1>${two(t("mk_t"))}</h1><div class="seg">${["day","evening"].map(k=>`<button data-look="${k}" aria-pressed="${S.look==k}">${t(k=="day"?"mk_day":"mk_eve")}</button>`).join("")}</div><p class="lead">${t(S.look=="day"?"mk_day_p":"mk_eve_p")}</p><b class="lab">${t("mk_lip")}</b>${dots("lip",lips,now,k=>C[k][0],cn)}</div></section>
  <section class="txt"><h2>${two(t("mk_how"))}</h2>${OPEN_REPORTS?`<div class="mk">${row("brow","#5a4036","",L(f[2]))}${row("eye",C[s[3][3]][0],cn(s[3][3]),L(FEAT.set[ft.set])+" "+L(FEAT.lift[ft.lift]),"eyeshadow")}${row("blush",tones().blush,t("mk_match"),L(f[3]),"blush")}${row("bronz",tones().contour,t("mk_match"),L(f[4]),"bronzer")}${row("lip",C[now][0],cn(now),L(FEAT.lips[ft.lips]),"lip")}</div>`:locked()}</section>`},
shades(){const r=R(),mine=skin(r.d,r.u),open=OPEN_REPORTS;
  const row=cat=>`<h2>${t(WORD[cat])}</h2><div class="cards">`+picks(cat).map(({p,why,far},i)=>`<article class="shade"><div class="pair"><span style="background:${mine}">${t("you")}</span><span style="background:${p.hex}">${cat=="foundation"?i+1:""}</span></div><div class="inf">${p.img?`<img class="pk" src="${p.img}" alt="" loading="lazy">`:""}<small>${t(i?"test":"best")}</small>${open?`<a href="${p.url}" target="_blank" rel="noopener">${title(p)}</a>`:`<b class="blur" aria-hidden="true">xxxxxxxx xxxx 000</b>`}<span>${som(p.price)}, ${storeName(p.store)}${finName(p)}</span>${why?`<small>${whyText(why,p)}</small>`:""}${far?`<small class="warn">${t("far")}</small>`:""}</div></article>`).join("")+`</div>`;
  const more=cat=>{const l=near(cat,target(cat)),tg=target(cat);return`<h2>${t(WORD[cat])}</h2>`+(l.length?`<div class="cards">`+l.map(({p,g},i)=>`<article class="shade"><div class="pair"><span style="background:${tg}">${t("want")}</span><span style="background:${p.hex}"></span></div><div class="inf">${p.img?`<img class="pk" src="${p.img}" alt="" loading="lazy">`:""}<small>${t(i?"test":"best")}</small>${open?`<a href="${p.url}" target="_blank" rel="noopener">${title(p)}</a>`:`<b class="blur" aria-hidden="true">xxxxxxxx xxxx 000</b>`}<span>${som(p.price)}, ${storeName(p.store)}${finName(p)}</span>${g>45?`<small class="warn">${t("far2")}</small>`:""}</div></article>`).join("")+`</div>`:`<p class="note">${t("noprod")}</p>`)};
  const K=kit(),thumb=p=>p.img?`<img src="${p.img}" alt="" loading="lazy">`:`<i style="background:${p.hex}"></i>`;
  const kitBox=`<section class="txt kit"><h2 class="big">${t("kit_h")}</h2><p>${t("kit_p",{s:L(quizQ("skin")[2].find(o=>o[0]==S.a.skin)?.slice(1)||["","",""]).toLowerCase()||t("any").toLowerCase(),b:K.tot<1e9?som(K.tot):t("b3").toLowerCase()})}</p><ul>${K.items.map(({cat,p})=>`<li>${thumb(p)}<div><small>${t(WORD[cat])}</small>${open?`<a href="${p.url}" target="_blank" rel="noopener">${title(p)}</a>`:`<b class="blur" aria-hidden="true">xxxxxxxx xxxx 000</b>`}<span>${storeName(p.store)}${finName(p)}</span></div><b>${som(p.price)}</b></li>`).join("")}</ul><p class="sum"><span>${t("kit_sum")}</span><b>${som(K.sum)}</b></p>${K.sum>K.tot?`<p class="warn">${t("kit_over",{x:som(K.sum-K.tot)})}</p>`:""}</section>`;
  return`<section class="top">${face?`<div class="two one">${view("shades")}</div>`:gone()}<div>${head(t("sh_t"),t("sh_p"))}</div></section>${kitBox}
  <section class="txt">${row("foundation")}<p class="info">${t("jaw")}</p>${row("concealer")}<details class="set"><summary>${t("filter")}<small>${[finList(),budList(),stoList()].map((l,i)=>l.find(o=>o[0]==["finish:"+S.a.finish,"budget:"+S.a.budget,"store:"+S.a.store][i])?.[1]).concat(S.brands).filter(Boolean).join(", ")}</small></summary>${prefs()}${brandPick()}</details></section>
  <section class="txt"><h2 class="big">${t("sh_more")}</h2><p>${t("sh_more_p")}</p>${["lip","blush","bronzer","eyeshadow"].map(more).join("")}<p class="note">${t("few")}</p></section>
  ${open?`<section class="txt"><h2>${t("re_q")}</h2>${S.adj?`<p>${t("re_d")}</p>`:`<p>${t("re_p")}</p>${pills("adj",["light","dark","yellow","pink"].map(x=>[x,t(x)]),"")}`}<p class="note">${t("src")}</p></section>`:`<section class="txt">${locked()}<p class="note">${t("src")}</p></section>`}`},
color(){const s=SEASON[R().season],now=S.out||s[1][0],row=l=>`<div class="pal">${l.map(k=>`<button data-out="${k}" aria-pressed="${k==now}"><i style="background:${C[k][0]}"></i>${cn(k)}</button>`).join("")}</div>`,rest=["white","ivory","camel","mustard","orange","terracotta","burgundy","fuchsia","rose","lavender","royal","navy","teal","emerald","olive","black"].filter(k=>!s[1].includes(k)&&!s[2].includes(k));
  return`<section class="top">${face?`<div class="two one tall">${view("drape")}</div>`:gone()}<div>${head(t("wear"),t("co_p"))}<p class="info" role="status"><b>${cn(now)}.</b> ${s[1].includes(now)?t("o_y"):s[2].includes(now)?t("o_n",{c:cn(s[1][0])}):t("o_m")}</p><h3>${t("co_yes")}</h3>${row(s[1])}<h3>${t("co_no")}</h3>${row(s[2])}${OPEN_REPORTS?`<details><summary>${t("co_all")}</summary>${row(rest)}</details>`:""}</div></section>${OPEN_REPORTS?`<section class="txt"><h2>${two(t("de_h"))}</h2>${tipsOf(WEAR[S.shape].map((x,i)=>[t("de_"+(i+1)),L(x)]))}</section>`:""}`}
};
function panel(){
  if(!TAB[S.tab])S.tab="face";findHair();
  $("#panel").innerHTML=TAB[S.tab]()+`<section class="txt end">${S.sample?btn("sam_go","scan"):btn("share","share")}<p class="note">${FACE_API||S.sample?"":t("demo")}</p>${S.sample?"":`<p>${link("again","scan")} ${link("again_all","restart")} ${link("del","ask")}</p>`}</section>`;
  document.querySelectorAll(".tabs [data-tab]").forEach(b=>b.setAttribute("aria-current",b.dataset.tab==S.tab));
  fillScarf($("#panel"));if(face)fillViews($("#panel"),face,{m:S.scan.m,shape:S.shape},SEE);
}

/* ---------- moving between screens ---------- */
let demo1=null;
function draw(top){
  document.documentElement.lang=lang;if(!V[S.v]||(S.v!="hello"&&S.v!="scan"&&S.v!="camera"&&!S.scan))S.v="hello";
  if(/^(q|map)$/.test(S.v)&&!face)S.v=S.done?"result":"scan";
  app.innerHTML=V[S.v]();app.className="is-"+S.v;eye=null;
  if(top)scrollTo({top:0,behavior:"instant"});
  if(S.v=="hello")fillScarf(app);if(S.v=="hello")getSample().then(f=>{if(S.v!="hello"||!$("#v1"))return;demo1=Viewer($("#v1"),f);demo1.show("eyes",{m:SAMPLE.m,shape:SAMPLE.shape,label});
    fillViews(app,f,{m:SAMPLE.m,shape:SAMPLE.shape},SEE0)}).catch(()=>{});
  if(S.v=="q"&&face){eye=Viewer($("#eye"),face,()=>[10,10]);plainQ();showFace(eye,{part:Q_AT[steps()[S.i]]})}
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
function ask2(){$(".sheet").innerHTML=sheet();plainQ();$(".sheet").scrollTop=0;showFace(eye,{part:Q_AT[steps()[S.i]]})} // same picture, next question
const plainQ=()=>$(".ask").classList.toggle("bare",!LOOKS.includes(steps()[S.i]));
function finish(){S.done=true;S.tab="face";store().catch(()=>{});go("result")}
function wipeLocal(){Scan.stop();face=null;scanning=note="";ordered=false;S=fresh()}

/* ---------- the map: points appear on her face from top to bottom ---------- */
function mapping(){
  const c=$("#map"),x=c.getContext("2d"),f=face,ul=$(".read"),k=Math.min(2,devicePixelRatio||1),still=matchMedia("(prefers-reduced-motion:reduce)").matches,T=still?900:4200,t0=performance.now();let n=0;
  const says=[["f1",t("f1p")],["shape",L(FACE[S.shape][0])],["m_set",S.scan.m.set.toFixed(2)],["depth",S.scan.depth+" / 10"]];
  const order=f.p.slice(0,468).map((q,i)=>({...q,i})).sort((a,b)=>a.y-b.y),y0=order[0].y,y1=order[467].y;
  const frame=now=>{
    if(S.v!="map"||c!=$("#map"))return;const w=c.clientWidth,h=c.clientHeight;if(c.width!=w*k){c.width=w*k;c.height=h*k}
    const p=Math.min(1,(now-t0)/T),sc=Math.max(w/FACE_W,h/FACE_H)*(1+.06*p),ox=w/2-FACE_W*sc/2,oy=clamp(h*.5-FACE_H*sc*.5,h-FACE_H*sc,0),at=q=>[ox+q.x*FACE_W*sc,oy+q.y*FACE_H*sc];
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
  x.fillStyle="#fff";x.fillRect(0,0,1080,1350);
  const d=outline(S.shape).match(/ d="([^"]+)"/g).map(q=>new Path2D(q.slice(4,-1)));x.save();x.translate(240,70);x.scale(5,5);x.strokeStyle="#241a1e";x.lineWidth=.4;x.stroke(d[0]);x.globalAlpha=.55;x.lineWidth=.3;x.stroke(d[1]);x.restore();
  x.fillStyle="#fff";x.textBaseline="top";const fit=(q,y,z,col)=>{x.fillStyle=col;do{x.font="300 "+z+'px "Onest",sans-serif';z-=4}while(x.measureText(q).width>920);x.fillText(q,80,y)};
  fit(t("is_face",{x:L(FACE[S.shape][0])}).replace("|"," "),770,92,"#241a1e");fit(L(s[0]),885,64,"#75686d");
  s[1].forEach((k,i)=>{x.fillStyle=C[k][0];x.beginPath();x.arc(130+i*128,1080,50,0,7);x.fill()});x.fillStyle="#241a1e";x.font='400 44px "Onest",sans-serif';x.fillText("Porla",80,1220);
  dlg.innerHTML=`<img alt="Porla" src="${c.toDataURL("image/jpeg",.92)}"><p class="note">${t("hold")}</p>${btn("close","close")}`;dlg.showModal();
}
const say=k=>{const e=document.getElementById("cp");if(e)e.textContent=k?t(k):""};
const own=()=>{const d=load()?.S;return d?.done&&!d.sample?d:null};
const ACT={
  home(){go("hello")},
  scan(){note="";if(S.sample){const d=own();S=d?{...fresh(),...d}:{...fresh(),key:S.key};face=null}go("scan")},
  scarf(){ACT.sample().then(()=>{S.tab="hair";save();panel();$("#scarf")?.scrollIntoView({block:"center"})})},
  sample(){const key=S.key||load()?.S?.key;S={...sampleState(),key};face=null;return getSample().then(f=>{face=f;go("result")}).catch(()=>go("result"))},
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
const upd=()=>{const o=[...document.querySelectorAll("#panel details")].map(d=>d.open),y=scrollY;panel();document.querySelectorAll("#panel details").forEach((d,i)=>d.open=!!o[i]);scrollTo({top:y,behavior:"instant"})};
const changed=()=>{save();store().catch(()=>{});upd()};
const mark=(b)=>b.parentNode.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x==b));
document.addEventListener("input",e=>{const r=e.target.closest(".slide input");if(!r)return;const f=r.closest("figure");f.style.setProperty("--x",r.value+"%");f.querySelector(".view").viewer?.cutAt(r.value/100)});
document.addEventListener("click",e=>{
  const g=e.target.closest("[data-go]");if(g){document.getElementById(g.dataset.go)?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth",block:"start"});return}
  const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.act)ACT[d.act]();
  else if(d.lang){lang=d.lang;const y=scrollY;if(!/hello|scan/.test(S.v))save();draw();scrollTo({top:y,behavior:"instant"})}
  else if(d.pair){mark(b);document.querySelectorAll(".duo").forEach(e=>e.classList.toggle("on",e.dataset.k==d.pair))}
  else if(d.demo){document.querySelectorAll("[data-demo]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.demo==d.demo));demo1?.show(d.demo,{m:SAMPLE.m,shape:SAMPLE.shape,label});$("#demotip").textContent=demoTip(d.demo);const r=$("#v1").getBoundingClientRect();if(r.top<56)scrollBy({top:r.top-72,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}
  else if(d.ans){S.a[d.k]=d.ans;next()}
  else if(d.pick){const[k,v]=d.pick.split(":");S.a[k]=v;save();ask2()}
  else if(d.tone||d.fail){if(S.a.fail=="none")delete S.a.fail;if(d.tone)S.a.fshade=+d.tone;else S.a.fail=d.fail;S.a.fshade&&S.a.fail?next():ask2()}
  else if(d.scan){S.scan.depth=+d.scan;save();ask2()}
  else if(d.tab){if(S.tab==d.tab)return;S.tab=d.tab;push();save();panel();scrollTo({top:0,behavior:"instant"})}
  else if(d.hair){S.hair=d.hair;save();upd()}
  else if(d.hl){S.hl=d.hl=="1";save();upd()}
  else if(d.scarf||d.wrap){if(d.wrap)S.wrap=d.wrap;else S.scarf=d.scarf;save();const c=$("#scarf canvas"),x=$("#hjx");if(!c||!x)return upd(); // same canvas, so the old picture stays until the new one is ready
    c.dataset.veil=scarfNow();c.dataset.hj=wrapNow();c.setAttribute("aria-label",t("hj_"+wrapNow())+", "+cn(scarfNow()));x.innerHTML=scarfInfo();drawScarf(c);x.querySelector(d.wrap?`[data-wrap="${d.wrap}"]`:`[data-scarf="${d.scarf}"]`)?.focus({preventScroll:true})}
  else if(d.look){S.look=d.look;S.lip=null;save();upd()}
  else if(d.lip){S.lip=d.lip;save();upd()}
  else if(d.out){S.out=d.out;save();upd();scrollTo({top:0,behavior:"smooth"})}
  else if(d.set){const[k,v]=d.set.split(":");S.a[k]=v;S.brands=S.brands.filter(x=>brandList().includes(x));S.v=="q"?(save(),ask2()):changed()}
  else if("brand" in d){S.brands=!d.brand?[]:S.brands.includes(d.brand)?S.brands.filter(x=>x!=d.brand):[...S.brands,d.brand];changed()}
  else if(d.tier){S.tier=d.tier;ordered=false;save();const y=scrollY;draw();scrollTo({top:y,behavior:"instant"})}
  else if(d.adj){S.adj=d.adj;changed()}
});
document.addEventListener("change",e=>{if(e.target.id=="facefile"&&e.target.files[0])photo(e.target.files[0])});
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

