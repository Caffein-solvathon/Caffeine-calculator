/* Single-page analysis UI. All personal records stay in the browser. */
function mountAnalysis(ctx){
 const {$,getRecords,getSelected,getHalf,resize}=ctx;
 const store="caffeine-calendar-analysis-v1:"+location.pathname;
 let profile=null,sleeps=[],completed={},storageOK=true,fitCache=null,fitKey="",realAnalysis=null;
 const timeOK=x=>typeof x==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);
 const dayOK=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(timestamp(x,"00:00"))&&kstDay(timestamp(x,"00:00"))===x;
 const validProfile=p=>p&&["teen","adult"].includes(p.age)&&Number.isFinite(p.weight)&&p.weight>=1&&p.weight<=300&&timeOK(p.bed)&&timeOK(p.wake)&&p.bed!==p.wake;
 const validSleep=r=>r&&dayOK(r.day)&&dayOK(r.bedDay)&&timeOK(r.bed)&&timeOK(r.wake)&&typeof r.natural==="boolean"&&timestamp(r.day,r.wake)<=Date.now()&&timestamp(r.day,r.wake)-timestamp(r.bedDay,r.bed)<=24*3600000&&duration(timestamp(r.bedDay,r.bed),timestamp(r.day,r.wake),0,0)>0;
 try{const raw=localStorage.getItem(store);if(raw){const data=JSON.parse(raw);profile=validProfile(data.profile)?data.profile:null;sleeps=Array.isArray(data.sleeps)?data.sleeps.filter(validSleep).map(r=>({day:r.day,bedDay:r.bedDay,bed:r.bed,wake:r.wake,natural:r.natural,latency:Number.isInteger(r.latency)&&r.latency>=0&&r.latency<=240?r.latency:null,factors:["none","yes"].includes(r.factors)?r.factors:"unknown",flags:Array.isArray(r.flags)?r.flags.filter(x=>["Stress","Nap","Schedule","Health","Other"].includes(x)):[]})):[];completed=data.completed&&typeof data.completed==="object"&&!Array.isArray(data.completed)?data.completed:{}}}catch{storageOK=false}
 function save(){if(ctx.isDemo?.())return true;try{localStorage.setItem(store,JSON.stringify({profile,sleeps,completed}));return true}catch{storageOK=false;return false}}
 function notice(id,msg,error=false){$(id).textContent=msg;$(id).className=error?"status error":"status"}
 function fmt(ms){return new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(ms))}
 const n=(v,d=1)=>Number(v.toFixed(d)).toLocaleString("ko-KR",{maximumFractionDigits:d});
 const hours=r=>duration(timestamp(r.bedDay,r.bed),timestamp(r.day,r.wake),0,0);
 const sum=(arr,fn)=>arr.reduce((a,b)=>a+fn(b),0);
 function week(){const today=kstDay();return sleeps.filter(r=>r.day>=shiftDay(today,-6)&&r.day<=today).sort((a,b)=>a.day.localeCompare(b.day))}
 function sleepPoints(){return km(week().map(r=>({hours:hours(r),natural:r.natural})))}
 function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e}
 function svgChart(id,points,opts){
  const host=$(id);host.replaceChildren();if(!points.length)return;
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 700 255");svg.setAttribute("role","img");svg.setAttribute("aria-label",opts.label);svg.style.width="100%";svg.style.display="block";
  const left=58,right=675,top=20,bottom=205;
  const min=opts.min,max=opts.max>min?opts.max:min+1, ymax=Math.max(opts.ymax,0.001);
  const X=x=>left+(x-min)/(max-min)*(right-left),Y=y=>bottom-y/ymax*(bottom-top);
  function add(tag,attrs,txt){const e=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(txt!==undefined)e.textContent=txt;svg.append(e);return e}
  for(let i=0;i<=4;i++){const y=ymax*i/4;add("line",{x1:left,x2:right,y1:Y(y),y2:Y(y),stroke:"#d9e6df"});add("text",{x:left-6,y:Y(y)+4,"text-anchor":"end","font-size":11,fill:"#50675b"},opts.yFmt(y))}
  add("path",{d:`M${left} ${top}V${bottom}H${right}`,fill:"none",stroke:"#81968a"});
  for(let i=0;i<=4;i++){const x=min+(max-min)*i/4;add("text",{x:X(x),y:bottom+18,"text-anchor":"middle","font-size":10,fill:"#50675b"},opts.xFmt(x))}
  add("text",{x:left,y:12,"font-size":11,fill:"#50675b"},opts.yLabel);add("text",{x:(left+right)/2,y:247,"text-anchor":"middle","font-size":11,fill:"#50675b"},opts.xLabel);
  if(opts.threshold!==undefined){const y=Y(opts.threshold);add("line",{x1:left,x2:right,y1:y,y2:y,stroke:"#b7791f","stroke-dasharray":"6 4","stroke-width":2})}
  if(opts.marker!==undefined&&opts.marker>=min&&opts.marker<=max){const x=X(opts.marker);add("line",{x1:x,x2:x,y1:top,y2:bottom,stroke:"#6380ac","stroke-dasharray":"4 4"})}
  if(opts.extraMarker!==undefined&&opts.extraMarker>=min&&opts.extraMarker<=max){const x=X(opts.extraMarker);add("line",{x1:x,x2:x,y1:top,y2:bottom,stroke:"#89948e","stroke-dasharray":"3 5"})}
  function curve(ps,color,step=false){let path="";for(let i=0;i<ps.length;i++){const p=ps[i];if(i===0)path=`M${X(p.x)} ${Y(p.y)}`;else if(step)path+=`H${X(p.x)}V${Y(p.y)}`;else path+=`L${X(p.x)} ${Y(p.y)}`}add("path",{d:path,fill:"none",stroke:color,"stroke-width":2.5})}
  curve(points,"#187452",opts.step);
  for(const series of opts.series||[])curve(series.points,series.color);
  if(points.length===1)add("circle",{cx:X(points[0].x),cy:Y(points[0].y),r:4,fill:"#187452"});
  if(opts.step)for(const p of points.filter(p=>p.censored)){const x=X(p.x),y=Y(p.y);add("path",{d:`M${x-4} ${y}h8 M${x} ${y-4}v8`,stroke:"#b7791f","stroke-width":2})}
  host.append(svg);
 }
 function renderCalculation({now,records,median,goal,wake,goalBed,vd,target,scenarios,base}){
  $("calcAsOf").textContent=fmt(now)+" 기준 · 저장된 실제 섭취 기록 "+records.length+"건 · 한국 시간";
  const lower=sleepGoal(profile.age);
  $("calcSleep").textContent="일반 권장 하한 "+n(lower,2)+"시간을 목표 간격으로 사용합니다. KM 중앙값 "+(median===null?"추정 불가":n(median,2)+"시간")+"는 탐색 지표로만 별도 표시하며 목표 시각 계산에 넣지 않습니다.";
  $("calcBed").textContent="다음 예정 기상 "+fmt(wake)+" − 목표 "+n(goal,2)+"시간 ("+Math.round(goal*60)+"분) = "+fmt(goalBed)+" 목표 취침.";
  $("calcVolume").textContent="겉보기 분포용적 Vd = 0.6 L/kg × "+n(profile.weight,3)+" kg = "+n(vd,3)+" L. 이는 실제 혈액량이 아닌 약동학적 모델의 분포용적입니다.";
  $("calcConversion").textContent="연구 참고 농도 = 7.3 μmol/L × 194.19 g/mol ÷ 1,000 = 1.417587 mg/L.";
  $("calcTarget").textContent="연구 참고 잔류량 R = 1.417587 mg/L × "+n(vd,3)+" L = "+n(target,2)+" mg.";
  const rows=$("calcDrinkRows");rows.replaceChildren();
  for(const r of [...records].sort((a,b)=>timestamp(a.day,a.time)-timestamp(b.day,b.time))){
   const at=timestamp(r.day,r.time),dt=(now-at)/3600000,dg=(goalBed-at)/3600000,dose=r.qty*r.mg;
   const tr=el("tr");for(const v of [fmt(at),r.drink,n(r.qty)+" × "+n(r.mg,3)+" = "+n(dose,3),n(dt,3),n(dose*Math.pow(2,-dt/5),3),dg<0?"섭취 전":n(dg,3),dg<0?"제외":n(dose*Math.pow(2,-dg/5),3)])tr.append(el("td",v));rows.append(tr);
  }
  if(!records.length){const tr=el("tr"),td=el("td","저장된 섭취 기록 없음");td.colSpan=7;tr.append(td);rows.append(tr)}
  $("calcResidual").textContent="음료별 잔류량 합계: 현재 "+n(base.current,2)+" mg · 목표 취침 시 "+n(base.atGoal,2)+" mg (반감기 5시간).";
  $("calcBlood").textContent="추정 혈장 농도 C = A/Vd. 현재 "+n(base.current,2)+" ÷ "+n(vd,3)+" ≈ "+n(base.current/vd,3)+" mg/L, 목표 취침 "+n(base.atGoal,2)+" ÷ "+n(vd,3)+" ≈ "+n(base.atGoal/vd,3)+" mg/L.";
  const scenariosBody=$("calcScenarioRows");scenariosBody.replaceChildren();
  for(const s of scenarios){const tr=el("tr"),minutes=Math.round((s.cross-now)/60000),expr=s.current<=target?n(s.current,2)+" ≤ "+n(target,2)+" → 0":s.h+" × log₂("+n(s.current,3)+" / "+n(target,3)+")";
   for(const v of [s.h+"시간",expr,Math.floor(minutes/60)+"시간 "+minutes%60+"분",s.current<=target?"현재 참고값 이하":fmt(s.cross),n(s.atGoal,2)+" mg"])tr.append(el("td",v));scenariosBody.append(tr)}
  $("calcConclusion").textContent="목표 취침 "+fmt(goalBed)+"에 5시간 모델 잔류량 "+n(base.atGoal,2)+" mg "+(base.atGoal>target?">":"≤")+" 참고량 "+n(target,2)+" mg. "+(base.atGoal>target?"연구 참고량 초과":"연구 참고량 이하 (숙면 보장 아님)")+".";
 }
 $("showCalculation").addEventListener("click",()=>{
  const panel=$("calculationSteps"),open=panel.hidden;panel.hidden=!open;
  $("showCalculation").setAttribute("aria-expanded",String(open));$("showCalculation").textContent=open?"계산 과정 닫기 ▴":"계산 과정 보기 ▾";
  if(open)updateCaffeine();resize();
 });
 const flags=["Stress","Nap","Schedule","Health","Other"];
 function signature(day){return JSON.stringify(getRecords().filter(r=>r.day===day).map(r=>[r.id,r.time,r.drink,r.qty,r.mg]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))))}
 function dayStatus(day){const c=completed[day];return c&&["complete","none"].includes(c.status)&&c.signature===signature(day)?c.status:"unknown"}
 function updateComplete(){const day=getSelected();$("intakeComplete").value=dayStatus(day)}
 $("intakeComplete").addEventListener("change",()=>{
  const day=getSelected(),status=$("intakeComplete").value;
  if(status==="none"&&getRecords().some(r=>r.day===day&&r.qty*r.mg>0)){notice("completeNote","섭취 기록이 있어 미섭취로 설정할 수 없습니다.",true);updateComplete();return}
  if(status==="unknown")delete completed[day];else completed[day]={status,signature:signature(day)};
  const ok=save();notice("completeNote",ok?"기록 상태 저장 완료. 음료 수정 시 확인 상태가 초기화됩니다.":"현재 화면에만 저장됩니다.",!ok);update();ctx.refreshCalendar?.();
 });
 function eligibleSamples(){
  const drinks=getRecords(),min=shiftDay(kstDay(),-89);
  const samples=sleeps.filter(r=>r.day>=min&&Number.isInteger(r.latency)&&r.latency>=0&&r.latency<=240&&r.latency<=hours(r)*60&&r.factors==="none"&&[0,1,2,3].every(i=>dayStatus(shiftDay(r.bedDay,-i))!=="unknown")).map(r=>{
   const bed=timestamp(r.bedDay,r.bed);return {day:r.day,latency:r.latency,doses:drinks.map(d=>({mg:d.qty*d.mg,lagHours:(bed-timestamp(d.day,d.time))/3600000})).filter(d=>d.lagHours>=0&&d.mg>0)};
  });
  return samples;
 }
 function estimatePersonal(){
  const key=JSON.stringify([sleeps,completed,getRecords(),kstDay()]);if(key===fitKey&&fitCache)return fitCache;fitKey=key;
  fitCache=personalHalfLifeFit(eligibleSamples());return fitCache;
 }
 function renderRelation(){
  const points=eligibleSamples().map(r=>({x:r.doses.reduce((s,d)=>s+d.mg*2**(-d.lagHours/5),0),y:r.latency})),r=pearsonPairs(points);
  $("relationStats").textContent="유효 기록 "+points.length+"일 · Pearson r "+(r===null?"추정 불가 (3개 이상 및 변동 필요)":n(r,3))+". 표본이 작고 반복 관측이므로 탐색용입니다.";
  const host=$("relationGraph");host.replaceChildren();if(!points.length)return;
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 700 260");svg.setAttribute("role","img");svg.setAttribute("aria-label","취침 시 잔류량과 입면시간 산점도");svg.style.width="100%";
  const mx=Math.max(1,...points.map(p=>p.x))*1.1,my=Math.max(1,...points.map(p=>p.y))*1.1;
  function add(tag,attrs,label){const e=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(label!==undefined)e.textContent=label;svg.append(e)}
  add("path",{d:"M58 20V210H680",fill:"none",stroke:"#81968a"});
  for(let i=0;i<=4;i++){const x=58+622*i/4,y=210-190*i/4;add("line",{x1:58,x2:680,y1:y,y2:y,stroke:"#dce7ee"});add("text",{x:52,y:y+4,"text-anchor":"end","font-size":11,fill:"#50675b"},n(my*i/4,1));add("text",{x,y:225,"text-anchor":"middle","font-size":11,fill:"#50675b"},n(mx*i/4,1))}
  for(const p of points)add("circle",{cx:58+622*p.x/mx,cy:210-190*p.y/my,r:4,fill:"#327b9b","fill-opacity":.65});
  add("text",{x:58,y:13,"font-size":11,fill:"#50675b"},"입면시간 (분)");add("text",{x:365,y:250,"text-anchor":"middle","font-size":11,fill:"#50675b"},"취침 시 추정 잔류량 (mg, 5h)");host.append(svg);
 }
 function renderDashboard(now,records){
  const today=kstDay(now),days=Array.from({length:7},(_,i)=>shiftDay(today,i-6)),s=weeklySummary(days,records,week().map(r=>({hours:hours(r)})),profile?.weight??null,profile?.age,dayStatus),d=s.daily[6];
  $("dashIntake").textContent=d.known?n(d.total,1)+" mg":"미기록";
  $("dashRatio").textContent=s.limit===null?"몸무게 저장 후 비교":d.known?n(d.total/s.limit*100,1)+"% · "+(d.confirmed?"기록 확인":"미확인 (부분 합계)"):"기록 미확인";
  $("dashResidual").textContent=n(residual(records,now,5),1)+" mg";$("dashSleep").textContent=s.average===null?"미기록":n(s.average,2)+"시간";
  let wake=profile?timestamp(today,profile.wake):null;if(wake!==null&&wake<=now)wake=timestamp(shiftDay(today,1),profile.wake);
  $("dashBed").textContent=profile?fmt(wake-sleepGoal(profile.age)*3600000):"설정 필요";
  const host=$("dashWeek");host.replaceChildren();const max=Math.max(1,s.limit??0,...s.daily.map(d=>d.total));
  for(const day of s.daily){const col=el("div");col.className="weekbar";const label=el("span",day.known?n(day.total,0)+(day.confirmed?"":"*"):"—");label.className="weekbarvalue";const track=el("div");track.className="weekbartrack";const bar=el("div");bar.className="weekbarfill"+(s.limit!==null&&day.total>s.limit?" over":"");bar.style.height=(day.known?day.total/max*100:0)+"%";track.append(bar);col.append(label,track,el("span",day.day.slice(5)));host.append(col)}
  $("dashNote").textContent="단위 mg · * 미확인 부분 기록 · — 미기록 · 확인 "+s.confirmed+"/7일 · 수면 "+s.sleepCount+"/7일"+(s.over===null?"":" · 기록량 기준 권고량 초과 "+s.over+"일");
  const advice=[];if(s.limit!==null&&d.total>=s.limit)advice.push("오늘 기록량이 최대 권고량에 도달했습니다. 추가 섭취를 피하세요.");if(profile&&s.average!==null&&s.average<sleepGoal(profile.age))advice.push("수면 기회가 일반 권장 하한보다 짧습니다. 수면 확보를 우선하세요.");if(!advice.length)advice.push("늦은 카페인 대신 무카페인 음료나 짧은 휴식 등을 고려하세요.");$("dashAdvice").textContent=advice.join(" ")+" 기록량 미만도 안전을 보장하지 않습니다.";
 }
 function renderSimulation(){
  const fields=["simWeight","simOldMg","simNewMg"],value=id=>$(id).value,minutes=v=>timeOK(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):NaN;
  const host=$("simRows");host.replaceChildren();$("simGraph").replaceChildren();
  try{
   if(fields.some(id=>value(id)===""))throw Error("empty");
   const cfg={weight:Number(value("simWeight")),age:value("simAge"),oldMg:Number(value("simOldMg")),newMg:Number(value("simNewMg")),oldAt:minutes(value("simOldTime")),newAt:minutes(value("simNewTime")),bedAt:minutes(value("simBedTime"))+1440*Number(value("simBedDay"))};
   const rs=[3,5,8].map(half=>({half,...compareHypothetical({...cfg,half})}));
   for(const s of rs){const tr=el("tr");for(const v of [s.half+"시간",n(s.before,2)+" mg",n(s.after,2)+" mg",n(Math.abs(s.change),2)+" mg "+(s.change>0?"감소":s.change<0?"증가":"동일")])tr.append(el("td",v));host.append(tr)}
   const s=rs[1];$("simResult").textContent="5시간 모델: "+n(s.before,2)+" → "+n(s.after,2)+" mg. "+(s.percent===null?"기존 잔류량 0으로 변화율 미정":n(Math.abs(s.percent),1)+"% "+(s.percent>0?"감소":s.percent<0?"증가":"변화 없음"))+" · 각각 단일 음료의 일일 권고량 대비 "+n(s.oldRatio,1)+"% → "+n(s.newRatio,1)+"% (다른 섭취 미포함).";
   svgChart("simGraph",rs.map(s=>({x:s.half,y:s.before})),{series:[{color:"#327b9b",points:rs.map(s=>({x:s.half,y:s.after}))}],min:3,max:8,ymax:Math.max(1,...rs.flatMap(s=>[s.before,s.after]))*1.1,xFmt:x=>n(x,1)+"h",yFmt:y=>n(y,1),xLabel:"반감기 가정 (h) · 초록 기존 / 파랑 변경",yLabel:"취침 시 잔류량 (mg)",label:"가상 섭취 변경 전후 비교"});
  }catch{$("simResult").textContent="입력값을 확인하세요. 섭취 시각은 목표 취침 시각 이전이어야 합니다. 자정 이후 취침은 다음 날을 선택하세요."}resize();
 }
 const simIds=["simWeight","simAge","simOldMg","simNewMg","simOldTime","simNewTime","simBedTime","simBedDay"];
 for(const id of simIds)$(id).addEventListener("input",()=>{$("demoPreset").value="custom";$("demoLabel").textContent="직접 설정한 가상 데이터 · 실제 기록과 분리";renderSimulation()});
 $("demoPreset").addEventListener("change",()=>{const mode=$("demoPreset").value,sets={late:["60","teen","80","80","21:30","18:30","23:00","0"],reduce:["60","teen","120","60","16:00","16:00","23:00","0"],variation:["60","teen","100","100","16:00","16:00","23:00","0"]};if(sets[mode])simIds.forEach((id,i)=>$(id).value=sets[mode][i]);$("demoLabel").textContent="발표용 가상 사례 · 저장된 개인 기록에 영향을 주지 않습니다.";renderSimulation()});
 renderSimulation();

 function renderPersonal(f,records,now,goalBed,target){
  $("personalHalf").textContent=f.accepted?n(f.h,1)+"시간 (수면 반응 적합값)":"추정 보류 · 기본 5시간 유지";
  $("personalProgress").textContent="유효 기록 "+f.count+" / 최소 14일 · 낮은 노출 "+f.low+" / 최소 5일";
  $("personalReason").textContent=f.reason;
  $("personalDiagnostics").textContent=f.curve.length?"기준 잠복기(낮은 노출 평균) "+n(f.baseline,1)+"분 · 학습 "+f.train+"일 / 검증 "+f.test+"일 · 검증 RMSE 개인화 "+n(f.rmse,2)+"분 / 5시간 "+n(f.rmse5,2)+"분 / 상수 "+n(f.constant,2)+"분 · 근소 오차 후보 폭 "+n(f.near[0],1)+"~"+n(f.near[1],1)+"시간 (신뢰구간 아님).":"기록 조건이 충족되면 후보별 SSE와 검증 결과를 표시합니다.";
  $("personalGraphNote").textContent=f.curve.length?"51개 후보 · 최소 제곱오차 위치 "+n(f.candidate,1)+"시간 (점선) · "+(f.accepted?"검증 기준 통과":"검증 미통과: 개인화 추정 보류")+(ctx.isDemo?.()?" · 가상 데이터":""):"현재 유효 기록이 부족하거나 노출 패턴이 충분하지 않아 후보별 오차를 계산하지 않습니다. 가상 기록 체험 모드에서 예시를 확인할 수 있습니다.";
  svgChart("personalGraph",f.curve.map(p=>({x:p.h,y:p.sse})),{min:3,max:8,ymax:Math.max(1,...f.curve.map(p=>p.sse))*1.05,marker:f.candidate,xFmt:x=>n(x,1)+"h",yFmt:y=>n(y,1),xLabel:"반감기 후보",yLabel:"SSE (분²)",label:"반감기 후보별 수면 잠복기 적합 오차"});
  const errorRows=$("personalErrorRows");errorRows.replaceChildren();
  for(const p of f.curve){const tr=el("tr");if(p.h===f.candidate)tr.className="candidateMin";tr.append(el("td",n(p.h,1)+(p.h===f.candidate?" (최소)":"")),el("td",n(p.sse,3)));errorRows.append(tr)}
  const bars=$("validationBars");bars.replaceChildren();
  if(f.curve.length){
   const metrics=[["학습 적합 모델",f.rmse],["5시간 고정",f.rmse5],["상수 모델",f.constant]],max=Math.max(1,...metrics.map(x=>x[1]));
   for(const [name,v] of metrics){const row=el("div");row.className="validationRow";const track=el("div");track.className="validationTrack";const fill=el("div");fill.className="validationFill";fill.style.width=(v/max*100)+"%";track.append(fill);row.append(el("span",name),track,el("strong",n(v,2)+"분"));bars.append(row)}
   $("validationNote").textContent="시간순 검증 "+f.test+"일 · RMSE가 낮을수록 해당 기록의 예측 오차가 작습니다. "+(f.accepted?"검증 조건 통과":"검증 조건 미충족")+". 전체 자료 재적합값과 학습 구간 적합값은 다를 수 있습니다.";
  }else $("validationNote").textContent="검증 자료 조건 충족 후 표시합니다.";
  $("personalPrediction").hidden=!f.accepted;
  if(f.accepted){const current=residual(records,now,f.h),atGoal=residual(records,goalBed,f.h);$("personalPrediction").textContent="개인화 모델 "+n(f.h,1)+"시간 · 현재 "+n(current,2)+" mg · 목표 취침 "+n(atGoal,2)+" mg · 참고량 "+(atGoal>target?"초과":"이하 (숙면 보장 아님)")+" · 참고량 이하 예상 "+(current<=target?"현재":fmt(crossing(now,current,target,f.h)))+". 기존 3·5·8시간 예측도 유지합니다."}
 }
 function updateCaffeine(){
  const now=Date.now(),records=getRecords().filter(r=>timestamp(r.day,r.time)<=now),selected=getSelected(),daily=sum(records.filter(r=>r.day===selected),r=>r.qty*r.mg);
  renderDashboard(now,records);
  $("selectedTotal").textContent=n(daily)+" mg";$("comparisonDate").textContent=selected+" 섭취 기록";
  $("personalPanel").hidden=!profile;$("personalProfileNote").hidden=!!profile;
  if(!profile){$("dailyLimit").textContent="—";$("limitMessage").textContent="몸무게와 연령대를 저장하면 최대 권고량을 비교합니다.";$("limitFill").style.width="0%";$("thresholdBody").hidden=true;return}
  const limit=intakeLimit(profile.weight,profile.age),ratio=daily/limit*100;
  $("dailyLimit").textContent=n(limit)+" mg";$("limitFill").style.width=Math.min(100,ratio)+"%";$("limitFill").style.background=ratio>=100?"#b43737":"#187452";
  $("limitMessage").textContent=n(ratio)+"% · "+(daily>limit?"최대 권고량 "+n(daily-limit)+" mg 초과. 추가 섭취를 피하세요.":daily===limit?"최대 권고량 도달. 추가 섭취를 피하세요.":"최대 권고량 미만 (안전 보장 아님)");
  $("thresholdBody").hidden=false;
  const half=5,target=referenceAmount(profile.weight),vd=.6*profile.weight;
  const data=week(),median=kmMedian(sleepPoints()),goal=sleepPlanningGoal(profile.age,median);
  let wake=timestamp(kstDay(now),profile.wake);if(wake<=now)wake=timestamp(shiftDay(kstDay(now),1),profile.wake);
  const bed=timestamp(profile.bed<profile.wake?kstDay(wake):shiftDay(kstDay(wake),-1),profile.bed);
  const goalBed=wake-Math.round(goal*60)*60000;
  const scenarios=halfLifeScenarios(records,now,goalBed,bed,target,residual),base=scenarios[1];
  const personal=estimatePersonal();renderPersonal(personal,records,now,goalBed,target);
  const displayed=personal.accepted?[...scenarios,{h:personal.h,current:residual(records,now,personal.h),atGoal:residual(records,goalBed,personal.h),atBed:residual(records,bed,personal.h),cross:crossing(now,residual(records,now,personal.h),target,personal.h),personal:true}]:scenarios;
  $("targetAmount").textContent=n(target,2)+" mg";$("bloodNow").textContent=n(base.current/vd,3)+" mg/L (5시간)";$("crossAt").textContent=base.current<=target?"현재 이미 참고값 이하 (5시간)":fmt(base.cross)+" (5시간)";
  $("bedPrediction").textContent=fmt(bed)+" 예정 취침 · "+n(base.atBed,2)+" mg / "+n(base.atBed/vd,3)+" mg/L (5시간) · "+(base.atBed>target?"참고값 초과":"참고값 이하 (숙면 보장 아님)")+(bed<now?" · 이미 지난 시각의 기록 기반 추정":"");
  const lower=sleepGoal(profile.age);
  $("sleepOpportunity").textContent="예정 취침~기상 "+n((wake-bed)/3600000,2)+"시간 · 권장 "+(profile.age==="teen"?"8~10시간":"7시간 이상")+" · "+((wake-bed)/3600000<lower?"수면 기회가 권장 하한보다 짧습니다.":"수면 기회는 권장 하한 이상입니다. 실제 수면시간과는 다릅니다.");
  $("sleepBy").textContent="권장 하한 기준 취침 목표: "+fmt(wake-lower*3600000)+". 잠들기까지 걸리는 시간은 별도로 고려하세요.";
  $("planningMedian").textContent=median===null?"추정 불가":n(median,2)+"시간";
  const events=data.filter(r=>r.natural).length;
  $("planningBasis").textContent=data.length+"일 기록 · 자연 기상 "+events+"건. KM 중앙값은 탐색적 지표이며 개인별 필요 수면량이 아닙니다. 목표 취침 계산에는 일반 권장 하한만 적용합니다.";
  $("planningHours").textContent=n(goal,2)+"시간";$("planningWake").textContent=fmt(wake);
  $("planningBed").textContent=fmt(goalBed);
  $("planningTiming").textContent=goalBed<now?"목표 시각이 이미 지났습니다. 아래는 해당 시각까지의 기록으로 계산한 과거 추정입니다. 분해를 기다려 더 늦게 자지 마세요.":"목표 시각까지 추가 섭취가 없다고 가정합니다. 실제 수면시간 확보에는 입면 소요 등을 별도로 고려하세요.";
  const tbody=$("scenarioRows");tbody.replaceChildren();
  for(const s of displayed){const tr=el("tr");for(const v of [s.h+"시간"+(s.personal?" (개인화 적합값)":s.h===5?" (기본)":""),n(s.current,2)+" mg",n(s.atGoal,2)+" mg",n(s.atBed,2)+" mg",s.current<=target?"현재 참고값 이하":fmt(s.cross)])tr.append(el("td",v));tbody.append(tr)}
  if(!$("calculationSteps").hidden)renderCalculation({now,records,median,goal,wake,goalBed,vd,target,scenarios,base});
  const above=scenarios.filter(s=>s.atGoal>target).length;
  $("scenarioMessage").textContent=(goalBed<now?"이미 지난 목표 취침 시각: ":"목표 취침 시각 예측: ")+(above===0?"세 모델 모두 연구 참고량 이하입니다. 숙면을 보장하지 않습니다.":above===3?"세 모델 모두 연구 참고량을 초과합니다.":"반감기 가정에 따라 참고량 초과 여부가 달라집니다.")+" 카페인 분해를 기다려 취침을 늦추지 마세요. 추가 섭취를 피하고 수면 기회를 확보하세요.";
  const todays=records.filter(r=>r.day===kstDay(now));
  let start=todays.length?Math.min(...todays.map(r=>timestamp(r.day,r.time))):records.length?Math.max(now-24*3600000,Math.max(...records.map(r=>timestamp(r.day,r.time)))):now;
  start=Math.min(start,goalBed,bed,now);
  const stop=Math.max(...displayed.map(s=>s.cross),bed,goalBed,now+60000),stamps=new Set([start,now,bed,goalBed,stop,...displayed.map(s=>s.cross)]);
  for(let i=0;i<=160;i++)stamps.add(start+(stop-start)*i/160);
  for(const r of records){const at=timestamp(r.day,r.time);if(at>=start&&at<=stop){stamps.add(at);if(at>start)stamps.add(at-1)}}
  const times=[...stamps].filter(t=>t>=start&&t<=stop).sort((a,b)=>a-b);
  const series=displayed.map((s,i)=>({h:s.h,color:["#18869a","#187452","#8656b0","#b7791f"][i],points:times.map(t=>({x:t,y:residual(records,t,s.h)}))}));
  const ymax=series.reduce((m,s)=>s.points.reduce((a,p)=>Math.max(a,p.y),m),Math.max(target,1))*1.1;
  svgChart("decayGraph",series[1].points,{series:series.filter((_,i)=>i!==1),min:start,max:stop,ymax,threshold:target,marker:goalBed,extraMarker:bed,xFmt:fmt,yFmt:y=>n(y,0),xLabel:"한국 시간 (섭취 기록 → 예측)",yLabel:"예상 카페인 잔류량 (mg)",label:"기본 반감기 시나리오 및 검증 통과 시 개인화 적합 모델의 잔류량 비교"});
 }
 // The sleep date is independent of the caffeine calendar date after initialization.
 const sleepFields=["bedDay","actualBed","wakeDay","actualWake","wakeType","sleepLatency","sleepFactors"];
 let sleepSnapshot="";
 function sleepFingerprint(){return JSON.stringify([...sleepFields.map(id=>String($(id).value??"")),...flags.map(k=>!!$("factor"+k).checked)])}
 function hasSleepDraft(){return sleepSnapshot!==""&&sleepFingerprint()!==sleepSnapshot}
 function profilePending(){return !profile||Number($("weight").value)!==profile.weight||$("age").value!==profile.age||$("planBed").value!==profile.bed||$("planWake").value!==profile.wake}
 function fillSleep(day=getSelected(),preserveDraft=false){
  const r=sleeps.find(x=>x.day===day),oldBedDay=$("bedDay").value;
  const keepBed=preserveDraft&&dayOK(oldBedDay)&&oldBedDay>=shiftDay(day,-1)&&oldBedDay<=day;
  $("wakeDay").value=day;$("wakeDay").max=kstDay();$("bedDay").max=day;
  $("sleepDay").textContent=day+" 기상 기준"+(r?" · 저장된 기록":" · 새 기록");
  $("bedDay").value=r?.bedDay||(keepBed?oldBedDay:shiftDay(day,-1));
  $("actualBed").value=r?.bed||(preserveDraft&&timeOK($("actualBed").value)?$("actualBed").value:"23:00");
  $("actualWake").value=r?.wake||(preserveDraft&&timeOK($("actualWake").value)?$("actualWake").value:"07:00");
  $("wakeType").value=r?(r.natural?"natural":"forced"):(preserveDraft?$("wakeType").value:"");
  $("sleepLatency").value=r?.latency??"";$("sleepFactors").value=r?.factors||"unknown";$("factorOptions").hidden=$("sleepFactors").value!=="yes";for(const k of flags)$("factor"+k).checked=!!r?.flags?.includes(k);
  $("deleteSleep").hidden=!r;sleepSnapshot=sleepFingerprint();
 }
 $("wakeDay").addEventListener("change",()=>{
  const day=$("wakeDay").value;
  if(sleepSnapshot){const previous=JSON.parse(sleepSnapshot),current=JSON.parse(sleepFingerprint());current[2]=previous[2];if(JSON.stringify(current)!==sleepSnapshot){$("wakeDay").value=previous[2];notice("sleepStatus","기상 날짜를 바꾸기 전에 수정한 수면 기록을 저장하거나 되돌리세요.",true);resize();return}}
  if(!dayOK(day)||day>kstDay()){$("sleepDay").textContent="올바른 기상 날짜를 선택하세요."; $("deleteSleep").hidden=true;notice("sleepStatus","기상 날짜는 오늘 또는 과거로 선택하세요.",true);resize();return}
  fillSleep(day,true);notice("sleepStatus","");resize();
 });
 $("resetSleep").onclick=()=>{const d=$("wakeDay").value;fillSleep(dayOK(d)&&d<=kstDay()?d:getSelected());notice("sleepStatus","저장된 수면 기록으로 되돌렸습니다.");resize()};
 $("sleepFactors").addEventListener("change",()=>{$("factorOptions").hidden=$("sleepFactors").value!=="yes";resize()});
 let lastSelected=null;
 function updateSleep(){
  renderRelation();
  const data=week(),goal=profile?sleepGoal(profile.age):null,mean=fn=>data.length?sum(data,fn)/data.length:null,display=(v,unit)=>v===null?"—":n(v,2)+unit;
  $("sleepCoverage").textContent=shiftDay(kstDay(),-6)+" ~ "+kstDay()+" · "+data.length+"/7일 기록 · 미기록은 제외";
  $("avgSleep").textContent=display(mean(hours)," h");$("sleepDebt").textContent=goal!==null&&data.length?display(sum(data,r=>Math.max(0,goal-hours(r)))," h"):"—";
  const list=$("sleepRows");list.replaceChildren();for(const r of data){const tr=el("tr");for(const v of [r.day,n(hours(r),2)+" h",r.natural?"자연":"강제 (중도절단)"])tr.append(el("td",v));list.append(tr)}
  const points=sleepPoints(),median=kmMedian(points);
  $("kmMedianValue").textContent=median===null?"추정 불가":n(median,2)+"시간";
  const events=data.filter(r=>r.natural).length;
  $("kmNote").textContent=data.length?"자연 기상 "+events+"건 · 강제 기상 "+(data.length-events)+"건. "+(median===null?"생존확률이 50% 이하에 도달하지 않아 중앙값을 추정할 수 없습니다.":"7일의 탐색적 결과이며 개인의 필요 수면량을 판정할 수 없습니다."):"수면 기록을 저장하면 그래프가 표시됩니다.";
  svgChart("kmGraph",data.length?points.map(p=>({x:p.hours,y:p.survival,censored:p.censored})):[],{min:0,max:Math.max(8,...points.map(p=>p.hours)),ymax:1,step:true,xFmt:x=>n(x,1)+"h",yFmt:y=>n(y*100,0)+"%",xLabel:"취침~기상 시간 (h)",yLabel:"아직 자연 기상하지 않을 추정 확률",label:"Kaplan-Meier 자연 기상까지의 수면 지속 확률"});
  const tbody=$("kmRows");tbody.replaceChildren();for(const p of points.slice(1)){const tr=el("tr");for(const v of [n(p.hours,2),p.risk,p.events,p.censored,n(p.survival*100,1)+"%"])tr.append(el("td",v))}
 }
 function update(){if(lastSelected!==getSelected()){lastSelected=getSelected();if(!hasSleepDraft())fillSleep(lastSelected)}$("wakeDay").max=kstDay();updateComplete();updateCaffeine();updateSleep();resize()}
 if(profile){$("weight").value=profile.weight;$("age").value=profile.age;$("planBed").value=profile.bed;$("planWake").value=profile.wake}
 if(!storageOK)notice("profileStatus","브라우저 저장소를 사용할 수 없습니다.",true);
 $("profileForm").onsubmit=e=>{e.preventDefault();const p={weight:Number($("weight").value),age:$("age").value,bed:$("planBed").value,wake:$("planWake").value};if(!validProfile(p)){notice("profileStatus","몸무게, 연령대, 서로 다른 취침·기상 시각을 입력하세요.",true);return}profile=p;const ok=save();notice("profileStatus",ok?"개인 설정 저장 완료":"현재 화면에만 저장됨",!ok);update()};
 $("sleepForm").onsubmit=e=>{e.preventDefault();const r={day:$("wakeDay").value,bedDay:$("bedDay").value,bed:$("actualBed").value,wake:$("actualWake").value,natural:$("wakeType").value==="natural",latency:$("sleepLatency").value===""?null:Number($("sleepLatency").value),factors:$("sleepFactors").value,flags:$("sleepFactors").value==="yes"?flags.filter(k=>$("factor"+k).checked):[]};if(r.latency!==null&&(!Number.isInteger(r.latency)||r.latency<0||r.latency>240||r.latency>hours(r)*60)){notice("sleepStatus","입면 시간은 0~240분이며 취침~기상 시간 이하여야 합니다.",true);return}if(!["natural","forced"].includes($("wakeType").value)||!validSleep(r)){notice("sleepStatus","기상 시각은 현재 이전이어야 하고, 취침부터 기상까지 24시간 이하, 취침~기상 시간은 0보다 커야 합니다. 모든 항목을 확인하세요.",true);return}sleeps=sleeps.filter(x=>x.day!==r.day);sleeps.push(r);const ok=save();notice("sleepStatus",ok?r.day+" 기상 기록 저장 완료"+(r.day<shiftDay(kstDay(),-6)?" (최근 7일 분석 범위 밖)":""):"현재 화면에만 저장됨",!ok);fillSleep(r.day);update()};
 $("deleteSleep").onclick=()=>{const day=$("wakeDay").value;if(!dayOK(day)||!sleeps.some(x=>x.day===day))return;sleeps=sleeps.filter(x=>x.day!==day);const ok=save();notice("sleepStatus",ok?day+" 기상 기록 삭제 완료":"저장 실패",!ok);fillSleep(day);update()};
 function download(name,rows){if(ctx.isDemo?.())name="DEMO_"+name;const url=URL.createObjectURL(new Blob([csv(rows)],{type:"text/csv;charset=utf-8"}));const a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
 $("exportCaffeine").onclick=()=>download("caffeine_records.csv",[["날짜","시각(KST)","음료","수량","1개당 mg","총 mg"],...getRecords().map(r=>[r.day,r.time,r.drink,r.qty,r.mg,r.qty*r.mg])]);
 $("exportSleep").onclick=()=>download("sleep_7days.csv",[["기상 날짜","취침 날짜","취침 시각","기상 시각","취침~기상 시간 h","입면 소요 분","특이사항 여부","자연기상 사건(1=자연,0=강제)","취침~기상 시간의 권장 하한 대비 부족 h"],...week().map(r=>[r.day,r.bedDay,r.bed,r.wake,hours(r),r.latency??"",r.factors,r.natural?1:0,profile?Math.max(0,sleepGoal(profile.age)-hours(r)):""])]);
 $("exportKM").onclick=()=>download("kaplan_meier_7days.csv",[["취침~기상 시간 h","위험집단","자연기상 사건","중도절단","생존확률"],...km(week().map(r=>({hours:hours(r),natural:r.natural}))).map(p=>[p.hours,p.risk,p.events,p.censored,p.survival])]);
 function setDemo(sample){
  if(sample){
   if(realAnalysis)return;
   realAnalysis={profile,sleeps,completed,storageOK};
   profile=sample.profile;sleeps=sample.sleeps;completed={};storageOK=true;
   for(const day of sample.completedDays)completed[day]={status:getRecords().some(r=>r.day===day&&r.qty*r.mg>0)?"complete":"none",signature:signature(day)};
  }else if(realAnalysis){({profile,sleeps,completed,storageOK}=realAnalysis);realAnalysis=null;}
  fitKey="";fitCache=null;lastSelected=null;sleepSnapshot="";
  $("weight").value=profile?.weight??"";$("age").value=profile?.age??"teen";$("planBed").value=profile?.bed??"23:00";$("planWake").value=profile?.wake??"07:00";
  notice("profileStatus","");notice("sleepStatus","");notice("completeNote","실제 하루 기록을 확인한 뒤 선택하세요. 음료 기록을 수정하면 확인 상태가 초기화됩니다.");
 }
 return {update,dayStatus,setDemo,hasSleepDraft,profilePending};
}
