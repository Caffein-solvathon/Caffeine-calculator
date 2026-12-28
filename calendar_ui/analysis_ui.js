/* Single-page analysis UI. All personal records stay in the browser. */
function mountAnalysis(ctx){
 const {$,getRecords,getSelected,getHalf,resize}=ctx;
 const store="caffeine-calendar-analysis-v1:"+location.pathname;
 let profile=null,sleeps=[],storageOK=true;
 const timeOK=x=>typeof x==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);
 const dayOK=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(timestamp(x,"00:00"))&&kstDay(timestamp(x,"00:00"))===x;
 const validProfile=p=>p&&["teen","adult"].includes(p.age)&&Number.isFinite(p.weight)&&p.weight>=1&&p.weight<=300&&timeOK(p.bed)&&timeOK(p.wake)&&p.bed!==p.wake;
 const validSleep=r=>r&&dayOK(r.day)&&dayOK(r.bedDay)&&timeOK(r.bed)&&timeOK(r.wake)&&typeof r.natural==="boolean"&&timestamp(r.day,r.wake)<=Date.now()&&timestamp(r.day,r.wake)-timestamp(r.bedDay,r.bed)<=24*3600000&&duration(timestamp(r.bedDay,r.bed),timestamp(r.day,r.wake),0,0)>0;
 try{const raw=localStorage.getItem(store);if(raw){const data=JSON.parse(raw);profile=validProfile(data.profile)?data.profile:null;sleeps=Array.isArray(data.sleeps)?data.sleeps.filter(validSleep).map(({day,bedDay,bed,wake,natural})=>({day,bedDay,bed,wake,natural})):[]}}catch{storageOK=false}
 function save(){try{localStorage.setItem(store,JSON.stringify({profile,sleeps}));return true}catch{storageOK=false;return false}}
 function notice(id,msg,error=false){$(id).textContent=msg;$(id).className=error?"status error":"status"}
 function fmt(ms){return new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(ms))}
 const n=(v,d=1)=>Number(v.toFixed(d)).toLocaleString("ko-KR",{maximumFractionDigits:d});
 const hours=r=>duration(timestamp(r.bedDay,r.bed),timestamp(r.day,r.wake),0,0);
 const sum=(arr,fn)=>arr.reduce((a,b)=>a+fn(b),0);
 function week(){const today=kstDay();return sleeps.filter(r=>r.day>=shiftDay(today,-6)&&r.day<=today).sort((a,b)=>a.day.localeCompare(b.day))}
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
  let path="";for(let i=0;i<points.length;i++){const p=points[i];if(i===0)path=`M${X(p.x)} ${Y(p.y)}`;else if(opts.step)path+=`H${X(p.x)}V${Y(p.y)}`;else path+=`L${X(p.x)} ${Y(p.y)}`}
  add("path",{d:path,fill:"none",stroke:"#187452","stroke-width":2.5});
  if(points.length===1)add("circle",{cx:X(points[0].x),cy:Y(points[0].y),r:4,fill:"#187452"});
  if(opts.step)for(const p of points.filter(p=>p.censored)){const x=X(p.x),y=Y(p.y);add("path",{d:`M${x-4} ${y}h8 M${x} ${y-4}v8`,stroke:"#b7791f","stroke-width":2})}
  host.append(svg);
 }
 function updateCaffeine(){
  const now=Date.now(),records=getRecords().filter(r=>timestamp(r.day,r.time)<=now),selected=getSelected(),daily=sum(records.filter(r=>r.day===selected),r=>r.qty*r.mg);
  $("selectedTotal").textContent=n(daily)+" mg";$("comparisonDate").textContent=selected+" 섭취 기록";
  if(!profile){$("dailyLimit").textContent="—";$("limitMessage").textContent="몸무게와 연령대를 저장하면 최대 권고량을 비교합니다.";$("limitFill").style.width="0%";$("thresholdBody").hidden=true;return}
  const limit=intakeLimit(profile.weight,profile.age),ratio=daily/limit*100;
  $("dailyLimit").textContent=n(limit)+" mg";$("limitFill").style.width=Math.min(100,ratio)+"%";$("limitFill").style.background=ratio>=100?"#b43737":"#187452";
  $("limitMessage").textContent=n(ratio)+"% · "+(daily>limit?"최대 권고량 "+n(daily-limit)+" mg 초과. 추가 섭취를 피하세요.":daily===limit?"최대 권고량 도달. 추가 섭취를 피하세요.":"최대 권고량 미만 (안전 보장 아님)");
  $("thresholdBody").hidden=false;
  const half=getHalf(),target=referenceAmount(profile.weight),amount=residual(records,now,half),end=crossing(now,amount,target,half),vd=.6*profile.weight;
  let bed=timestamp(kstDay(now),profile.bed);if(bed<now)bed=timestamp(shiftDay(kstDay(now),1),profile.bed);
  let wake=timestamp(kstDay(bed),profile.wake);if(wake<=bed)wake=timestamp(shiftDay(kstDay(bed),1),profile.wake);
  const atBed=residual(records,bed,half),goal=sleepGoal(profile.age);
  $("targetAmount").textContent=n(target,2)+" mg";$("bloodNow").textContent=n(amount/vd,3)+" mg/L";$("crossAt").textContent=amount<=target?"현재 이미 참고값 이하":fmt(end);
  $("bedPrediction").textContent=fmt(bed)+" 예정 취침 · "+n(atBed,2)+" mg / "+n(atBed/vd,3)+" mg/L · "+(atBed>target?"참고값 초과":"참고값 이하 (숙면 보장 아님)");
  $("sleepOpportunity").textContent="예정 취침~기상 "+n((wake-bed)/3600000,2)+"시간 · 권장 "+(profile.age==="teen"?"8~10":"7시간 이상")+(profile.age==="teen"?"시간":"")+" · "+((wake-bed)/3600000<goal?"수면 기회가 권장 하한보다 짧습니다.":"수면 기회는 권장 하한 이상입니다. 실제 수면시간과는 다릅니다.");
  $("sleepBy").textContent="권장 하한을 확보하기 위한 입면 목표(기상 − "+goal+"시간): "+fmt(wake-goal*3600000)+". 입면에 걸리는 시간은 별도로 고려하세요.";
  const todays=records.filter(r=>r.day===kstDay(now));
  let start=todays.length?Math.min(...todays.map(r=>timestamp(r.day,r.time))):records.length?Math.max(now-24*3600000,Math.max(...records.map(r=>timestamp(r.day,r.time)))):now;
  let stop=Math.max(end,bed,now+60000);const stamps=new Set([start,now,end,bed,stop]);for(let i=0;i<=160;i++)stamps.add(start+(stop-start)*i/160);
  for(const r of records){const at=timestamp(r.day,r.time);if(at>=start&&at<=stop){stamps.add(at);if(at>start)stamps.add(at-1)}}
  const points=[...stamps].filter(t=>t>=start&&t<=stop).sort((a,b)=>a-b).map(t=>({x:t,y:residual(records,t,half)}));
  svgChart("decayGraph",points,{min:start,max:stop,ymax:Math.max(target,...points.map(p=>p.y),1)*1.1,threshold:target,marker:bed,xFmt:fmt,yFmt:y=>n(y,0),xLabel:"한국 시간 (섭취 기록 → 예측)",yLabel:"예상 카페인 잔류량 (mg)",label:"시간에 따른 잔류량과 참고 기준량 그래프"});
 }
 // The sleep date is independent of the caffeine calendar date after initialization.
 function fillSleep(day=getSelected(),preserveDraft=false){
  const r=sleeps.find(x=>x.day===day),oldBedDay=$("bedDay").value;
  const keepBed=preserveDraft&&dayOK(oldBedDay)&&oldBedDay>=shiftDay(day,-1)&&oldBedDay<=day;
  $("wakeDay").value=day;$("wakeDay").max=kstDay();$("bedDay").max=day;
  $("sleepDay").textContent=day+" 기상 기준"+(r?" · 저장된 기록":" · 새 기록");
  $("bedDay").value=r?.bedDay||(keepBed?oldBedDay:shiftDay(day,-1));
  $("actualBed").value=r?.bed||(preserveDraft&&timeOK($("actualBed").value)?$("actualBed").value:"23:00");
  $("actualWake").value=r?.wake||(preserveDraft&&timeOK($("actualWake").value)?$("actualWake").value:"07:00");
  $("wakeType").value=r?(r.natural?"natural":"forced"):(preserveDraft?$("wakeType").value:"");
  $("deleteSleep").hidden=!r;
 }
 $("wakeDay").addEventListener("change",()=>{
  const day=$("wakeDay").value;
  if(!dayOK(day)||day>kstDay()){$("sleepDay").textContent="올바른 기상 날짜를 선택하세요."; $("deleteSleep").hidden=true;notice("sleepStatus","기상 날짜는 오늘 또는 과거로 선택하세요.",true);resize();return}
  fillSleep(day,true);notice("sleepStatus","");resize();
 });
 let lastSelected=null;
 function updateSleep(){
  const data=week(),goal=profile?sleepGoal(profile.age):null,mean=fn=>data.length?sum(data,fn)/data.length:null,display=(v,unit)=>v===null?"—":n(v,2)+unit;
  $("sleepCoverage").textContent=shiftDay(kstDay(),-6)+" ~ "+kstDay()+" · "+data.length+"/7일 기록 · 미기록은 제외";
  $("avgSleep").textContent=display(mean(hours)," h");$("sleepDebt").textContent=goal!==null&&data.length?display(sum(data,r=>Math.max(0,goal-hours(r)))," h"):"—";
  const list=$("sleepRows");list.replaceChildren();for(const r of data){const tr=el("tr");for(const v of [r.day,n(hours(r),2)+" h",r.natural?"자연":"강제 (중도절단)"])tr.append(el("td",v));list.append(tr)}
  const points=km(data.map(r=>({hours:hours(r),natural:r.natural})));
  const events=data.filter(r=>r.natural).length;
  $("kmNote").textContent=data.length?"자연 기상 "+events+"건 · 강제 기상 "+(data.length-events)+"건. "+(events===0?"자연 기상 사건이 없어 감소 시점이나 중앙값을 추정할 수 없습니다.":"7일의 탐색적 결과이며 개인의 필요 수면량을 판정할 수 없습니다."):"수면 기록을 저장하면 그래프가 표시됩니다.";
  svgChart("kmGraph",data.length?points.map(p=>({x:p.hours,y:p.survival,censored:p.censored})):[],{min:0,max:Math.max(8,...points.map(p=>p.hours)),ymax:1,step:true,xFmt:x=>n(x,1)+"h",yFmt:y=>n(y*100,0)+"%",xLabel:"취침~기상 시간 (h)",yLabel:"아직 자연 기상하지 않을 추정 확률",label:"Kaplan-Meier 자연 기상까지의 수면 지속 확률"});
  const tbody=$("kmRows");tbody.replaceChildren();for(const p of points.slice(1)){const tr=el("tr");for(const v of [n(p.hours,2),p.risk,p.events,p.censored,n(p.survival*100,1)+"%"])tr.append(el("td",v))}
 }
 function update(){if(lastSelected!==getSelected()){lastSelected=getSelected();fillSleep(lastSelected)}$("wakeDay").max=kstDay();updateCaffeine();updateSleep();resize()}
 if(profile){$("weight").value=profile.weight;$("age").value=profile.age;$("planBed").value=profile.bed;$("planWake").value=profile.wake}
 if(!storageOK)notice("profileStatus","브라우저 저장소를 사용할 수 없습니다.",true);
 $("profileForm").onsubmit=e=>{e.preventDefault();const p={weight:Number($("weight").value),age:$("age").value,bed:$("planBed").value,wake:$("planWake").value};if(!validProfile(p)){notice("profileStatus","몸무게, 연령대, 서로 다른 취침·기상 시각을 입력하세요.",true);return}profile=p;const ok=save();notice("profileStatus",ok?"개인 설정 저장 완료":"현재 화면에만 저장됨",!ok);update()};
 $("sleepForm").onsubmit=e=>{e.preventDefault();const r={day:$("wakeDay").value,bedDay:$("bedDay").value,bed:$("actualBed").value,wake:$("actualWake").value,natural:$("wakeType").value==="natural"};if(!["natural","forced"].includes($("wakeType").value)||!validSleep(r)){notice("sleepStatus","기상 시각은 현재 이전이어야 하고, 취침부터 기상까지 24시간 이하, 취침~기상 시간은 0보다 커야 합니다. 모든 항목을 확인하세요.",true);return}sleeps=sleeps.filter(x=>x.day!==r.day);sleeps.push(r);const ok=save();notice("sleepStatus",ok?r.day+" 기상 기록 저장 완료"+(r.day<shiftDay(kstDay(),-6)?" (최근 7일 분석 범위 밖)":""):"현재 화면에만 저장됨",!ok);fillSleep(r.day);update()};
 $("deleteSleep").onclick=()=>{const day=$("wakeDay").value;if(!dayOK(day)||!sleeps.some(x=>x.day===day))return;sleeps=sleeps.filter(x=>x.day!==day);const ok=save();notice("sleepStatus",ok?day+" 기상 기록 삭제 완료":"저장 실패",!ok);fillSleep(day);update()};
 function download(name,rows){const url=URL.createObjectURL(new Blob([csv(rows)],{type:"text/csv;charset=utf-8"}));const a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
 $("exportCaffeine").onclick=()=>download("caffeine_records.csv",[["날짜","시각(KST)","음료","수량","1개당 mg","총 mg"],...getRecords().map(r=>[r.day,r.time,r.drink,r.qty,r.mg,r.qty*r.mg])]);
 $("exportSleep").onclick=()=>download("sleep_7days.csv",[["기상 날짜","취침 날짜","취침 시각","기상 시각","취침~기상 시간 h","자연기상 사건(1=자연,0=강제)","취침~기상 시간의 권장 하한 대비 부족 h"],...week().map(r=>[r.day,r.bedDay,r.bed,r.wake,hours(r),r.natural?1:0,profile?Math.max(0,sleepGoal(profile.age)-hours(r)):""])]);
 $("exportKM").onclick=()=>download("kaplan_meier_7days.csv",[["취침~기상 시간 h","위험집단","자연기상 사건","중도절단","생존확률"],...km(week().map(r=>({hours:hours(r),natural:r.natural}))).map(p=>[p.hours,p.risk,p.events,p.censored,p.survival])]);
 return {update};
}
