(function(root){
'use strict';
const NOW=Date.parse('2026-12-16T17:00:00Z'), MAX_AGE=30*86400000, VACANCY_AGE=24*3600000;
const schemas=[
 ['entrance','Step-free entrance','Household-specific requirement',v=>v===true],
 ['door','Door clear opening','≥32 in; opening depth ≤24 in (ADA 404.2.3)',v=>v&&Number.isFinite(v.width)&&Number.isFinite(v.depth)&&v.width>=32&&v.depth>0&&v.depth<=24],
 ['route','Clear route segment','≥36 in, selected segment; exceptions not evaluated (403.5.1)',v=>Number.isFinite(v)&&v>=36],
 ['turn','Circular turning space','≥60 in diameter; circular option only (304.3.1)',v=>Number.isFinite(v)&&v>=60],
 ['shower','Standard roll-in shower','≥30 × 60 in; ≥60 in entry, selected dimension check (608.2.2)',v=>v&&[v.width,v.length,v.entry].every(Number.isFinite)&&v.width>=30&&v.length>=60&&v.entry>=60],
 ['grab','Grab-bar evidence','Observed/documented; mounting and structural adequacy not evaluated',v=>v===true]
];
const presets=[['complete','Complete measurements','All selected observations supplied by a fictional inspector.'],['missing','Missing route measurement','A required feature has no evidence.'],['narrow','Narrow doorway','Clear opening is below the example threshold.'],['stale','Expired measurement','The illustrative 30-day review window has passed.'],['conflict','Conflicting observations','Two observations disagree about the same opening.'],['landlord','Landlord-only evidence','Self-reported observations need qualified corroboration.'],['revision','Changed property revision','Inspection record no longer matches current unit revision.']];
const clone=x=>JSON.parse(JSON.stringify(x));
function inspection(id){
 if(!presets.some(x=>x[0]===id))throw Error('Unknown preset');
 const values=[true,{width:34,depth:8},38,62,{width:32,length:60,entry:60},true];
 let records=schemas.map(([key],i)=>({feature:key,value:values[i],unitId:'U0990',revision:4,observedAt:new Date(NOW-86400000).toISOString(),source:'SIM-INSPECTOR-01',sourceRole:'qualified_inspector',ref:'SIM-OBS-'+(i+1)}));
 if(id==='missing')records=records.filter(x=>x.feature!=='route');
 if(id==='narrow')records[1].value.width=29;
 if(id==='stale')records[1].observedAt=new Date(NOW-31*86400000).toISOString();
 if(id==='conflict')records.push({...records[1],value:{width:29,depth:8},ref:'SIM-CONFLICT'});
 if(id==='landlord')records=records.map(x=>({...x,source:'SIM-LANDLORD',sourceRole:'landlord'}));
 if(id==='revision')records=records.map(x=>({...x,revision:3}));
 return {synthetic:true,unitId:'U0990',revision:4,caseId:'H000',preset:id,records,review:null};
}
function inspect(s){
 const rows=schemas.map(([key,label,criteria,check])=>{
  const r=s.records.filter(x=>x.feature===key);let reason='Selected dimension / observation passes';
  if(!r.length)reason='Missing evidence';
  else if(new Set(r.map(x=>JSON.stringify(x.value))).size>1)reason='Conflicting observations';
  else if(r.some(x=>x.unitId!==s.unitId||x.revision!==s.revision))reason='Unit/revision mismatch';
  else if(r.some(x=>!Number.isFinite(Date.parse(x.observedAt))||Date.parse(x.observedAt)>NOW||NOW-Date.parse(x.observedAt)>MAX_AGE))reason='Expired or invalid observation date';
  else if(r.some(x=>!x.ref||!x.source||x.sourceRole!=='qualified_inspector'))reason='Qualified source evidence required';
  else if(!r.every(x=>check(x.value)))reason='Selected requirement not satisfied';
  return {key,label,criteria,observations:r,pass:reason==='Selected dimension / observation passes',reason};
 });
 const all=rows.every(x=>x.pass), digest=JSON.stringify(s.records);
 const reviewed=all&&s.review?.role==='qualified_reviewer'&&s.review?.unitId===s.unitId&&s.review?.revision===s.revision&&s.review?.recordSnapshot===digest&&s.review?.reviewer==='SIM-REVIEWER-02'&&s.review?.at===new Date(NOW).toISOString();
 return {rows,all,reviewed,status:reviewed?'REVIEWED_SELECTED_FEATURES':all?'REVIEW_REQUIRED':'BLOCKED',notCertification:true};
}
function review(s,role='qualified_reviewer'){
 if(role!=='qualified_reviewer'||!inspect(s).all)return {...s,review:null};
 return {...s,review:{role,reviewer:'SIM-REVIEWER-02',unitId:s.unitId,revision:s.revision,recordSnapshot:JSON.stringify(s.records),at:new Date(NOW).toISOString()}};
}
const feedSamples=[
 {source:'reso-demo',event:{ListingKey:'SIM-RESO-101',StandardStatus:'Active',ListPrice:1650,BedroomsTotal:2,ModificationTimestamp:'2026-12-16T12:00:00Z'}},
 {source:'rentcast-demo',event:{id:'SIM-RENT-202',status:'Active',price:1490,bedrooms:3,lastSeenDate:'2026-12-16T10:00:00Z'}},
 {source:'reso-demo',event:{ListingKey:'SIM-RESO-103',StandardStatus:'Active',ListPrice:-10,BedroomsTotal:2,ModificationTimestamp:'2026-12-16T12:00:00Z'}}
];
function adapt(source,e){
 if(!['reso-demo','rentcast-demo'].includes(source))throw Error('Unsupported synthetic source');
 const a=source==='reso-demo',id=a?e.ListingKey:e.id,status=a?e.StandardStatus:e.status,rent=a?e.ListPrice:e.price,beds=a?e.BedroomsTotal:e.bedrooms,observed=a?e.ModificationTimestamp:e.lastSeenDate,t=Date.parse(observed);
 if(typeof id!=='string'||!id.startsWith('SIM-')||!['Active','Inactive'].includes(status)||!Number.isFinite(rent)||rent<=0||!Number.isInteger(beds)||beds<0||!Number.isFinite(t)||t>NOW)throw Error('Invalid synthetic record');
 return {key:source+':'+id,source,id,status,rent,beds,observedAt:new Date(t).toISOString(),observedMs:t,authority:null,conflict:false};
}
function createFeed(){return {synthetic:true,records:{},events:[],invalid:0,replays:0,older:0,conflicts:0}}
function ingest(s,source,e){
 let x;try{x=adapt(source,e)}catch(err){s.invalid++;s.events.push({type:'INVALID',source,reason:err.message});return s}
 const old=s.records[x.key], identity=r=>JSON.stringify([r.key,r.status,r.rent,r.beds,r.observedMs]);
 if(old&&x.observedMs<old.observedMs){s.older++;s.events.push({type:'OLDER_IGNORED',key:x.key});return s}
 if(old&&x.observedMs===old.observedMs){
  if(identity(x)===identity(old)){s.replays++;s.events.push({type:'REPLAY_IGNORED',key:x.key})}
  else{old.conflict=true;old.authority=null;s.conflicts++;s.events.push({type:'CONFLICT_QUARANTINED',key:x.key})}return s;
 }
 s.records[x.key]=x;s.events.push({type:'DISCOVERY_IMPORTED',key:x.key});return s;
}
function gate(r){
 if(!r||r.conflict)return 'QUARANTINED';
 if(r.status!=='Active')return 'NOT_LISTED';
 if(!r.authority)return 'UNCONFIRMED';
 const a=r.authority,t=Date.parse(a.at);
 if(a.role!=='authorized_property_manager'||a.key!==r.key||a.observedAt!==r.observedAt||!Number.isFinite(t)||t<r.observedMs||t>NOW||NOW-t>VACANCY_AGE)return 'STALE_OR_INVALID';
 return a.available===true?'VACANCY_CONFIRMED': 'WITHDRAWN';
}
function confirm(s,key,available,role='authorized_property_manager',at=new Date(NOW).toISOString()){
 const r=s.records[key];if(!r||r.conflict||role!=='authorized_property_manager'||typeof available!=='boolean'){s.events.push({type:'CONFIRMATION_REJECTED',key});return s}
 const t=Date.parse(at),prior=Date.parse(r.authority?.at);
 if(!Number.isFinite(t)||t>NOW||t<r.observedMs||(Number.isFinite(prior)&&t<prior)){s.events.push({type:'CONFIRMATION_REJECTED',key});return s}
 if(r.authority&&t===prior&&r.authority.available!==available){r.authority=null;r.conflict=true;s.conflicts++;s.events.push({type:'AUTHORITY_CONFLICT_QUARANTINED',key});return s}
 r.authority={role,key,observedAt:r.observedAt,at,available,ref:'SIM-MANAGER-CONFIRMATION'};s.events.push({type:available?'VACANCY_CONFIRMED':'VACANCY_WITHDRAWN',key});return s;
}
function demoFeed(){const s=createFeed();feedSamples.forEach(x=>ingest(s,x.source,x.event));ingest(s,feedSamples[0].source,feedSamples[0].event);ingest(s,'reso-demo',{...feedSamples[0].event,ModificationTimestamp:'2026-12-15T12:00:00Z'});return s}
const api={NOW,MAX_AGE,VACANCY_AGE,presets,inspection,inspect,review,feedSamples,adapt,createFeed,ingest,gate,confirm,demoFeed,clone};
if(typeof module!=='undefined')module.exports=api;else root.Assurance=api;
})(typeof globalThis!=='undefined'?globalThis:this);
