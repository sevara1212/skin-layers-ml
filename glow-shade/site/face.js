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

/* hairstyles by photo name: the first three suit the shape best, the last one suits it least */
const SUITS={oval:["layers","lobwave","bun","bangs"],round:["waves","pony","frame","bob"],square:["waves","frame","lobwave","straight"],heart:["lobwave","frame","waves","pony"],oblong:["bangs","lobwave","waves","straight"],diamond:["frame","lobwave","bangs","pony"]};
const SCARF={oval:"scarf_soft",round:"scarf_high",square:"scarf_soft",heart:"scarf_soft",oblong:"scarf_side",diamond:"scarf_side"};
/* hijab looks and the fabric each is pictured in; per face shape, best first (the first three get the "suits you" mark) */
const HIJAB={turk:"satin",flat:"satin",wrap:"jersey",tail:"jersey",loose:"chiffon",cross:"chiffon",knot:"crinkle",fall:"crinkle"};
const HIJAB_FOR={round:["turk","tail","loose","flat","cross","wrap","fall","knot"],square:["loose","tail","turk","cross","fall","flat","knot","wrap"],oval:["wrap","loose","turk","cross","tail","knot","fall","flat"],heart:["knot","fall","cross","loose","wrap","tail","flat","turk"],oblong:["fall","knot","wrap","cross","flat","loose","turk","tail"],diamond:["fall","loose","knot","cross","wrap","flat","tail","turk"]};

/* outline of each face shape: half widths of forehead, cheeks, jaw, and the length */
const FORM={oval:[33,37,28,92],round:[34,40,33,82],square:[36,38,35,86],heart:[38,37,23,88],oblong:[32,34,28,104],diamond:[28,39,25,92]};
const spline=(p,close)=>{let d=`M${p[0]}`;const n=p.length,g=i=>close?p[(i+n)%n]:p[clamp(i,0,n-1)];for(let i=0;i<(close?n:n-1);i++){const a=g(i-1),b=g(i),c=g(i+1),e=g(i+2);d+=`C${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6} ${c[1]-(e[1]-b[1])/6} ${c[0]} ${c[1]}`}return d+(close?"Z":"")};
function outline(shape){
  const[f,c,j,l]=FORM[shape],y=t=>8+l*t,p=[[60,8],[60+f*.72,14],[60+f,y(.24)],[60+c,y(.5)],[60+j,y(.8)],[60+j*.42,y(1)-3],[60,y(1)],[60-j*.42,y(1)-3],[60-j,y(.8)],[60-c,y(.5)],[60-f,y(.24)],[60-f*.72,14]];
  return`<svg viewBox="0 0 120 122" aria-hidden="true"><path class="o" d="${spline(p,1)}"/><path class="l" d="M60 8V${y(1)}M${60-f} ${y(.24)}H${60+f}M${60-c} ${y(.5)}H${60+c}M${60-j} ${y(.8)}H${60+j}"/></svg>`;
}

/* ---------- her picture. f={cv,p}: picture and points stay in memory only ---------- */
const LINE={oval:[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109],
  lips:[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185],mouth:[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191],
  lidR:[33,246,161,160,159,158,157,173,133],lowR:[155,154,153,145,144,163,7],foldR:[190,56,28,27,29,30,247,130],
  lidL:[263,466,388,387,386,385,384,398,362],lowL:[382,381,380,374,373,390,249],foldL:[414,286,258,257,259,260,467,359],
  browR:[70,63,105,66,107,55,65,52,53,46],browL:[300,293,334,296,336,285,295,282,283,276]};
const SKIN_AT=[50,280,205,425,151,199]; // where the scan reads skin color
const ZONES={ // where contour goes for each shape
  oval:[[234,93,132],[454,323,361]],round:[[127,234,93,132,58,172],[356,454,323,361,288,397]],square:[[58,172,136,150],[288,397,365,379]],
  heart:[[103,54,21,162],[332,284,251,389]],oblong:[[103,67,109,10,338,297,332],[176,148,152,377,400]],diamond:[[162,127,234],[389,356,454]]};
const FACE_W=1000,FACE_H=1250; // every picture is cut to 4:5 and drawn in these units
function cropFace(f){
  const w=f.cv.width,h=f.cv.height,xs=LINE.oval.map(i=>f.p[i].x*w),ys=LINE.oval.map(i=>f.p[i].y*h),fw=Math.max(...xs)-Math.min(...xs),cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
  const W=Math.min(w,h*.8,fw*2.15),H=W*1.25,X=clamp(cx-W/2,0,w-W),Y=clamp(cy-H*.5,0,h-H),cv=document.createElement("canvas"),k=clamp(1000/W,1,1.6);
  cv.width=W*k;cv.height=H*k;cv.getContext("2d").drawImage(f.cv,X,Y,W,H,0,0,cv.width,cv.height);
  return{cv,p:f.p.map(q=>({x:(q.x*w-X)/W,y:(q.y*h-Y)/H}))};
}
const mid2=(a,b,t=.5)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const blushAt=(P,shape)=>[[50,127],[280,356]].map(([a,b])=>({c:mid2(P(a),P(b),/round|square|heart/.test(shape)?.32:shape=="oblong"?.1:.2),r:shape=="oblong"?0:Math.atan2(P(b)[1]-P(a)[1],P(b)[0]-P(a)[0])}));

/* new color for a piece of cloth: keeps its folds and light */
function cloth(x,w,h,mask,hex){
  const c=document.createElement("canvas"),y=c.getContext("2d");c.width=w;c.height=h;y.imageSmoothingQuality="high";y.drawImage(mask,0,0,w,h);const M=y.getImageData(0,0,w,h).data,I=x.getImageData(0,0,w,h),D=I.data,L=i=>.3*D[i]+.59*D[i+1]+.11*D[i+2],s=[];
  for(let i=0;i<D.length;i+=404)if(M[i+3]>200)s.push(L(i));if(!s.length)return;s.sort((a,b)=>a-b);const med=s[s.length>>1],rgb=[1,3,5].map(n=>parseInt(hex.slice(n,n+2),16));
  for(let i=0;i<D.length;i+=4)if(M[i+3]){const r=L(i)/med,k=r<1?r**1.1:1+(r-1)*.3,a=M[i+3]/255,hi=0;for(let n=0;n<3;n++)D[i+n]+=(Math.min(255,rgb[n]*k*.97+hi)-D[i+n])*a}
  x.putImageData(I,0,0)}

/* color on her picture. mode: makeup, hair, brows, shades, drape, or several joined with + */
function paint(out,f,mode,o){
  const w=f.cv.width,h=f.cv.height,x=out.getContext("2d");out.width=w;out.height=h;x.drawImage(o.base||f.cv,0,0,w,h); // base: a finished photo of the example model
  const P=i=>mp(f.p,i,w,h),size=dist(P(234),P(454)),has=k=>mode.split("+").includes(k);
  /* draws small and stretches back: a soft edge that works in every browser */
  const soft=(k,how,al,draw)=>{const c=document.createElement("canvas"),y=c.getContext("2d");c.width=Math.ceil(w/k);c.height=Math.ceil(h/k);y.scale(c.width/w,c.height/h);y.lineCap=y.lineJoin="round";draw(y);x.save();x.imageSmoothingQuality="high";x.globalCompositeOperation=how;x.globalAlpha=al;x.drawImage(c,0,0,w,h);x.restore()};
  const run=(y,ids,close,add)=>{if(!add)y.beginPath();ids.forEach((i,n)=>y[n?"lineTo":"moveTo"](...(Array.isArray(i)?i:P(i))));if(close)y.closePath()};
  const glow=(y,c,rx,ry,rot,col)=>{y.save();y.translate(...c);y.rotate(rot);y.scale(rx,ry);const g=y.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col+"ff");g.addColorStop(.45,col+"99");g.addColorStop(1,col+"00");y.fillStyle=g;y.beginPath();y.arc(0,0,1,0,7);y.fill();y.restore()};
  if(has("makeup")){
    const eve=o.look=="evening",noEye=y=>{y.beginPath();y.rect(0,0,w,h);for(const s of["R","L"])run(y,[...LINE["lid"+s],...LINE["low"+s]],1,1);y.clip("evenodd")};
    // even skin first: her own average color, thin, leaving eyes, brows and lips alone
    const tone=SKIN_AT.map(i=>{const[a,b]=P(i);return x.getImageData(clamp(a|0,0,w-1),clamp(b|0,0,h-1),1,1).data}).sort((a,b)=>a[1]-b[1])[3];
    soft(size/40,"source-over",eve?.34:.24,y=>{y.fillStyle=`rgb(${Math.min(255,tone[0]+12)},${Math.min(255,tone[1]+10)},${Math.min(255,tone[2]+2)})`;y.beginPath();run(y,LINE.oval,1,1);for(const k of[["lidR","lowR"],["lidL","lowL"]])run(y,[...LINE[k[0]],...LINE[k[1]]],1,1);run(y,LINE.browR,1,1);run(y,LINE.browL,1,1);run(y,LINE.lips,1,1);y.fill("evenodd")});
    soft(size/16,"multiply",eve?.5:.32,y=>{y.save();run(y,LINE.oval,1);y.clip();y.strokeStyle=o.contour;y.lineWidth=size*.1;ZONES[o.shape].forEach(z=>{run(y,z);y.stroke()});y.restore()});
    soft(4,"multiply",eve?.46:.36,y=>{for(const b of blushAt(P,o.shape))glow(y,b.c,size*.19,size*.1,b.r-Math.sign(b.c[0]-P(1)[0])*.25,o.blush)});
    soft(size/70,"multiply",eve?.85:.5,y=>{noEye(y);y.fillStyle=eve?"#7a4a44":o.eye;for(const s of["R","L"]){run(y,[...LINE["lid"+s],...LINE["fold"+s]],1);y.fill()}});
    if(eve)soft(size/60,"multiply",.75,y=>{noEye(y);for(const[a,b]of[[33,247],[263,467]])glow(y,mid2(P(a),P(b),.4),size*.085,size*.055,0,"#6a3f3c")});
    if(eve)soft(size/90,"screen",.5,y=>{noEye(y);for(const i of[159,386])glow(y,[P(i)[0],P(i)[1]-size*.022],size*.04,size*.016,0,"#d9a878")}); // shimmer on the lid
    soft(size/300,"multiply",eve?.75:.5,y=>{y.strokeStyle="#1d1210";y.lineWidth=size*.0028;for(const[l,out,inn]of[["lidR",33,133],["lidL",263,362]]){const q=LINE[l].map(P),sg=Math.sign(P(out)[0]-P(inn)[0]),len=size*(eve?.026:.018);for(let n=0;n<4;n++)for(const t of[0,.35,.7]){const a=mid2(q[n],q[n+1],t),k=1-(n+t)/5;y.beginPath();y.moveTo(...a);y.quadraticCurveTo(a[0]+sg*len*.5*k,a[1]-len*.25,a[0]+sg*len*(.35+.6*k),a[1]-len*(.35+.4*k));y.stroke()}}}); // outer lashes
    soft(size/260,"multiply",eve?.92:.6,y=>{y.fillStyle="#2a1713";for(const[s,out,inn]of[["R",33,133],["L",263,362]]){const l=LINE["lid"+s],a=P(out),b=P(inn),dx=a[0]-b[0],dy=a[1]-b[1],L=Math.hypot(dx,dy),t=eve?.2:.09,sg=Math.sign(dx),up=[dy/L*sg,-dx/L*sg],tip=[a[0]+dx*t+up[0]*L*t*.75,a[1]+dy*t+up[1]*L*t*.75],th=eve?.055:.03;
      const low=l.map(i=>P(i)),top=low.map((q,n)=>{const k=th*L*(1-n/(low.length-1))**.7;return[q[0]+up[0]*k,q[1]+up[1]*k]});run(y,[tip,...low,...top.reverse()],1);y.fill()}});
    soft(size/110,"multiply",.2,y=>{y.fillStyle="#4a3026";for(const s of["R","L"]){run(y,LINE["brow"+s],1);y.fill()}});
    soft(size/200,"multiply",eve?.6:.5,y=>{y.fillStyle=o.lip;y.beginPath();run(y,LINE.lips,1,1);run(y,LINE.mouth,1,1);y.fill("evenodd")});
    soft(size/200,"source-over",eve?.44:.26,y=>{y.fillStyle=o.lip;y.beginPath();run(y,LINE.lips,1,1);run(y,LINE.mouth,1,1);y.fill("evenodd")});
    soft(4,"soft-light",.4,y=>{for(const i of[117,346])glow(y,P(i),size*.12,size*.075,0,"#ffffff");glow(y,P(6),size*.022,size*.1,0,"#ffffff");glow(y,mid2(P(14),P(17),.45),size*.06,size*.016,0,"#ffffff")});
  }
  if(has("lips")){soft(size/200,"multiply",.5,y=>{y.fillStyle=o.lip;y.beginPath();run(y,LINE.lips,1,1);run(y,LINE.mouth,1,1);y.fill("evenodd")});soft(size/200,"source-over",.22,y=>{y.fillStyle=o.lip;y.beginPath();run(y,LINE.lips,1,1);run(y,LINE.mouth,1,1);y.fill("evenodd")})}
  if(has("hair")&&f.hair){ // new color, same light and shine: each pixel keeps its own brightness
    const c=document.createElement("canvas"),y=c.getContext("2d");c.width=w;c.height=h;y.imageSmoothingQuality="high";for(let n=0;n<9;n++)y.drawImage(f.hair,(n%3-1)*w*.004,((n/3|0)-1)*w*.004,w,h);const M=y.getImageData(0,0,w,h).data;
    const I=x.getImageData(0,0,w,h),D=I.data,L=i=>.3*D[i]+.59*D[i+1]+.11*D[i+2],s=[];for(let i=0;i<D.length;i+=404)if(M[i+3]>200)s.push(L(i));
    if(s.length>20){s.sort((a,b)=>a-b);const med=Math.max(10,s[s.length>>1]),rgb=[1,3,5].map(n=>parseInt(o.hex.slice(n,n+2),16));
      for(let i=0;i<D.length;i+=4){const m=M[i+3]/255,l=L(i),inside=clamp((m-.8)/.18,0,1),a=clamp((m-.08)/.3,0,1)*(1-(1-inside)*clamp((l-med-22)/60,0,1))*(1-clamp((l-med-90)/60,0,1)); // at the edge, anything brighter than hair is wall or skin
        if(a){const k=clamp((l/med)**.6,.35,1.2),g=Math.max(0,l-med*1.35)*.75;for(let n=0;n<3;n++)D[i+n]+=(Math.min(255,rgb[n]*k*.92+g)-D[i+n])*a*.86}}
      x.putImageData(I,0,0)}
  }
  if(has("brows"))soft(size/110,"multiply",.24,y=>{y.fillStyle="#3a2a24";for(const s of["R","L"]){const b=LINE["brow"+s].map(P),top=b.slice(0,5),low=b.slice(5),t=mid2(top[0],low[4],.5);run(y,[t,...top,...low],1);y.fill()}});
  if(has("shades")){ // both suggested shades, striped from the lower cheek to the jaw
    const right=dist(P(1),P(454))>=dist(P(1),P(234)),a=P(right?425:205),b=P(right?397:172),sg=right?1:-1;
    o.hex.forEach((c,n)=>{const s=(n-.5)*size*.15,p=[a[0]+s*.7+sg*size*.04,a[1]-s*sg*.1],q=[b[0]+s*.7-sg*size*.13,b[1]+size*.01-s*sg*.3];soft(size/170,"source-over",.93,y=>{y.lineWidth=size*.095;y.strokeStyle=c;y.beginPath();y.moveTo(...p);y.lineTo(...q);y.stroke()})});
  }
  if(has("drape")){
    if(f.shirt)cloth(x,w,h,f.shirt,o.hex); // the example: her own top in that color
    else{const c=P(152),n=size*.36,top=c[1]+size*.06,dip=c[1]+size*.25,side=c[1]+size*.2; // a plain cloth under her chin, the way color tests are done
      x.beginPath();x.moveTo(0,h);x.lineTo(0,side);x.bezierCurveTo(c[0]*.35,side-size*.03,c[0]-n*1.25,top+size*.14,c[0]-n,top);x.bezierCurveTo(c[0]-n*.75,dip,c[0]-n*.3,dip,c[0],dip);x.bezierCurveTo(c[0]+n*.3,dip,c[0]+n*.75,dip,c[0]+n,top);x.bezierCurveTo(c[0]+n*1.25,top+size*.14,w-(w-c[0])*.35,side-size*.03,w,side);x.lineTo(w,h);x.closePath();
      x.save();x.shadowColor="#00000055";x.shadowBlur=size*.05;x.fillStyle=o.hex;x.fill();x.restore()}
  }
}

/* measuring lines for each part of the face. Returns svg and labels [x,y,text] */
function lines(f,part,m,shape){
  const P=i=>mp(f.p,i,FACE_W,FACE_H),size=dist(P(234),P(454)),r=v=>v.map(n=>n.toFixed(1)).join(" "),seg=(a,b,c="")=>`<path class="${c}" pathLength="1" d="M${r(a)}L${r(b)}"/>`,poly=(ids,c="")=>`<path class="${c}" pathLength="1" d="${spline(ids.map(P),1)}"/>`,pts=l=>l.map(q=>`<path class="pt" d="M${r(q)}h.01"/>`).join("");
  let s="",tags=[];
  if(part=="face"){
    s=poly(LINE.oval)+[[10,152],[54,284],[234,454],[172,397]].map(([a,b])=>seg(P(a),P(b),"in")).join("")+pts([10,152,54,284,234,454,172,397].map(P));
    tags=[[P(10),m.long.toFixed(2)],[P(454),"1.00"],[P(397),m.jaw.toFixed(2)],[P(284),m.fore.toFixed(2)]];
  }
  if(part=="eyes"){
    for(const k of["R","L"])s+=poly([...LINE["lid"+k],...LINE["low"+k]])+`<g class="sm">${pts([...LINE["lid"+k],...LINE["low"+k]].map(P))}</g>`;
    const a=P(133),b=P(362),ang=Math.atan2(b[1]-a[1],b[0]-a[0]),ca=Math.cos(ang),sa=Math.sin(ang),far=size*.4,lift=v=>`${v>0?"+":""}${v.toFixed(0)}°`,up=(q,d)=>[q[0]+sa*d,q[1]-ca*d];
    s+=seg([a[0]-ca*far,a[1]-sa*far],[b[0]+ca*far,b[1]+sa*far],"dash")+seg(up(mid2(a,b),size*.3),up(mid2(a,b),-size*.22),"dash")+seg(P(468),P(473),"in");
    tags=[[up(mid2(a,b),size*.02),"× "+m.set.toFixed(2)],[up(mid2(P(468),P(473)),size*.2),"IPD "+(dist(P(468),P(473))/size).toFixed(2)]];
    for(const[out,inn,top,bot,iris,ring,brow,sg]of[[33,133,159,145,468,469,105,-1],[263,362,386,374,473,474,334,1]]){
      const o=P(out),n=P(inn),t=P(top),u=P(bot),c=P(iris),B=P(brow),v=[o[0]-n[0],o[1]-n[1]],deg=Math.atan2(-(v[1]*ca-v[0]*sa),Math.abs(v[0]*ca+v[1]*sa))*57.3,w=dist(o,n),hh=dist(t,u),end=mid2(n,o,1.35),foot=[B[0]+(t[1]-B[1])*sa,t[1]];
      s+=seg(n,end)+seg(t,u,"in")+seg(B,foot,"in")+[o,n].map(q=>seg(up(q,size*.2),up(q,-size*.14),"dash")).join("")+`<circle class="in" cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${dist(c,P(ring)).toFixed(1)}"/>`+pts([o,n,c,t,u,B]);
      tags.push([sg>0?end:[end[0]-size*.1,end[1]],lift(deg)],[[u[0]-size*.075,u[1]+size*.075],"H/W "+(hh/w).toFixed(2)],[[B[0]+size*.01,(B[1]+t[1])/2+size*.03],"↕ "+(dist(B,foot)/hh).toFixed(1)]);
    }
  }
  if(part=="brows")for(const[wing,inn,iris,out,a,b,c]of[[129,133,468,33,55,105,46],[358,362,473,263,285,334,276]]){
    const o=P(wing);[[inn,a],[iris,b],[out,c]].forEach(([e,t],n)=>{const q=P(e),B=P(t),k=n==2?1.45:clamp((B[1]-size*.035-o[1])/(q[1]-o[1]),1,2.4),end=mid2(o,q,k);s+=seg(o,end,"in")+pts([end]);if(wing==358)tags.push([end,String(n+1)])});
  }
  if(part=="cheeks"){
    for(const b of blushAt(P,shape))s+=`<ellipse class="fill" cx="${b.c[0].toFixed(1)}" cy="${b.c[1].toFixed(1)}" rx="${(size*.17).toFixed(1)}" ry="${(size*.095).toFixed(1)}" transform="rotate(${(b.r*57.3).toFixed(1)} ${r(b.c)})"/>`;
    s+=ZONES[shape].map(z=>`<path class="dash" d="${spline(z.map(P))}"/>`).join("");
    tags=[[blushAt(P,shape)[1].c,"blushp"],[P(ZONES[shape][1][ZONES[shape][1].length-1]),"contp"]];
  }
  if(part=="lips"){
    s=poly(LINE.lips)+poly(LINE.mouth,"in")+seg(P(61),P(291),"dash")+seg(P(0),P(17),"in")+pts([61,291,0,17].map(P));
    tags=[[P(291),m.upper.toFixed(2)]];
  }
  if(part=="skin"||part=="shades")s=part=="skin"?SKIN_AT.map(i=>`<circle cx="${P(i)[0].toFixed(1)}" cy="${P(i)[1].toFixed(1)}" r="${(size*.055).toFixed(1)}"/>`).join("")+pts(SKIN_AT.map(P)):"";
  if(part=="hair")s=poly(LINE.oval,"dash");
  if(part=="shades"){const right=dist(P(1),P(454))>=dist(P(1),P(234)),b=P(right?397:172),sg=right?1:-1;tags=[0,1].map(n=>{const k=(n-.5)*size*.15;return[[b[0]+k*.7-sg*size*.13,b[1]+size*.06-k*sg*.3],String(n+1),1]})}
  return{s,tags};
}
const LOOK_AT={ // points to bring into view, and how much air to leave around them
  face:[[10,152,234,454],1.3],eyes:[[70,300,33,263,145,374],1.28],brows:[[70,300,105,334,2],1.3],cheeks:[[234,454,9,152],1.12],lips:[[61,291,0,17],2.1],skin:[[10,152,234,454],1.15],hair:[[],1],haircolor:[[],1],browfix:[[70,300,105,334,2],1.3],makeup:[[10,152,234,454],1.22],shades:[[234,454,6,152],1.1],color:[[],1]};

/* one picture that moves: zooms to a part, draws lines, shows color */
function Viewer(el,f,pad=()=>[0,0]){
  el.innerHTML=`<div class="stage"><canvas class="ph"></canvas><canvas class="mk"></canvas><svg viewBox="0 0 ${FACE_W} ${FACE_H}" aria-hidden="true"></svg></div><div class="tags"></div>`;
  const st=el.querySelector(".stage"),ph=el.querySelector(".ph"),mk=el.querySelector(".mk"),svg=el.querySelector("svg"),tg=el.querySelector(".tags");let part="face",split=0,tags=[],T0=[1,0,0];
  ph.width=f.cv.width;ph.height=f.cv.height;ph.getContext("2d").drawImage(f.cv,0,0);
  function place(){
    const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;const[top,bot]=pad(),[ids,air]=LOOK_AT[part],cover=Math.max(w/FACE_W,h/FACE_H);let s=cover,cx=FACE_W/2,cy=FACE_H/2;
    if(ids.length){const q=ids.map(i=>mp(f.p,i,FACE_W,FACE_H)),xs=q.map(v=>v[0]),ys=q.map(v=>v[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);cx=(a+b)/2;cy=(c+d)/2;s=Math.max(cover,Math.min(w/((b-a)*air),(h-top-bot)/((d-c)*air),cover*3.2))}
    const tx=clamp(w/2-cx*s,w-FACE_W*s,0),ty=clamp(top+(h-top-bot)/2-cy*s,h-FACE_H*s,0);T0=[s,tx,ty];
    st.style.transform=`translate(${tx}px,${ty}px) scale(${s})`;cut();
    [...tg.children].forEach((e,i)=>{const[q,,on]=tags[i];e.style.transform=`translate(${clamp(tx+q[0]*s,on?14:4,w-(on?14:e.offsetWidth+20))}px,${clamp(ty+q[1]*s,top+30,h-bot-14)}px)`});
  }
  const cut=()=>{mk.style.clipPath=split?`inset(0 0 0 ${clamp((el.clientWidth*split-T0[1])/T0[0],0,FACE_W)}px)`:"none"};
  const ro=new ResizeObserver(()=>{if(!el.isConnected)return ro.disconnect();st.classList.add("still");place();requestAnimationFrame(()=>st.classList.remove("still"))});ro.observe(el);
  return{f,cutAt(v){split=v;cut()},
    show(to,o={}){ // o: m, shape, label(text), mode, paint options
      part=to;const g=lines(f,to,o.m,o.shape);svg.innerHTML=g.s;tags=g.tags;tg.innerHTML=tags.map(([,x,on])=>`<span class="${on?"on":""}">${o.label?o.label(x):x}</span>`).join("");
      mk.hidden=!o.mode;if(o.mode)paint(mk,f,o.mode,o);split=o.split||0;place();
    }
  };
}
