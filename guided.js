(function(root){
'use strict';
const E=typeof module!=='undefined'?require('./engine.js'):root.LabEngine;
const scenarios=[
 {id:'family',title:'Find housing for a displaced family',category:'Matching',caseId:'H001',description:'A family needs four bedrooms near work, healthcare and their school. Compare housing that satisfies every required check.',goal:'Rank suitable options and create a review request without approving a placement.',steps:[['Find suitable options','Check vacancy, location, rent, inspection and bedrooms.'],['Review the top option','Explain its ranking and supporting evidence.'],['Record review request','Prepare a fictional review record; no lease is executed.']]},
 {id:'access',title:'Verify an accessible home',category:'Accessibility',caseId:'H000',description:'A household needs a pet-friendly two-bedroom home with verified accessibility features.',goal:'Exclude missing accessibility evidence; restore a candidate only when a simulated qualified review supplies evidence.',steps:[['Find accessible options','Require verified accessibility evidence.'],['Report missing evidence','Simulate loss of the selected unit’s verification.'],['Record simulated inspection evidence','Restore the verified flag after a fictional qualified review.']]},
 {id:'vacancy',title:'React to a lost vacancy',category:'Freshness',caseId:'H000',description:'A promising property becomes unavailable before the placement can be reviewed.',goal:'Remove the unavailable property immediately and rerank without weakening mandatory rules.',steps:[['Find available options','Screen and rank the original inventory.'],['Receive landlord withdrawal','Simulate a newer update that says the top unit is unavailable.'],['Prepare alternate for review','Record the new best option instead of the withdrawn unit.']]},
 {id:'nomatch',title:'Escalate when no property fits',category:'Exception handling',caseId:'H099',description:'A household requires five bedrooms and accessible features. No available unit meets the requirements.',goal:'Abstain from matching and request additional inventory or authorized review; never silently relax requirements.',steps:[['Check all inventory','Run all required checks for this case.'],['Review the blockers','Identify why the engine returned no eligible candidate.'],['Create sourcing request','Record an escalation with the original constraints unchanged.']]},
 {id:'landlord',title:'Onboard a landlord submission',category:'Provider workflow',caseId:'H000',description:'A provider submits an additional rental property. Its inspection and accessibility flags are still pending.',goal:'Keep an incomplete listing out of candidate results until evidence and vacancy are confirmed.',steps:[['Submit fictional unit','Add the property with pending evidence.'],['Verify simulated evidence','Record a fictional qualified inspection and confirmed vacancy.'],['Prepare property for review','Show the accepted new source record and its evidence trail.']]},
 {id:'hold',title:'Prevent two cases holding one unit',category:'Leasing controls',caseId:'H000',description:'Two fictional caseworkers try to hold the same candidate at the same time.',goal:'An exclusive simulated hold blocks a second claim; expiration releases it for screening again.',steps:[['Find and hold a unit','Create a temporary, nonbinding hold for the first fictional case.'],['Try a competing hold','Attempt the same hold for another case; reject the conflict.'],['Expire and release hold','Advance the simulation clock and release the unit.']]},
 {id:'feed',title:'Recover after a source interruption',category:'Data resilience',caseId:'H000',description:'The source for a recommended unit stops confirming vacancy. Delayed and duplicate updates arrive after recovery.',goal:'Exclude stale inventory, accept the newer confirmation, and ignore replayed or older events.',steps:[['Check current inventory','Identify the recommended candidate and source.'],['Simulate source interruption','Age out records from that source and rerank.'],['Recover source and replay updates','Apply a new confirmation, then test duplicate and older updates.']]}
];
const clone=x=>({...x});
function create(data,id){
 const spec=scenarios.find(s=>s.id===id);if(!spec)throw Error('Unknown scenario');
 const inventory=E.normalize(data).map(clone), c=clone(data.cases.find(c=>c.id===spec.caseId)), initial=E.run(inventory,c);
 return {spec,inventory,c,initial,count:initial.candidates.length,baselineTop:initial.candidates[0]?.p.id??null,target:null,step:0,events:[],holds:new Map(),clock:0,seen:new Set(),review:null};
}
function event(s,type,message,extra={}){s.events.push({sequence:s.events.length+1,type,message,...extra});}
function screen(s){return E.run(s.inventory.filter(p=>!(s.holds.get(p.id)?.until>s.clock)),s.c);}
function revise(s,id,patch){let p=s.inventory.find(p=>p.id===id);if(!p)throw Error('Unit missing');let next={...p,...patch,version:p.version+1};s.inventory=s.inventory.map(x=>x.id===id?next:x);return clone(next);}
function apply(s,p){let current=s.inventory.find(x=>x.id===p.id);
 if(current&&p.version<current.version)return 'OLDER_IGNORED';
 if(current&&p.version===current.version){let same=Object.keys(p).sort().every(k=>p[k]===current[k])&&Object.keys(p).length===Object.keys(current).length;if(same)return 'DUPLICATE_IGNORED';return 'CONFLICT_REVIEW_REQUIRED'}
 if(!current)s.inventory.push(clone(p));else s.inventory=s.inventory.map(x=>x.id===p.id?clone(p):x);return 'ACCEPTED';}
function hold(s,id,caseId,expectedRevision){const p=s.inventory.find(x=>x.id===id),h=s.holds.get(id);if(!p||p.version!==expectedRevision||E.fail(p,s.c).length)return 'REVALIDATION_FAILED';if(h&&h.until>s.clock)return h.caseId===caseId?'ALREADY_HELD':'HOLD_CONFLICT';s.holds.set(id,{caseId,until:s.clock+15,revision:expectedRevision});return 'HELD';}
function advance(s){
 if(s.step>=3)return s;const k=s.spec.id,i=s.step;let p,now;
 if(i===0){
  s.target=s.baselineTop;
  if(k==='landlord'){
   p=s.inventory.find(x=>x.id===s.baselineTop);s.target='SYN-LANDLORD-001';s.inventory.push({...p,id:s.target,source:'landlord-portal-synthetic',version:1,inspection:'pending',accessibility:'unknown',vacancy:false});event(s,'SUBMITTED','Provider submission received; vacancy and inspection evidence are pending.',{unit:s.target});
  }else if(k==='hold'){
   p=s.inventory.find(x=>x.id===s.target);s.targetRevision=p.version;event(s,hold(s,p.id,s.c.id,p.version),'First case placed a simulated 15-minute review hold.',{unit:p.id});
  }else event(s,'SCREENED',s.count+' candidate(s) passed the baseline screening.',{unit:s.target});
 }else if(i===1){
  if(k==='family'){p=s.initial.candidates[0];event(s,'EVIDENCE_REVIEWED','Top candidate '+p.p.id+' has all screening gates satisfied; ranking score '+p.score+' (lower is better).',{unit:p.p.id});}
  if(k==='access'){revise(s,s.target,{accessibility:'unknown'});event(s,'EVIDENCE_MISSING','Accessibility evidence was marked unknown; unit removed from eligible results.',{unit:s.target});}
  if(k==='vacancy'){revise(s,s.target,{vacancy:false,updated:E.ASOF});event(s,'WITHDRAWN','Landlord sent a newer unavailable event; unit removed from ranking.',{unit:s.target});}
  if(k==='nomatch'){let reasons=E.run(s.inventory,s.c).blocked;event(s,'BLOCKERS_REVIEWED','No candidate passes all mandatory rules; insufficient bedrooms affected '+(reasons['Bedroom requirement not met']||0)+' records (overlapping reasons).');}
  if(k==='landlord'){revise(s,s.target,{inspection:'recorded_pass',accessibility:'verified',vacancy:true,updated:E.ASOF});event(s,'SIMULATED_INSPECTION','Fictional inspector evidence and vacancy confirmation recorded. No real inspection occurred.',{unit:s.target});}
  if(k==='hold'){let outcome=hold(s,s.target,'SYN-COMPETING-CASE',s.targetRevision);event(s,outcome,'Second fictional case attempted the same unit. '+(outcome==='HOLD_CONFLICT'?'Request blocked; first hold remains.':'Unexpected outcome.'),{unit:s.target});}
  if(k==='feed'){p=s.inventory.find(x=>x.id===s.target);s.source=p.source;s.old=clone(p);s.inventory=s.inventory.map(x=>x.source===s.source?{...x,updated:Math.min(x.updated,E.ASOF-E.TTL-1)}:x);event(s,'SOURCE_STALE','Freshness window expired for '+s.source+'; stale source inventory is no longer eligible.',{unit:s.target});}
 }else{
  if(k==='family'||k==='vacancy'||k==='landlord'){now=screen(s);let id=k==='landlord'?s.target:now.candidates[0]?.p.id??null;s.review={status:'REVIEW_REQUESTED',unit:id,not_a_placement:true};event(s,'REVIEW_REQUESTED','Fictional review request recorded; no actual unit has been leased or approved.',{unit:id});}
  if(k==='access'){revise(s,s.target,{accessibility:'verified'});event(s,'SIMULATED_VERIFICATION','Fictional qualified-review flag restored; candidate can re-enter ranking.',{unit:s.target});}
  if(k==='nomatch'){s.review={status:'SOURCING_ESCALATION',requirements:clone(s.c),not_a_placement:true};event(s,'SOURCING_ESCALATION','Escalation prepared with mandatory requirements unchanged.');}
  if(k==='hold'){s.clock=15;s.holds.delete(s.target);event(s,'HOLD_EXPIRED','The simulated hold expired and the unit is available for review again.',{unit:s.target});}
  if(k==='feed'){let updated={...s.old,version:s.old.version+1,updated:E.ASOF};event(s,apply(s,updated),'Newer vacancy confirmation accepted.',{unit:s.target});event(s,apply(s,updated),'Exact replay evaluated; no duplicate unit created.',{unit:s.target});event(s,apply(s,s.old),'Older revision evaluated; newer confirmation preserved.',{unit:s.target});}
 }
 s.step++;return s;
}
function report(s){let r=screen(s);return {synthetic_only:true,scenario:s.spec.id,case:clone(s.c),completed_steps:s.step,baseline_candidates:s.count,current_candidates:r.candidates.length,top_unit:r.candidates[0]?.p.id??null,target:s.target,active_holds:[...s.holds.entries()].filter(([,h])=>h.until>s.clock).map(([unit,h])=>({unit,...h})),review:s.review,events:s.events.map(x=>({...x})),rule_version:E.VERSION,ranked_candidates:r.candidates.map(x=>({unit:x.p.id,score:x.score,revision:x.p.version})),exclusions:r.blocked};}
const api={scenarios,create,advance,screen,report,apply,hold};if(typeof module!=='undefined')module.exports=api;else root.GuidedLab=api;
})(typeof globalThis!=='undefined'?globalThis:this);
