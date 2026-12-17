(function(root){
'use strict';
const ASOF=1000000, TTL=1440, VERSION='demo-rules-2026-12-16-v1';
function normalize(data){return data.records.map(row=>Object.fromEntries(data.columns.map((k,i)=>[k,row[i]])));}
function fail(p,c){
return [
[p.region!==c.region,'Outside authorized incident'],
[!p.vacancy,'Not vacant'],
[ASOF-p.updated>TTL,'Stale vacancy'],
[!p.program_ok,'Direct Lease program restriction'],
[!p.ia_area,'Outside approved IA area'],
[p.inspection!=='recorded_pass','Inspection evidence pending/failed'],
[p.rent>p.approved_limit||!p.approval_ref,'Rent approval missing/exceeded'],
[p.bedrooms<c.beds,'Bedroom requirement not met'],
[c.pet&&!p.pet_ok,'Pet requirement not met'],
[c.needs_access&&p.accessibility!=='verified','Accessibility evidence absent/unknown'],
[!c.needs_access&&c.reserve_access&&p.accessibility==='verified','Accessible unit reserved']
].filter(x=>x[0]).map(x=>x[1]);
}
function rank(p,c){let work=Math.abs(p.x-c.dx)+Math.abs(p.y-c.dy),medical=Math.abs(p.x-c.hx)+Math.abs(p.y-c.hy),school=Number(p.school!==c.school),rent=Math.floor(p.rent/100);return {score:2*work+3*medical+15*school+rent,work,medical,school,rent};}
function run(props,c){let candidates=[],blocked={},start=performance.now();for(let p of props){let reasons=fail(p,c);if(reasons.length){reasons.forEach(s=>blocked[s]=(blocked[s]||0)+1);continue;}candidates.push({p,...rank(p,c)});}candidates.sort((a,b)=>a.score-b.score||(a.p.id<b.p.id?-1:a.p.id>b.p.id?1:0));return {candidates,blocked,elapsed:performance.now()-start};}
const api={ASOF,TTL,VERSION,normalize,fail,rank,run};
if(typeof module!=='undefined')module.exports=api; else root.LabEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
