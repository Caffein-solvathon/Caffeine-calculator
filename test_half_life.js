const fs=require("node:fs");
const vm=require("node:vm");
const assert=require("node:assert/strict");
const model=fs.readFileSync(__dirname+"/calendar_ui/analysis_model.js","utf8");
const fit=vm.runInNewContext(model+"\npersonalHalfLifeFit");
const synthetic=Array.from({length:32},(_,i)=>{
 const doses=i%4===0?[]:[{mg:40+(i%5)*25,lagHours:2+(i%9)}];
 return {day:String(i).padStart(3,"0"),doses,latency:10+.6*doses.reduce((s,d)=>s+d.mg*2**(-d.lagHours/6),0)};
});
const r=fit(synthetic);assert.ok(r.accepted);assert.equal(r.h,6);
assert.ok(!fit(synthetic.slice(0,5)).accepted);
assert.ok(!fit(synthetic.map(x=>({...x,latency:10}))).accepted);
assert.ok(!fit(synthetic.map(x=>({...x,latency:10+.6*x.doses.reduce((s,d)=>s+d.mg*2**(-d.lagHours/8),0)}))).accepted);
assert.ok(!fit(synthetic.map(x=>({...x,latency:10+.6*x.doses.reduce((s,d)=>s+d.mg*2**(-d.lagHours/5),0)}))).accepted);
console.log("half-life synthetic tests passed");
