/* Face report: measures proportions from scan points, picks what suits the shape, and draws it.
   No beauty score and no list of flaws, on purpose. */
const SHAPES=["oval","round","square","heart","oblong","diamond"];
const mp=(p,i,w,h)=>[p[i].x*w,p[i].y*h],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function measure(p,w,h){
  const P=i=>mp(p,i,w,h),D=(a,b)=>dist(P(a),P(b)),cheek=D(234,454);
  const long=D(10,152)/cheek,jaw=D(172,397)/cheek,fore=D(54,284)/cheek,chin=D(148,377)/cheek;
  const eyeW=(D(33,133)+D(263,362))/2,set=D(133,362)/eyeW;
  // tilt of the eyes relative to the line between their inner corners
  const tilt=(a,b)=>Math.atan2(P(a)[1]-P(b)[1],Math.abs(P(a)[0]-P(b)[0]))*180/Math.PI,roll=Math.atan2(P(362)[1]-P(133)[1],P(362)[0]-P(133)[0])*180/Math.PI;
  const lift=(tilt(133,33)+tilt(362,263))/2;
  const brow=(D(105,159)+D(334,386))/2/eyeW,lips=D(0,17)/D(61,291),upper=D(0,13)/Math.max(1,D(14,17));
  return{long,jaw,fore,chin,set,lift,roll,brow,lips,upper};
}
const median=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
const average=ms=>Object.fromEntries(Object.keys(ms[0]).map(k=>[k,median(ms.map(m=>m[k]))]));
function shapeOf(m){
  if(m.long>1.36)return"oblong";
  if(m.jaw>.86&&m.long<1.27)return"square";
  if(m.long<1.17)return"round";
  if(m.fore-m.jaw>.09)return"heart";
  if(m.fore<.8&&m.jaw<.8)return"diamond";
  return"oval";
}
const traits=m=>({set:m.set<.95?"close":m.set>1.2?"wide":"even",lift:m.lift>5?"up":m.lift<0?"down":"level",lips:m.upper<.62?"lower":m.upper>1.05?"upper":"equal"});

/* hairstyles: back length, front, waves. first three suit the shape best, the last one suits it least */
const HAIR={
  layers:{back:228,wave:.5,front:"middle"},waves:{back:214,wave:1.6,front:"side"},curtain:{back:204,wave:.7,front:"curtain"},
  lob:{back:176,wave:.3,front:"middle"},lobwave:{back:176,wave:1.5,front:"side"},bob:{back:150,wave:0,front:"middle"},bangs:{back:192,wave:.8,front:"bangs"},
  bun:{up:"bun",front:"loose"},pony:{up:"pony",front:"sleek"},straight:{back:234,wave:0,front:"middle"},half:{back:216,wave:1,up:"half",front:"loose"},
  scarf_soft:{scarf:"soft"},scarf_high:{scarf:"high"},scarf_side:{scarf:"side"}};
const SUITS={oval:["layers","lob","bun","bangs"],round:["waves","pony","curtain","bob"],square:["waves","curtain","half","straight"],heart:["lobwave","curtain","waves","pony"],oblong:["bangs","lobwave","curtain","straight"],diamond:["curtain","lobwave","half","pony"]};
const SCARF={oval:"scarf_soft",round:"scarf_high",square:"scarf_soft",heart:"scarf_soft",oblong:"scarf_side",diamond:"scarf_side"};

/* a drawn head: used for hairstyles, for the sample report and when there was no scan */
const FORM={oval:[33,37,28,92],round:[34,40,33,82],square:[36,38,35,86],heart:[38,37,23,88],oblong:[32,34,28,104],diamond:[28,39,25,92]};
const spline=(p,close)=>{let d=`M${p[0]}`;const n=p.length,g=i=>close?p[(i+n)%n]:p[clamp(i,0,n-1)];for(let i=0;i<(close?n:n-1);i++){const a=g(i-1),b=g(i),c=g(i+1),e=g(i+2);d+=`C${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6} ${c[1]-(e[1]-b[1])/6} ${c[0]} ${c[1]}`}return d+(close?"Z":"")};
const shade=(h,k)=>"#"+[1,3,5].map(i=>clamp(Math.round(parseInt(h.slice(i,i+2),16)*k),0,255).toString(16).padStart(2,"0")).join("");
function head(style,shape,o){
  const[f,c,j,l]=FORM[shape],s=HAIR[style]||{},hair=o.hair,dk=shade(hair,.72),lt=shade(hair,1.35),sk=o.skin,sh=shade(sk,.86),top=54,chin=top+l,W=c+15,e=top+l*.45;
  const face=spline([[100,top],[100+f*.72,top+7],[100+f,top+l*.24],[100+c,top+l*.5],[100+j,top+l*.8],[100+j*.42,chin-3],[100,chin],[100-j*.42,chin-3],[100-j,top+l*.8],[100-c,top+l*.5],[100-f,top+l*.24],[100-f*.72,top+7]],1);
  let back="",front="",over="",tails="";
  if(s.back){const w=s.wave||0,b=s.back,side=q=>[.3,.5,.7,.88,1].map((t,i)=>[100+q*(W+(i%2?1:-.6)*w*5+(b>190?i*2.2:0)),70+(b-70)*t]);
    back=`<path fill="${dk}" d="${spline([[100,28],[100+W*.72,38],[100+W,68],...side(1),[100+W*.45,b+(w?5:2)],[100,b-6],[100-W*.45,b+(w?5:2)],...side(-1).reverse(),[100-W,68],[100-W*.72,38]],1)}"/>`+
      [-1,1].map(q=>[.5,.8].map(m=>`<path fill="none" stroke="${lt}" stroke-width="1.4" opacity=".45" d="${spline([[100+q*W*m,60],[100+q*(W*m+4+w*3),100],[100+q*(W*m-w*3+2),140],[100+q*(W*m+w*3+3),b-12]])}"/>`).join("")).join("")}
  if(s.back>180){const w=s.wave,b=s.back,y=t=>96+(b-96)*t;tails=[1,-1].map(q=>`<path fill="${hair}" d="${spline([[100+q*(W+1),84],[100+q*(W+3+w*4),y(.35)],[100+q*(W-w*5),y(.62)],[100+q*(W+3+w*4),y(.85)],[100+q*(W-8),b],[100+q*(W-20),y(.9)],[100+q*(W-16-w*4),y(.62)],[100+q*(W-19+w*3),y(.35)],[100+q*(c-2),92]],1)}"/>`).join("")}
  if(s.up)back+=s.up=="bun"?`<circle cx="139" cy="${chin-8}" r="21" fill="${dk}"/><path d="M128 ${chin-14}q12-10 22 2M126 ${chin-4}q14-8 26 4" fill="none" stroke="${lt}" stroke-width="1.6" opacity=".6"/>`:s.up=="pony"?`<path fill="${dk}" d="${spline([[104,30],[132,14],[158,30],[164,80],[156,140],[168,182],[146,166],[138,120],[142,74],[128,44]],1)}"/><circle cx="118" cy="28" r="8" fill="${lt}"/>`:`<circle cx="100" cy="24" r="15" fill="${dk}"/>`;
  if(s.up)back+=`<path fill="${hair}" d="${spline([[100,32],[100+c*.85,42],[100+c+5,72],[100+c+3,e+8],[100,e],[100-c-3,e+8],[100-c-5,72],[100-c*.85,42]],1)}"/>`;
  const lock=(q,px,inn,end)=>`<path fill="${hair}" d="${spline([[px,36],[100+q*W*.66,38],[100+q*(W+1),72],[100+q*(W+2),end],[100+q*(c-1),end-4],[100+q*(c-3),e-4],[100+q*inn,top+13],[px,top-3]],1)}"/>`;
  const cap=`<path fill="${hair}" d="${spline([[100,34],[100+c*.8,42],[100+c+4,72],[100+c+1,e],[100+f-1,top+15],[100+f*.5,top+3],[100,top+1],[100-f*.5,top+3],[100-f+1,top+15],[100-c-1,e],[100-c-4,72],[100-c*.8,42]],1)}"/>`;
  const end=Math.min(s.back||120,132);
  if(s.front=="middle")front=lock(1,100,f*.62,end)+lock(-1,100,f*.62,end);
  if(s.front=="side")front=lock(1,86,f*.5,end)+lock(-1,86,f*.8,end);
  if(s.front=="curtain")front=lock(1,100,f*.5,end)+lock(-1,100,f*.5,end)+[1,-1].map(q=>`<path fill="${lt}" opacity=".9" d="${spline([[100+q,42],[100+q*f*.6,top+6],[100+q*(c-2),e+5],[100+q*(c+7),e+18],[100+q*(c+4),e-8],[100+q*f*.75,top-4]],1)}"/>`).join("");
  if(s.front=="bangs")front=lock(1,100,f*.9,end)+lock(-1,100,f*.9,end)+`<path fill="${hair}" d="M${100-f-1} ${top+12}Q100 ${top-24} ${100+f+1} ${top+12}L${100+f*.8} ${e-13}Q100 ${e-8} ${100-f*.8} ${e-13}Z"/>`;
  if(s.front=="sleek")front=cap;
  if(s.front=="loose")front=cap+[1,-1].map(q=>`<path fill="none" stroke="${hair}" stroke-width="3.4" stroke-linecap="round" d="M${100+q*(f-6)} ${top+10}Q${100+q*(c+9)} ${e} ${100+q*(c+2)} ${chin-12}"/>`).join("");
  if(s.scarf){const col=o.scarf||"#2333d6",d2=shade(col,.78),up=s.scarf=="high"?14:0;
    back=`<path fill="${d2}" d="${spline([[100,28-up],[148,44-up],[158,92],[160,150],[182,236],[18,236],[40,150],[42,92],[52,44-up]],1)}"/>`;
    over=`<path fill="${col}" fill-rule="evenodd" d="${spline([[100,30-up],[144,46-up],[152,94],[146,146],[150,206],[100,226],[50,206],[54,146],[48,94],[56,46-up]],1)}${spline([[100,top+1],[100+f*.8,top+8],[100+c-2,e],[100+j+1,top+l*.8],[100,chin-1],[100-j-1,top+l*.8],[100-c+2,e],[100-f*.8,top+8]],1)}"/><path fill="none" stroke="${d2}" stroke-width="2" d="${s.scarf=="side"?`M56 140Q100 182 152 128M60 160Q110 200 150 150`:`M58 ${chin}Q100 ${chin+40} 142 ${chin}M62 ${chin+20}Q100 ${chin+58} 138 ${chin+20}`}"/>`}
  const brow=o.brow||shade(hair,.9),bx=c*.45,lips=o.lip||"#b8605a";
  return `<svg viewBox="0 0 200 236" aria-hidden="true">${back}<path fill="${sh}" d="M84 ${chin-18}h32v26q2 14 40 20q24 5 30 26v30H14v-30q6-21 30-26q38-6 40-20z"/><path fill="${o.wear||"#fff"}" d="M56 ${chin+24}Q100 ${chin+66} 144 ${chin+24}l14 5q22 6 28 25v40H14v-40q6-19 28-25z"/><path fill="${sk}" d="${face}"/>${o.blush?[1,-1].map(q=>`<ellipse cx="${100+q*c*.58}" cy="${e+16}" rx="11" ry="7" fill="${o.blush}" opacity=".45" transform="rotate(${q*-24} ${100+q*c*.58} ${e+16})"/>`).join(""):""}
  ${[1,-1].map(q=>`<path d="M${100+q*(bx-9)} ${e-8}q${q*9}-5 ${q*19} 0" fill="none" stroke="${brow}" stroke-width="2.6" stroke-linecap="round"/><path d="M${100+q*(bx-7)} ${e+2}q${q*8} 5 ${q*16}-1" fill="none" stroke="#2b1c18" stroke-width="2.2" stroke-linecap="round"/>`).join("")}
  <path d="M100 ${e+6}q-3 9-4 14q4 3 8 0" fill="none" stroke="${shade(sk,.7)}" stroke-width="1.5" stroke-linecap="round"/><path d="M${100-c*.32} ${top+l*.77}q${c*.18}-5 ${c*.32}-2q${c*.14}-3 ${c*.32} 2q-${c*.3} 9-${c*.64} 0z" fill="${lips}"/>${tails}${front}${over}</svg>`;
}

/* drawings on top of her own picture. f={cv,p}: picture and points stay in memory only */
const LINE={oval:[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109],
  lips:[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185],mouth:[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191]};
const ZONES={ // where contour goes for each shape
  oval:[[234,93,132],[454,323,361]],round:[[127,234,93,132,58,172],[356,454,323,361,288,397]],square:[[58,172,136,150],[288,397,365,379]],
  heart:[[103,54,21,162],[332,284,251,389]],oblong:[[103,67,109,10,338,297,332],[176,148,152,377,400]],diamond:[[162,127,234],[389,356,454]]};
function cropFace(f){ // keep the face and a margin around it, in the same 4:5 frame every time
  const w=f.cv.width,h=f.cv.height,xs=LINE.oval.map(i=>f.p[i].x*w),ys=LINE.oval.map(i=>f.p[i].y*h),fw=Math.max(...xs)-Math.min(...xs),cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
  const W=Math.min(w,h*.8,fw*2),H=W*1.25,X=clamp(cx-W/2,0,w-W),Y=clamp(cy-H*.53,0,h-H),cv=document.createElement("canvas"),k=Math.max(1,720/W);
  cv.width=W*k;cv.height=H*k;cv.getContext("2d").drawImage(f.cv,X,Y,W,H,0,0,cv.width,cv.height);
  return{cv,p:f.p.map(q=>({x:(q.x*w-X)/W,y:(q.y*h-Y)/H}))};
}
function paint(out,f,view,o){
  const w=f.cv.width,h=f.cv.height,x=out.getContext("2d");out.width=w;out.height=h;x.drawImage(f.cv,0,0);
  const P=i=>mp(f.p,i,w,h),mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],size=dist(P(234),P(454)),lw=Math.max(1.5,size/130);
  const trace=(ids,close)=>{x.beginPath();ids.forEach((i,n)=>x[n?"lineTo":"moveTo"](...P(i)));if(close)x.closePath()};
  const soft=(c,rx,ry,rot,col,al)=>{x.save();x.translate(...c);x.rotate(rot);x.scale(rx,ry);const g=x.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col+al);g.addColorStop(.5,col+Math.round(parseInt(al,16)*.6).toString(16).padStart(2,"0"));g.addColorStop(1,col+"00");x.fillStyle=g;x.beginPath();x.arc(0,0,1,0,7);x.fill();x.restore()};
  const dot=(p,r=size/60)=>{x.beginPath();x.arc(...p,r,0,7);x.fill()};
  if(view=="shape"){
    x.strokeStyle="#fff";x.lineWidth=lw;trace(LINE.oval,1);x.stroke();
    x.strokeStyle="#ff5a3c";for(const[a,b]of[[10,152],[54,284],[234,454],[172,397]]){x.beginPath();x.moveTo(...P(a));x.lineTo(...P(b));x.stroke()}
    x.fillStyle="#ff5a3c";[10,152,54,284,234,454,172,397].forEach(i=>dot(P(i)));
  }
  if(view=="brows"){ // from the edge of the nose past the inner corner, the iris and the outer corner of the eye
    for(const[wing,inn,iris,outn,browI,browM,browO]of[[129,133,468,33,55,52,46],[358,362,473,263,285,282,276]]){
      const a=P(wing);[[inn,browI],[iris,browM],[outn,browO]].forEach(([e,b])=>{const q=P(f.p[e]?e:inn),B=P(b),t=n=>(q[1]-a[1])?(B[1]-size*.03-a[1])/(q[1]-a[1]):1.4,end=mix(a,q,clamp(t(),1,2.6));x.strokeStyle="#fff";x.lineWidth=lw;x.beginPath();x.moveTo(...a);x.lineTo(...end);x.stroke();x.fillStyle="#ff5a3c";dot(end,size/48)});
    }
  }
  if(view=="makeup"){
    x.globalCompositeOperation="multiply";x.filter=`blur(${size*.012}px)`;x.lineCap=x.lineJoin="round";
    x.strokeStyle=o.contour+"a0";x.lineWidth=size*.075;x.save();trace(LINE.oval,1);x.clip();ZONES[o.shape].forEach(z=>{trace(z);x.stroke()});x.restore();x.filter="none";
    const flat=o.shape=="oblong",lifted=/round|square|heart/.test(o.shape); // lengthened faces: straight across; wide faces: lifted to the temple
    for(const[a,b]of[[50,127],[280,356]]){const c=mix(P(a),P(b),lifted?.3:flat?.08:.18),ang=Math.atan2(P(b)[1]-P(a)[1],P(b)[0]-P(a)[0]);soft(c,size*.17,size*.09,flat?0:ang,o.blush,"d0")}
    x.fillStyle=o.lip+"85";x.beginPath();for(const r of[LINE.lips,LINE.mouth]){r.forEach((i,n)=>x[n?"lineTo":"moveTo"](...P(i)));x.closePath()}x.fill("evenodd");
    x.globalCompositeOperation="soft-light";for(const i of[117,346,6,197,0])soft(P(i),size*(i==117||i==346?.1:.035),size*(i==0?.02:.045),0,"#ffffff","d0");
    x.globalCompositeOperation="source-over";
  }
  if(view=="shades"){ // the two suggested shades, striped across the lower cheek to the jaw
    const right=dist(P(1),P(454))>=dist(P(1),P(234)),a=P(right?425:205),b=P(right?397:172);
    o.hex.forEach((c,n)=>{const s=(n-.5)*size*.13,p=[a[0]+s*.5,a[1]+s*-.1],q=[b[0]+s*.75-(right?1:-1)*size*.09,b[1]-size*.02];x.lineCap="round";x.lineWidth=size*.085;x.strokeStyle=c+"e6";x.beginPath();x.moveTo(...p);x.lineTo(...q);x.stroke();x.fillStyle="#fff";x.font=`600 ${size*.06}px "Golos Text",sans-serif`;x.textAlign="center";x.textBaseline="top";x.fillStyle="#14163d";x.fillText(n+1,q[0],q[1]-size*.03)});
  }
}
