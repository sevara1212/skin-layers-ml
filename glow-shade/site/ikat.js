/* Draws khan-atlas (ikat) silk on a canvas: every thread is one thin column, slid up or down a little,
   which gives the feathered edges of the real cloth.
   weave(canvas, {ground, rings:[outer..inner], pip, u: motif width in px, seed}) */
function weave(cv,o){
  const w=cv.clientWidth||cv.width,h=cv.clientHeight||cv.height,k=Math.min(devicePixelRatio||1,2);
  cv.width=w*k;cv.height=h*k;const x=cv.getContext("2d");x.scale(k,k);
  const U=o.u||150,H=U*1.9,T=Math.round(1.6*k)/k,rings=o.rings,n=rings.length;let s=o.seed||7;
  const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  // slow drift shared by neighbouring threads, plus a small slip of its own
  const wave=Array.from({length:Math.ceil(w/14)+3},()=>rnd()-.5);
  x.fillStyle=o.ground;x.fillRect(0,0,w,h);
  for(let i=0;i*T<w;i++){
    const X=i*T,f=X/14,a=Math.floor(f),g=f-a,slip=(wave[a]*(1-g)+wave[a+1]*g)*U*.16+(rnd()-.5)*U*.11;
    const col=Math.floor(X/U),dx=Math.abs((X/U-col)*2-1),off=(col%2)*H/2; // dx: 0 in the middle of a motif, 1 at its edge
    for(let r=Math.floor((-off-H)/H)-1;r*H+off<h+H;r++){
      const cy=r*H+off+slip;
      // nested almonds: ring j reaches b wide; its half-height follows a pointed curve
      for(let j=0;j<n;j++){const b=1-j*(.86/n);if(dx<b){const q=dx/b,ht=H*.46*(1-j*(.8/n))*(1-Math.pow(q,1.55));x.fillStyle=rings[j];x.fillRect(X,cy-ht,T,ht*2)}}
      if(o.pip&&dx<.13){const ht=U*.13*(1-dx/.13);x.fillStyle=o.pip;x.fillRect(X,cy-ht,T,ht*2)}
      // small combs in the gaps between almonds
      if(dx>.72){const q=(1-dx)/.28,ht=U*.2*(1-q)+2,gy=cy+H/2;x.fillStyle=o.comb||rings[1];x.fillRect(X,gy-ht,T,ht*2);if(q<.55){x.fillStyle=o.pip||rings[0];x.fillRect(X,gy-ht*.45,T,ht*.9)}}
    }
    if(i%2){x.fillStyle="rgba(255,255,255,.05)";x.fillRect(X,0,T*.6,h)} // silk sheen
  }
}
