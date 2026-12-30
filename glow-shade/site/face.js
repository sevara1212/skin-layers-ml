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

/* outline of each face shape: half widths of forehead, cheeks, jaw, and the length */
const FORM={oval:[33,37,28,92],round:[34,40,33,82],square:[36,38,35,86],heart:[38,37,23,88],oblong:[32,34,28,104],diamond:[28,39,25,92]};
const spline=(p,close)=>{let d=`M${p[0]}`;const n=p.length,g=i=>close?p[(i+n)%n]:p[clamp(i,0,n-1)];for(let i=0;i<(close?n:n-1);i++){const a=g(i-1),b=g(i),c=g(i+1),e=g(i+2);d+=`C${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6} ${c[1]-(e[1]-b[1])/6} ${c[0]} ${c[1]}`}return d+(close?"Z":"")};
function outline(shape){
  const[f,c,j,l]=FORM[shape],y=t=>8+l*t,p=[[60,8],[60+f*.72,14],[60+f,y(.24)],[60+c,y(.5)],[60+j,y(.8)],[60+j*.42,y(1)-3],[60,y(1)],[60-j*.42,y(1)-3],[60-j,y(.8)],[60-c,y(.5)],[60-f,y(.24)],[60-f*.72,14]];
  return`<svg viewBox="0 0 120 122" aria-hidden="true"><path class="o" d="${spline(p,1)}"/><path class="l" d="M60 8V${y(1)}M${60-f} ${y(.24)}H${60+f}M${60-c} ${y(.5)}H${60+c}M${60-j} ${y(.8)}H${60+j}"/></svg>`;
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
  const P=i=>mp(f.p,i,w,h),mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],size=dist(P(234),P(454)),lw=Math.max(1.2,size/220);
  const trace=(ids,close)=>{x.beginPath();ids.forEach((i,n)=>x[n?"lineTo":"moveTo"](...P(i)));if(close)x.closePath()};
  const soft=(c,rx,ry,rot,col,al)=>{x.save();x.translate(...c);x.rotate(rot);x.scale(rx,ry);const g=x.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col+al);g.addColorStop(.5,col+Math.round(parseInt(al,16)*.6).toString(16).padStart(2,"0"));g.addColorStop(1,col+"00");x.fillStyle=g;x.beginPath();x.arc(0,0,1,0,7);x.fill();x.restore()};
  const dot=(p,r=size/75)=>{x.beginPath();x.arc(...p,r,0,7);x.fill()};
  if(view=="shape"){
    x.strokeStyle="#fff";x.lineWidth=lw;trace(LINE.oval,1);x.stroke();
    x.strokeStyle="#ffffff";for(const[a,b]of[[10,152],[54,284],[234,454],[172,397]]){x.beginPath();x.moveTo(...P(a));x.lineTo(...P(b));x.stroke()}
    x.fillStyle="#ffffff";[10,152,54,284,234,454,172,397].forEach(i=>dot(P(i)));
  }
  if(view=="brows"){ // from the edge of the nose past the inner corner, the iris and the outer corner of the eye
    for(const[wing,inn,iris,outn,browI,browM,browO]of[[129,133,468,33,55,52,46],[358,362,473,263,285,282,276]]){
      const a=P(wing);[[inn,browI],[iris,browM],[outn,browO]].forEach(([e,b])=>{const q=P(f.p[e]?e:inn),B=P(b),t=n=>(q[1]-a[1])?(B[1]-size*.03-a[1])/(q[1]-a[1]):1.4,end=mix(a,q,clamp(t(),1,2.6));x.strokeStyle="#fff";x.lineWidth=lw;x.beginPath();x.moveTo(...a);x.lineTo(...end);x.stroke();x.fillStyle="#ffffff";dot(end,size/48)});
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
    o.hex.forEach((c,n)=>{const s=(n-.5)*size*.13,p=[a[0]+s*.5,a[1]+s*-.1],q=[b[0]+s*.75-(right?1:-1)*size*.09,b[1]-size*.02];x.lineCap="round";x.lineWidth=size*.085;x.strokeStyle=c+"e6";x.beginPath();x.moveTo(...p);x.lineTo(...q);x.stroke();x.fillStyle="#fff";x.font=`600 ${size*.06}px "Onest",sans-serif`;x.textAlign="center";x.textBaseline="top";x.fillStyle="#35202a";x.fillText(n+1,q[0],q[1]-size*.03)});
  }
}
