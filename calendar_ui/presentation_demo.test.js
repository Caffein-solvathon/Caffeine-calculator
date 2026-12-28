const assert=require("node:assert/strict");
const {demoResidual}=require("./presentation_demo.js");
assert.equal(demoResidual(100,10,15,5),50);
assert.equal(demoResidual(100,10,20,5),25);
assert.equal(demoResidual(0,10,20,5),0);
assert.equal(demoResidual(80,23,28,5),40);
assert.throws(()=>demoResidual(80,18,10,5),RangeError);
assert.throws(()=>demoResidual(80,10,20,0),RangeError);
console.log("6 scenario tests passed");
