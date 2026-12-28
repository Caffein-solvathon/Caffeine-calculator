/* Isolated educational scenario; no personal storage. */
function demoResidual(dose, intake, bed, half) {
 if (![dose,intake,bed,half].every(Number.isFinite)||dose<0||half<=0||bed<intake) throw new RangeError("invalid scenario");
 return dose*2**(-(bed-intake)/half);
}
if(typeof module!=="undefined") module.exports={demoResidual};
if(typeof document!=="undefined"){
 const $=id=>document.getElementById(id);
 const ids=["demoDose","demoOld","demoNew","demoBed","demoDay","demoHalf"];
 const hour=s=>{if(!/^\d{2}:\d{2}$/.test(s))return NaN;const [h,m]=s.split(":").map(Number);return h+m/60};
 function render(){
  const dose=Number($("demoDose").value),old=hour($("demoOld").value),alt=hour($("demoNew").value),bed=hour($("demoBed").value)+24*Number($("demoDay").value),half=Number($("demoHalf").value);
  const graph=$("demoGraph");graph.replaceChildren();
  try{
   if(!$("demoDose").value||dose>1000)throw Error();
   const a=demoResidual(dose,old,bed,half),b=demoResidual(dose,alt,bed,half);
   $("demoA").textContent=a.toFixed(1)+" mg";$("demoB").textContent=b.toFixed(1)+" mg";
   $("demoMessage").textContent=dose===0?"가상 섭취량 0 mg": "변경 후 추정 잔류량 "+Math.abs((b-a)/a*100).toFixed(1)+"% "+(b<a?"감소":b>a?"증가":"차이 없음");
   const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 340 110");svg.setAttribute("width","100%");svg.setAttribute("role","img");svg.setAttribute("aria-label","취침 시 잔류량 비교");
   for(const [i,v,label,color] of [[0,a,"기존","#b45309"],[1,b,"변경","#0f766e"]]){
    const y=12+i*48;const rect=document.createElementNS(svg.namespaceURI,"rect");for(const [k,x] of Object.entries({x:55,y,width:220*v/Math.max(a,b,1),height:22,rx:4,fill:color}))rect.setAttribute(k,x);svg.append(rect);
    for(const [x,t] of [[5,label],[280,v.toFixed(1)]]){const e=document.createElementNS(svg.namespaceURI,"text");e.setAttribute("x",x);e.setAttribute("y",y+16);e.setAttribute("fill","currentColor");e.setAttribute("font-size","12");e.textContent=t;svg.append(e)}
   }graph.append(svg);
  }catch{$("demoA").textContent=$("demoB").textContent="—";$("demoMessage").textContent="함량과 시각을 확인하세요. 취침은 두 섭취 시각 이후여야 합니다."}
 }
 if($("demoPreset")){for(const id of ids)$(id).addEventListener("input",render);$("demoPreset").onclick=()=>{["80","18:00","10:00","23:00","0","5"].forEach((v,i)=>$(ids[i]).value=v);render()};render()}
}