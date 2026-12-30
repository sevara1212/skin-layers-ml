/* ---------- rules: answers -> result (no AI, same in every run) ---------- */
const DEPTH=["#f6e0d0","#f0d2bc","#e8c3a6","#deb18f","#d19f7a","#bd8862","#a06f4c","#80563a","#62402b","#452c1f"];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function analyze(a,adj,scan){ // scan: {depth,lean} from the camera, or nothing
  const W={metal:{gold:1,silver:-1},vein:{green:1.5,blue:-1.5},sun:{tan:.5,burn:-.5},white:{cream:1,bright:-1},lips:{nude:.5,pink:-.5},flush:{peach:.5,pink:-.5},extra:{warm:2,cool:-2}};
  let s=0,abs=0; for(const k in W){const v=W[k][a[k]]||0;s+=v;abs+=Math.abs(v)}
  if(scan?.lean){s+=scan.lean*.75;abs+=.75} // the camera only leans the result, light changes color too
  /* current foundation is the strongest signal: too yellow means she is cooler than it, too pink means warmer */
  const f=a.fail; if(f=="yellow"){s-=2;abs+=2} if(f=="pink"){s+=2;abs+=2}
  let u=s>=1.5?"warm":s<=-1.5?"cool":"neutral";
  if(a.vein!="blue"&&a.sun=="tan"&&f=="pink"&&a.metal!="silver")u="olive";
  const agree=abs?Math.abs(s)/abs:0;
  let c=u=="neutral"?.75-.05*abs:.5+.35*agree; if(a.fshade==null)c-=.08; if(a.extra)c=Math.max(c,.62);
  let d=a.fshade!=null?a.fshade:({burn:2,mix:4,tan:5}[a.sun]||4); if(f=="light")d++;  if(f=="dark")d--;
  if(scan){const gap=Math.abs(scan.depth-d);if(a.fshade==null)d=scan.depth;else{d=Math.round(d*.6+scan.depth*.4);c+=gap<=1?.07:gap>=3?-.08:0}}
  const deep=/black|dbrown/.test(a.hair)&&a.eye=="dark",lean=u=="cool"||(u=="neutral"&&s<0);
  const season=lean?(deep&&u=="cool"?"deep_winter":"soft_summer"):(deep&&u!="neutral"?"deep_autumn":a.hair=="light"?"bright_spring":"soft_autumn");
  /* free re-match: moves the shade one step, never the color season */
  if(adj=="light")d++; if(adj=="dark")d--;
  if(adj=="yellow")u=u=="neutral"?"cool":"neutral"; if(adj=="pink")u={cool:"neutral",neutral:"warm",warm:"olive",olive:"warm"}[u];
  d=clamp(d,1,10);
  return{u,d,season,conf:clamp(c,.3,.85)};
}
function skin(d,u){const h=DEPTH[d-1],n=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),k={warm:[3,1,-9],cool:[1,-5,5],olive:[-7,1,-9],neutral:[0,0,0]}[u];return"#"+n.map((v,i)=>clamp(v+k[i],0,255).toString(16).padStart(2,"0")).join("")}

