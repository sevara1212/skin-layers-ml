/* Face scan. Runs entirely in the browser: finds the face, checks light and position,
   reads skin color from cheeks, forehead and chin over many frames. No image is stored or sent. */
const Scan=(()=>{
  let ready=null,stream=null,raf=0;
  const SPOTS=[50,280,205,425,151,199]; // left/right cheek, lower cheeks, forehead, chin
  const NEED=20;                         // good frames for a full reading
  function load(){
    return ready||(ready=(async()=>{
      const base=new URL("scan/",document.baseURI).href,{FaceLandmarker,FilesetResolver}=await import(base+"vision_bundle.mjs");
      const files=await FilesetResolver.forVisionTasks(base.slice(0,-1)),r=await fetch(base+"face_landmarker.bin");
      if(!r.ok)throw Error("model "+r.status);
      return FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer:new Uint8Array(await r.arrayBuffer()),delegate:"CPU"},runningMode:"IMAGE",numFaces:1});
    })().catch(e=>{ready=null;throw e}));
  }
  const lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  function lab(r,g,b){
    r=lin(r);g=lin(g);b=lin(b);const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
    const x=f((.4124*r+.3576*g+.1805*b)/.95047),y=f(.2126*r+.7152*g+.0722*b),z=f((.0193*r+.1192*g+.9505*b)/1.08883);
    return[116*y-16,500*(x-y),200*(y-z)];
  }
  const mid=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
  /* ITA angle, the standard lightness scale for skin, turned into depth 1 to 10 */
  const SCALE=[[62,1],[50,2],[42,3],[34,4],[26,5],[17,6],[6,7],[-10,8],[-30,9],[-55,10]];
  function depthOf(L,b){
    const ita=Math.atan2(L-50,Math.max(b,1))*180/Math.PI;
    if(ita>=62)return 1;if(ita<=-55)return 10;
    for(let i=1;i<SCALE.length;i++)if(ita>=SCALE[i][0]){const[a,p]=SCALE[i-1],[c,q]=SCALE[i];return p+(a-ita)/(a-c)*(q-p)}
  }
  function read(lm,cv){ // one frame -> {say} when something must change, or {rgb} when it is usable
    const p=lm.detect(cv).faceLandmarks?.[0];if(!p)return{say:"none"};
    const w=cv.width,h=cv.height,wide=Math.hypot((p[454].x-p[234].x)*w,(p[454].y-p[234].y)*h),turn=(p[1].x-p[234].x)/(p[454].x-p[234].x);
    if(p[10].y<.01||p[152].y>.99||p[234].x<0||p[454].x>1)return{say:"center",p};
    if(wide<Math.min(w,h)*.26)return{say:"near",p};
    if(turn<.33||turn>.67)return{say:"front",p};
    const x=cv.getContext("2d",{willReadFrequently:true}),rad=Math.max(3,Math.round(wide*.045)),spots=[];let blown=0,all=0;
    for(const i of SPOTS){
      const X=Math.round(p[i].x*w)-rad,Y=Math.round(p[i].y*h)-rad;if(X<0||Y<0||X+2*rad>w||Y+2*rad>h)continue;
      const d=x.getImageData(X,Y,2*rad,2*rad).data,px=[];
      for(let j=0;j<d.length;j+=4){px.push([d[j],d[j+1],d[j+2]]);all++;if(d[j]>250&&d[j+1]>235)blown++}
      px.sort((a,b)=>a[1]-b[1]);const keep=px.slice(px.length*.25|0,Math.ceil(px.length*.75)); // drop shine, pores and hairs
      spots.push([0,1,2].map(c=>keep.reduce((n,q)=>n+q[c],0)/keep.length));
    }
    if(spots.length<4)return{say:"center",p};
    const rgb=[0,1,2].map(c=>mid(spots.map(q=>q[c]))),[L,a,b]=lab(...rgb),side=lab(...spots[0])[0]-lab(...spots[1])[0],hue=Math.atan2(b,a)*180/Math.PI;
    const f=x.getImageData(0,0,w,h).data;let room=0;for(let j=0;j<f.length;j+=160)room+=f[j+1];room/=f.length/160;
    if(blown/all>.12)return{say:"bright",p};
    if(room<42||L<18)return{say:"dark",p};
    if(Math.abs(side)>14)return{say:"even",p};
    if(hue>80||b>38)return{say:"yellow",p};
    if(hue<22)return{say:"tint",p};
    return{rgb,L,a,b,hue,p,w,h};
  }
  function sum(good){
    const L=mid(good.map(g=>g.L)),b=mid(good.map(g=>g.b)),hue=mid(good.map(g=>g.hue)),rgb=[0,1,2].map(c=>Math.round(mid(good.map(g=>g.rgb[c]))));
    return{depth:Math.round(depthOf(L,b)),hex:"#"+rgb.map(v=>v.toString(16).padStart(2,"0")).join(""),lean:hue>63?1:hue<48?-1:0,frames:good.length,m:average(good.map(g=>measure(g.p,g.w,g.h)))};
  }
  const shrink=(src,w,h,cv=document.createElement("canvas"),max=480)=>{const k=Math.min(1,max/Math.max(w,h));cv.width=w*k;cv.height=h*k;cv.getContext("2d",{willReadFrequently:true}).drawImage(src,0,0,cv.width,cv.height);return cv};
  function stop(){cancelAnimationFrame(raf);clearTimeout(raf);stream?.getTracks().forEach(t=>t.stop());stream=null}
  /* where her hair is, for trying hair colors. Loaded only when she opens that page */
  let seg=null;
  async function hair(src){
    await(seg||(seg=(async()=>{
      const base=new URL("scan/",document.baseURI).href,{ImageSegmenter,FilesetResolver}=await import(base+"vision_bundle.mjs"),files=await FilesetResolver.forVisionTasks(base.slice(0,-1)),r=await fetch(base+"hair_segmenter.bin");
      if(!r.ok)throw Error("model "+r.status);
      return ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetBuffer:new Uint8Array(await r.arrayBuffer()),delegate:"CPU"},runningMode:"IMAGE",outputCategoryMask:false,outputConfidenceMasks:true});
    })().catch(e=>{seg=null;throw e})));
    const r=(await seg).segment(src),m=r.confidenceMasks[r.confidenceMasks.length-1],a=m.getAsFloat32Array(),cv=document.createElement("canvas");cv.width=m.width;cv.height=m.height;
    const x=cv.getContext("2d"),d=x.createImageData(m.width,m.height);let all=0;for(let i=0;i<a.length;i++){d.data[i*4+3]=a[i]*255;all+=a[i]}
    x.putImageData(d,0,0);r.close();return all/a.length>.03?cv:null; // null: hair is covered or out of the picture
  }
  return{
    load,stop,hair,
    /* camera: tell(state, progress 0..1) on every frame; resolves with the reading */
    async live(video,tell){
      stop();
      if(!navigator.mediaDevices?.getUserMedia)throw Error("nocamera");
      const mine=stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:1280},height:{ideal:960}},audio:false});
      video.srcObject=mine;await video.play();tell("load",0);
      const lm=await load(),good=[],cv=document.createElement("canvas");
      return new Promise((ok,no)=>{
        const tick=()=>{
          if(stream!=mine)return no(Error("stopped"));
          try{
            const r=video.videoWidth?read(lm,shrink(video,video.videoWidth,video.videoHeight,cv)):{say:"load"};
            if(r.rgb)good.push(r);tell(r.say||"ok",good.length/NEED);
            if(good.length>=NEED){const pic=shrink(video,video.videoWidth,video.videoHeight,undefined,1600),last=lm.detect(pic).faceLandmarks?.[0];stop();return ok({...sum(good),face:last?{cv:pic,p:last}:null})}
          }catch(e){stop();return no(e)}
          raf=setTimeout(tick,110);
        };tick();
      });
    },
    /* a photo instead of the camera */
    async photo(file){
      const im=await createImageBitmap(file),lm=await load(),pic=shrink(im,im.width,im.height,undefined,1600),r=read(lm,pic);im.close();
      return r.rgb?{...sum([r]),face:{cv:pic,p:r.p}}:{say:r.say};
    }
  };
})();
