/* Independent model functions: no DOM or storage. */
function referenceAmount(weight,vd=.6,target=7.3*194.19/1000){return weight*vd*target}

function intakeLimit(weight,age){return age==="teen"?weight*2.5:400}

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
function sleepPlanningGoal(age,median){const lower=sleepGoal(age);return median===null?lower:Math.max(lower,Math.min(10,median))}
// Fixed half-life scenarios; each must use its own current residual.
function halfLifeScenarios(records,now,goalAt,bedAt,target,residualFn){return [3,5,8].map(h=>{const current=residualFn(records,now,h);return {h,current,atGoal:residualFn(records,goalAt,h),atBed:residualFn(records,bedAt,h),cross:crossing(now,current,target,h)}})}
