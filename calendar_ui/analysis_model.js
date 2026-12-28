/* Independent model functions: no DOM or storage. */
function referenceAmount(weight,vd=.6,target=7.3*194.19/1000){return weight*vd*target}

function intakeLimit(weight,age){if(!Number.isFinite(weight)||weight<1||weight>300||!["teen","adult"].includes(age))throw new RangeError("invalid profile");return age==="teen"?weight*2.5:400}

function sleepGoal(age){return age==="teen"?8:7}

function crossing(now,amount,target,half=5){return amount<=target?now:now+Math.ceil(half*Math.log2(amount/target)*60)*60000}

function duration(bed,wake,latency,awake){return (wake-bed)/3600000-(latency+awake)/60}

function km(records){
 const sorted=[...records].sort((a,b)=>a.hours-b.hours);
 let risk=sorted.length,s=1,points=[{hours:0,risk,events:0,censored:0,survival:1}];
 for(let i=0;i<sorted.length;){
  const h=sorted[i].hours;let events=0,censored=0;
  while(i<sorted.length&&sorted[i].hours===h){if(sorted[i].natural)events++;else censored++;i++}
  s*=1-events/risk;
  points.push({hours:h,risk,events,censored,survival:s});
  risk-=events+censored;
 }
 return points;
}

function csv(rows){
 const quote=x=>{let s=String(x??"");if(typeof x==="string"&&/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 return "\uFEFF"+rows.map(r=>r.map(quote).join(",")).join("\r\n");
}

// Exploratory median, not a measurement of biological sleep need.
function kmMedian(points){return points.find(p=>p.survival<=0.5)?.hours??null}
function sleepPlanningGoal(age,median){return sleepGoal(age)} // KM is displayed separately, not a prescriptive sleep target.
// Fixed half-life scenarios; each must use its own current residual.
function halfLifeScenarios(records,now,goalAt,bedAt,target,residualFn){return [3,5,8].map(h=>{const current=residualFn(records,now,h);return {h,current,atGoal:residualFn(records,goalAt,h),atBed:residualFn(records,bedAt,h),cross:crossing(now,current,target,h)}})}

// Experimental sleep-response fitting, NOT a measured pharmacokinetic half-life.
// Each sample has latency in minutes and doses [{mg,lagHours}] before bedtime.
function personalHalfLifeFit(samples){
 const grid=Array.from({length:51},(_,i)=>(30+i)/10),mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
 const exposure=(r,h)=>r.doses.reduce((s,d)=>s+d.mg*Math.pow(2,-d.lagHours/h),0);
 const baseline=r=>exposure(r,8)<=1;
 const rows=[...samples].filter(r=>Number.isFinite(r.latency)&&r.latency>=0&&Array.isArray(r.doses)&&r.doses.every(d=>Number.isFinite(d.mg)&&d.mg>=0&&Number.isFinite(d.lagHours)&&d.lagHours>=0)).sort((a,b)=>a.day.localeCompare(b.day));
 const low=rows.filter(baseline).length, info={count:rows.length,low,accepted:false,curve:[]};
 const fail=reason=>({...info,reason});
 if(rows.length<14||low<5)return fail("유효 기록 14일 및 낮은 노출 기록 5일 이상이 필요합니다.");
 const hold=Math.max(4,Math.ceil(rows.length*.2)),train=rows.slice(0,-hold),test=rows.slice(-hold);
 const exposed=train.filter(r=>!baseline(r)),lags=exposed.map(r=>Math.min(...r.doses.filter(d=>d.mg>0).map(d=>d.lagHours)));
 if(train.filter(baseline).length<5||exposed.length<5||test.filter(r=>!baseline(r)).length<2||Math.max(...lags)-Math.min(...lags)<4)return fail("학습 구간의 낮은 노출 5일·노출 5일, 검증 구간 노출 2일 및 섭취~취침 간격 차이 4시간 이상이 필요합니다.");
 function fit(data,h){
  const x=data.map(r=>exposure(r,h)),y=data.map(r=>r.latency),mx=mean(x),my=mean(y),xx=x.reduce((s,v)=>s+(v-mx)**2,0);
  let beta=xx>1e-10?Math.max(0,x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/xx):0;
  let a=my-beta*mx;if(a<0){a=0;beta=Math.max(0,x.reduce((s,v,i)=>s+v*y[i],0)/Math.max(1e-10,x.reduce((s,v)=>s+v*v,0)))}
  const sse=y.reduce((s,v,i)=>s+(v-a-beta*x[i])**2,0);return {h,a,beta,sse};
 }
 const scan=data=>grid.map(h=>fit(data,h)),best=curve=>curve.reduce((a,b)=>b.sse<a.sse?b:a);
 const training=scan(train),chosen=best(training),fixed=training[20],all=scan(rows),final=best(all);
 const rmse=(m,data)=>Math.sqrt(mean(data.map(r=>(r.latency-m.a-m.beta*exposure(r,m.h))**2)));
 const e=rmse(chosen,test),e5=rmse(fixed,test),constant=Math.sqrt(mean(test.map(r=>(r.latency-mean(train.map(x=>x.latency)))**2)));
 const near=all.filter(p=>p.sse<=final.sse+Math.max(1,final.sse*.1)),width=near.at(-1).h-near[0].h;
 Object.assign(info,{curve:all.map(p=>({h:p.h,sse:p.sse})),baseline:mean(rows.filter(baseline).map(r=>r.latency)),train:train.length,test:test.length,rmse:e,rmse5:e5,constant,near:[near[0].h,near.at(-1).h],trainH:chosen.h,candidate:final.h,intercept:final.a,beta:final.beta});
 if(final.h===3||final.h===8||chosen.h===3||chosen.h===8||final.beta<=0||chosen.beta<=0)return fail("탐색 경계 또는 양의 수면 반응을 식별하지 못해 추정을 보류합니다.");
 if(width>2||Math.abs(final.h-chosen.h)>1)return fail("오차 곡선이 평탄하거나 기간에 따라 추정값이 불안정합니다.");
 if(e5<.1||e>e5*.9||e>=constant)return fail("시간순 검증에서 5시간 모델 대비 10% 이상 오차 개선 및 상수 모델 개선을 확인하지 못했습니다.");
 return {...info,accepted:true,h:final.h,reason:"시간순 검증과 안정성 기준 통과"};
}

// Isolated hypothetical comparison. Times are minutes relative to a shared day.
function compareHypothetical({weight,age,oldMg,newMg,oldAt,newAt,bedAt,half}){
 const limit=intakeLimit(weight,age);
 if(![3,5,8].includes(half)||![oldMg,newMg].every(v=>Number.isFinite(v)&&v>=0&&v<=1000)||![oldAt,newAt,bedAt].every(v=>Number.isFinite(v)&&v>=0&&v<2880)||oldAt>bedAt||newAt>bedAt)throw new RangeError("invalid scenario");
 const before=oldMg*2**(-(bedAt-oldAt)/60/half),after=newMg*2**(-(bedAt-newAt)/60/half);
 return {before,after,change:before-after,percent:before>0?(before-after)/before*100:null,oldRatio:oldMg/limit*100,newRatio:newMg/limit*100,limit};
}
function pearsonPairs(points){
 if(points.length<3)return null;
 const mean=k=>points.reduce((s,p)=>s+p[k],0)/points.length,x=mean("x"),y=mean("y");
 let xx=0,yy=0,xy=0;for(const p of points){const a=p.x-x,b=p.y-y;xx+=a*a;yy+=b*b;xy+=a*b}
 return xx>1e-12&&yy>1e-12?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null;
}
function weeklySummary(days,records,sleeps,weight,age,dayStatus){
 const limit=weight==null?null:intakeLimit(weight,age);
 const daily=days.map(day=>{const items=records.filter(r=>r.day===day),total=items.reduce((s,r)=>s+r.mg*r.qty,0),confirmed=dayStatus(day)!=="unknown";return {day,total,confirmed,known:items.length>0||confirmed}});
 const intervals=sleeps.map(r=>r.hours);
 return {daily,limit,over:limit===null?null:daily.filter(d=>d.total>limit).length,confirmed:daily.filter(d=>d.confirmed).length,average:intervals.length?intervals.reduce((a,b)=>a+b,0)/intervals.length:null,sleepCount:intervals.length};
}

// Deterministic synthetic demo, not an observed or recommended consumption pattern.
function buildDemoData(today,now){
 const shift=(d,k)=>new Date(Date.parse(d+"T00:00:00Z")+k*86400000).toISOString().slice(0,10),at=(d,t)=>Date.parse(d+"T"+t+":00+09:00");
 const records=[],sleeps=[],completedDays=[];
 for(let i=0;i<56;i++){
  const day=shift(today,i-57),p=i%8;
  if(p<4){const times=["09:00","13:00","17:00","19:00"],amounts=[80,100,60,120];records.push({id:"demo-"+i,day,time:times[p],drink:p%2?"커피 (가상)":"에너지음료 (가상)",qty:1,mg:amounts[(i+Math.floor(i/8))%4]});if(p===1)records.push({id:"demo-extra-"+i,day,time:"10:00",drink:"녹차 (가상)",qty:1,mg:22})}
  completedDays.push(day);
  if(i<3)continue;
  const bed="23:00",wakeDay=shift(day,1),natural=[0,6].includes(new Date(wakeDay+"T00:00:00Z").getUTCDay()),wake=natural?"08:00":"06:30";
  const x=records.reduce((s,r)=>{const dt=(at(day,bed)-at(r.day,r.time))/3600000;return dt>=0?s+r.mg*r.qty*2**(-dt/6):s},0);
  sleeps.push({day:wakeDay,bedDay:day,bed,wake,natural,latency:Math.round(10+.7*x+((i%3)-1)*.3),factors:"none",flags:[]});
 }
 for(const [time,mg,drink] of [["08:00",80,"커피 (가상)"],["12:00",35,"콜라 (가상)"]])if(at(today,time)<=now)records.push({id:"demo-today-"+time,day:today,time,mg,drink,qty:1});
 return {profile:{weight:60,age:"teen",bed:"23:00",wake:"07:00"},records,sleeps,completedDays};
}
