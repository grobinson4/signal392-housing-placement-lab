const assert=require('node:assert/strict');
const data=require('./fixtures.js');
const engine=require('./engine.js');
const props=engine.normalize(data);
assert.equal(props.length,1000);
let checked=0;
for(let i=0;i<data.cases.length;i++){
 const actual=engine.run(props,data.cases[i]).candidates.map(x=>[x.p.id,x.score]);
 assert.deepEqual(actual,data.expected[i],data.cases[i].id);
 checked+=actual.length;
}
const a=engine.run(props,data.cases[0]); const p=a.candidates[0].p;
const changed=props.map(x=>x.id===p.id?{...x,vacancy:false}:x);
assert(!engine.run(changed,data.cases[0]).candidates.some(x=>x.p.id===p.id));
assert.equal(engine.run(props,data.cases[99]).candidates.length,0);
console.log('PASS: '+data.cases.length+' full ordered candidate lists; '+checked+' candidate pairs agree with SQL oracle; vacancy withdrawal and no-match scenarios passed.');
