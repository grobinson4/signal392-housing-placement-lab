(function(){
'use strict';
const A=Assurance, E=LabEngine, $=id=>document.getElementById(id), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let inspection=A.inspection('complete'), feed=null, evaluated=false;
const case0=LAB_DATA.cases.find(x=>x.id==='H000'), original=E.normalize(LAB_DATA);
const format=v=>v===undefined?'No observation':typeof v==='object'?Object.entries(v).map(([k,n])=>k+' '+n+' in').join(' · '):typeof v==='boolean'?(v?'Observed':'Not observed'):v+' in';
function renderInspection(message){
 const r=A.inspect(inspection), available=E.run(original.map(p=>p.id===inspection.unitId?{...p,accessibility:r.reviewed?'verified':'unknown'}:p),case0).candidates.length;
 $('inspectionRows').innerHTML=r.rows.map(x=>'<tr><th scope="row">'+esc(x.label)+'<div class="small muted">'+esc(x.criteria)+'</div></th><td>'+esc(x.observations.map(y=>format(y.value)).join(' / ')||'No observation')+'<div class="small muted">'+esc(x.observations.map(y=>y.ref+' · '+y.sourceRole+' · '+y.observedAt.slice(0,10)+' · rev '+y.revision).join(' / '))+'</div></td><td><span class="pill '+(evaluated?(x.pass?'green':'red'):'gray')+'">'+esc(evaluated?x.reason:'Not evaluated')+'</span></td></tr>').join('');
 $('inspectionMetrics').innerHTML='<div class="guide-stat"><span>Selected features passing</span><b>'+(evaluated?r.rows.filter(x=>x.pass).length+'/6':'—')+'</b></div><div class="guide-stat"><span>Fictional qualified review</span><b style="font-size:18px">'+(r.reviewed?'Recorded':'Pending')+'</b></div><div class="guide-stat current"><span>Case H000 candidates</span><b>'+available+'</b></div>';
 $('inspectionReview').disabled=!evaluated||!r.all||r.reviewed;
 $('inspectionEvaluate').disabled=evaluated;
 $('inspectionDownload').disabled=!evaluated;
 $('inspectionStatus').textContent=message||(!evaluated?'Step 1: evaluate the selected observations.':r.reviewed?'Selected evidence reviewed. The example candidate re-enters screening; no actual accessibility finding or placement.':r.all?'Step 2: record a fictional qualified review. Evidence alone does not restore this candidate.':'Blocked: resolve the listed issues before qualified review. The candidate remains excluded.');
}
$('inspectionPreset').innerHTML=A.presets.map(x=>'<option value="'+x[0]+'">'+esc(x[1])+'</option>').join('');
$('inspectionPreset').addEventListener('change',()=>{inspection=A.inspection($('inspectionPreset').value);evaluated=false;$('inspectionDescription').textContent=A.presets.find(x=>x[0]===inspection.preset)[2];renderInspection()});
$('inspectionEvaluate').addEventListener('click',()=>{evaluated=true;renderInspection()});
$('inspectionReview').addEventListener('click',()=>{inspection=A.review(inspection);renderInspection()});
$('inspectionReset').addEventListener('click',()=>{inspection=A.inspection($('inspectionPreset').value);evaluated=false;renderInspection()});
function download(name,obj){let url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('inspectionDownload').addEventListener('click',()=>download('synthetic-inspection-evidence.json',{record:inspection,evaluation:A.inspect(inspection),certification:false}));
function renderFeed(msg){
 const rows=feed?Object.values(feed.records):[], good=rows.filter(r=>A.gate(r)==='VACANCY_CONFIRMED').length;
 $('feedMetrics').innerHTML='<div class="guide-stat"><span>Normalized discovery records</span><b>'+rows.length+'</b></div><div class="guide-stat current"><span>Confirmed vacancy only</span><b>'+good+'</b></div><div class="guide-stat"><span>Invalid / replay / older / conflict</span><b style="font-size:20px">'+[feed?.invalid||0,feed?.replays||0,feed?.older||0,feed?.conflicts||0].join(' / ')+'</b></div>';
 $('feedRows').innerHTML=rows.map(r=>'<tr><th scope="row">'+esc(r.id)+'<div class="small muted">'+esc(r.source)+'</div></th><td>'+esc(r.beds+' BR · $'+r.rent.toLocaleString('en-US')+'/mo.')+'<div class="small muted">'+esc(r.observedAt)+'</div></td><td><span class="pill '+(A.gate(r)==='VACANCY_CONFIRMED'?'green':'amber')+'">'+esc(A.gate(r).replaceAll('_',' ').toLowerCase())+'</span><div class="small muted">'+esc(r.authority?.ref||'No authorized confirmation')+'</div></td></tr>').join('')||'<tr><td colspan="3">Import the fictional source events to begin.</td></tr>';
 $('feedEvents').innerHTML=feed?feed.events.map(e=>'<li>'+esc(e.type.replaceAll('_',' ').toLowerCase())+' — '+esc(e.key||e.source||'')+'</li>').join(''):'<li>No events yet.</li>';
 const r=feed?.records['reso-demo:SIM-RESO-101'];$('feedImport').disabled=!!feed;$('feedConfirm').disabled=!r||A.gate(r)!=='UNCONFIRMED';$('feedWithdraw').disabled=!r||A.gate(r)!=='VACANCY_CONFIRMED';$('feedConflict').disabled=!r||r.conflict;$('feedDownload').disabled=!feed;
 $('feedStatus').textContent=msg||(!feed?'Step 1: import three fictional listing events, plus a duplicate and older update.':'Discovery data is not vacancy confirmation. A confirmation still requires all other placement gates.');
}
$('feedImport').addEventListener('click',()=>{feed=A.demoFeed();renderFeed('Two discovery records accepted. Invalid, replayed and older records handled. Neither property is confirmed vacant.')});
$('feedConfirm').addEventListener('click',()=>{A.confirm(feed,'reso-demo:SIM-RESO-101',true,'authorized_property_manager','2026-12-16T16:55:00Z');renderFeed('One property now passes the simulated vacancy evidence gate only. Other placement gates have not been assessed.')});
$('feedWithdraw').addEventListener('click',()=>{A.confirm(feed,'reso-demo:SIM-RESO-101',false);renderFeed('Newer withdrawal immediately removes the vacancy confirmation.')});
$('feedConflict').addEventListener('click',()=>{A.ingest(feed,'reso-demo',{...A.feedSamples[0].event,ListPrice:1700});renderFeed('Contradictory observation at the same source version: quarantined, no vacancy confirmation.')});
$('feedReset').addEventListener('click',()=>{feed=null;renderFeed()});
$('feedDownload').addEventListener('click',()=>download('synthetic-source-adapter-evidence.json',{...feed,statuses:Object.values(feed.records).map(r=>({key:r.key,status:A.gate(r)}))}));
$('inspectionDescription').textContent=A.presets[0][2];renderInspection();renderFeed();
})();
