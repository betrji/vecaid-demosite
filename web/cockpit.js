(()=>{
'use strict';
let D=window.VecaidCase,notes={},draft=null;const $=s=>document.querySelector(s),colors=['#83e3c1','#9abbff','#ffba89','#d5a6ea','#efdb86','#81d4df'];
let voices=D.voices.map((v,i)=>({...v,color:colors[i]})),byId=Object.fromEntries(voices.map(v=>[v.id,v])),events=D.events,bySource=Object.fromEntries(D.sources.map(s=>[s.id,s]));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let pos=0,selected=events[0].voice,branch=null,expanded=false,filter='',view='lab';
const sourceLink=s=>s&&/^https:\/\//.test(s.url)?'<a class="source-inline" href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.title)+' ↗</a>':'';
const REPLAY_INTERVAL=4200, reducedFlow=matchMedia('(prefers-reduced-motion: reduce)');
let flowOn=true, pin=null, shown=null, scrubbing=false, meter=null, meterKey='', cycle=0;
const clock=VecaidReplayClock.create({interval:REPLAY_INTERVAL,getCount:()=>events.length,onAdvance:()=>advance()});
function paintPlayback(){
 const running=clock.isRunning(),wants=clock.wantsPlay(),action=wants?'Pause replay':'Play replay';
 const btn=$('#play'),icon=btn.querySelector('path');
 btn.setAttribute('aria-label',action);btn.title=action;btn.querySelector('.play-label').textContent=wants?'Pause':'Play';
 icon.setAttribute('d',wants?'M2 1h3v12H2zM9 1h3v12H9z':'M3 1l9 6-9 6z');
 $('.replay-now').dataset.playing=String(running);
 $('#replay-status').textContent=scrubbing?'Seeking':running?'Playing · Loop':'Paused';
 const key=[cycle,pos,running,scrubbing].join(':');
 if(key!==meterKey){meterKey=key;meter?.cancel();meter=null;if(running&&!reducedFlow.matches)meter=$('.replay-timer').animate?.([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:REPLAY_INTERVAL,easing:'linear',fill:'forwards'})}
}
function reconcile(){clock.setSuspended(document.hidden||view!=='lab'||scrubbing||$('#branch-dialog').open);paintPlayback()}
function controls(){
 const step=$('#step'),e=events[pos],v=byId[e.voice],turn=pos+1,total=events.length;
 step.max=total;if(step.valueAsNumber!==turn)step.value=turn;
 step.setAttribute('aria-valuetext','Event '+turn+' of '+total+': '+v.name+' — '+e.title);
 $('#count').textContent=String(turn).padStart(2,'0')+' / '+total;
 $('.replay-now').style.setProperty('--speaker',v.color);
 const peer=byId[e.peer];
 $('#replay-speaker').textContent=(v.short||v.name)+(peer?' → '+(peer.short||peer.name):'')+':';
 $('#replay-event').textContent=e.title;
 $('#replay-type').textContent=({claim:'Claim',stance:'Position',revise:'Position change',challenge:'Challenge',test:'Experiment',ask:'Question'})[e.kind]||e.kind;
 $('#prev').disabled=$('#next').disabled=total<=1;
 paintPlayback();
}
function jump(n){if(!Number.isFinite(n))return;pos=Math.max(0,Math.min(events.length-1,Math.round(n)));selected=pin?.id||events[pos].voice;renderLab()}
function seek(n){pin=null;clock.reset();cycle++;jump(n)}
function advance(){cycle++;jump((pos+1)%events.length);network.pulse(events[pos].voice)}
function requestPlay(){clock.setRunning(true);if(clock.isRunning())advance();else paintPlayback()}
function choose(id){pin={id,turn:pos};selected=id;renderLab()}
function mountNetwork(){const net=VecaidNetwork.mount($('#network'),{voices,onSelect:choose});net.setMotion(flowOn);return net}
let network=mountNetwork();
function paintFlow(){const btn=$('#flow-toggle');btn.querySelector('span').textContent=flowOn?'Pause flow':'Resume flow';btn.querySelector('path').setAttribute('d',flowOn?'M5.3 3.5v9m5.4-9v9':'M4.5 2.8 12.2 8l-7.7 5.2Z');btn.title=flowOn?'Pause the swarm’s movement':'Resume the swarm’s movement'}
paintFlow();
reducedFlow.addEventListener('change',()=>{meterKey='';paintPlayback()});
$('#flow-toggle').onclick=()=>{flowOn=!flowOn;network.setMotion(flowOn);paintFlow()};
$('#flow-pulse').onclick=()=>{network.pulse(selected);$('#network-feedback').textContent='Pulse from '+byId[selected].name+'.'};
$('#flow-reset').onclick=()=>{network.resetLayout();$('#network-feedback').textContent='Starting formation restored.'};
$('#inspect-jump').onclick=e=>{e.preventDefault();if(!pin)choose(selected);const el=$('#voice-title');el.focus({preventScroll:true});el.scrollIntoView({block:'center',behavior:reducedFlow.matches?'instant':'smooth'})};
function followExchange(index){seek(index);network.pulse(events[index].voice);$('#network-feedback').textContent='Showing exchange '+(index+1)+': '+events[index].title+'.';$('#step').focus({preventScroll:true});$('#network').scrollIntoView({block:'center',behavior:reducedFlow.matches?'instant':'smooth'})}

function renderLab(){
 const e=events[pos],i=pin?.turn??pos,v=byId[selected];
 network.update({activeId:e.voice,peerId:e.peer||null,selectedId:selected,kind:e.kind,eventKey:e.id});
 controls();renderTrail();
 $('.inspection-state').hidden=!pin;
 if(pin)$('#inspect-state').textContent='Pinned · Event '+(i+1)+' / '+events.length;
 if(shown&&shown.data===D&&shown.voice===selected&&shown.turn===i&&shown.branch===branch)return;
 shown={data:D,voice:selected,turn:i,branch};
 const last=events.slice(0,i+1).filter(x=>x.voice===selected).at(-1),first=events.find(x=>x.voice===selected);
 const lens=branch?.positions.find(x=>x.id===v.id);
 $('#inspection').innerHTML='<div style="--voice:'+v.color+'"><div class="v-name"><i class="voice-dot"></i>'+esc(v.name)+'</div><p class="v-role">'+esc(v.role)+'</p><div class="divider"></div>'+
 (lens?'<div class="event-tag">Your what-if · local position</div><p class="v-body">'+esc(lens.text)+'</p><div class="divider"></div>':'')+
 (last?'<div class="event-tag">'+esc(last.basis)+'</div><h3 class="v-head">'+esc(last.title)+'</h3><p class="v-body">'+esc(last.detail)+'</p>'+last.sourceIds.map(id=>sourceLink(bySource[id])).join('<br>'):'<p class="v-body">This voice hasn’t spoken yet in the replay.</p><button class="text-button" data-jump="'+events.indexOf(first)+'">Jump to first contribution →</button>')+'</div>';
 $('#inspect-jump').textContent='Inspect '+(v.short||v.name)+' ↓';
 const related=events.map((turn,i)=>({turn,i})).filter(row=>row.i!==i&&row.turn.peer&&byId[row.turn.peer]&&(row.turn.voice===selected||row.turn.peer===selected));
 if(related.length){const {turn,i:target}=related.find(r=>r.i>i)||related[0],other=byId[turn.voice===selected?turn.peer:turn.voice];const trace=document.createElement('button');trace.type='button';trace.className='text-button vn-exchange';trace.textContent='Trace exchange with '+(other.short||other.name)+' →';trace.title='Jump to recorded event '+(target+1);trace.onclick=()=>followExchange(target);$('#inspection').append(trace);}
 const refreshInquiry=()=>window.VecaidInquiry.render($('#voice-inquiry'),{data:D,voice:v,position:i,branch,notes,onAsk:id=>{if(!pin)choose(id);network.pulse(id)}});refreshInquiry();
 const more=events.filter(x=>x.voice===selected&&x!==last);
 if(more.length){const box=document.createElement('details');box.className='history';box.innerHTML='<summary>Other contributions ('+more.length+')</summary>'+more.map(x=>'<button data-jump="'+events.indexOf(x)+'">'+esc(x.title)+' →</button>').join('');$('#inspection').append(box);}
 if(D.mode==='guided'){const box=document.createElement('label');box.className='voice-note';box.textContent='Your evidence or answer';const field=document.createElement('textarea');field.maxLength=1200;field.rows=2;field.placeholder='Note what you know, or what you need to check.';field.value=notes[selected]||'';field.onfocus=()=>{if(!pin)choose(v.id)};field.oninput=()=>{notes[selected]=field.value;refreshInquiry()};box.append(field);$('#inspection').append(box);}
}
$('#inspect-follow').onclick=()=>{pin=null;selected=events[pos].voice;renderLab();$('#voice-title').focus({preventScroll:true})};
$('#inspection').addEventListener('click',e=>{if(!pin&&e.target.closest('summary'))choose(selected)});
function renderTrail(){
 const subset=events.filter(e=>!filter||e.voice===filter),at=subset.indexOf(events[pos]),startAt=expanded?0:Math.max(0,Math.min(at-1,subset.length-3)), batch=expanded?subset:subset.slice(startAt,startAt+3);
 $('#trail').innerHTML=batch.map(e=>{const i=events.indexOf(e),v=byId[e.voice];return '<button class="trail-row '+(i===pos?'current':'')+'" data-jump="'+i+'" style="--voice:'+v.color+'" aria-label="Inspect event '+(i+1)+': '+esc(e.title)+'"><span class="idx">'+String(i+1).padStart(2,'0')+'</span><span class="trail-who"><i class="voice-dot"></i>'+esc(v.name)+'</span><span class="trail-title">'+esc(e.title)+'</span><span class="arrow">↗</span></button>'}).join('');
 $('#trail-count').textContent=subset.length+' events';$('#all-events').hidden=subset.length<=3;$('#all-events').textContent=expanded?'Show fewer':'Show all '+subset.length;
}
function showBranch(){
 const host=$('#branch-result');host.hidden=!branch;if(!branch)return;
 host.innerHTML='<span class="overline">Your what-if · local scenario</span><h3>'+esc(branch.label)+'</h3><p>'+esc(branch.summary)+'</p><button class="text-button" data-gobrief>See branch brief →</button><button class="text-button" data-reset>Return to recorded case</button>';
}
const card=(k,title,body,wide=false)=>'<article class="brief-card'+(wide?' wide':'')+'"><span class="overline">'+esc(k)+'</span><h3>'+esc(title)+'</h3>'+body+'</article>';
function makeBrief(){
 const items=branch?branch.cases.map(c=>({title:c.title,detail:c.text})):D.cases;
 let cards=items.map((c,i)=>card('Competing case 0'+(i+1),c.title,'<p>'+esc(c.detail)+'</p>')).join('');
 cards+=card('Experiment',branch?'Your next test':D.test.title,'<p>'+esc(branch?branch.experiment:D.test.detail)+'</p>'+(branch?'<h3>Pass condition</h3><p>'+esc(branch.criterion)+'</p>':''),true);
 cards+=card('Open questions','What still needs evidence','<ul>'+D.unknowns.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>');
 cards+=D.mode==='guided'?card('Your notes','Evidence by voice',Object.entries(notes).filter(([,n])=>n.trim()).map(([id,n])=>'<h3>'+esc(byId[id].name)+'</h3><p>'+esc(n)+'</p>').join('')||'<p>Select a voice in the lab to add evidence.</p>'):branch?card('Scenario inputs','What changed','<ul>'+branch.assumptions.map(a=>'<li>'+esc(a)+'</li>').join('')+'</ul>'):card('Recorded scenario','The assumption that changed the debate','<p>'+esc(D.assumption)+'</p>');
 if(D.mode!=='guided')cards+=card('From the recording','Predictions to check later','<details><summary>View '+D.predictions.length+' dated predictions</summary><ul>'+D.predictions.map(p=>'<li><b>'+esc(p.date)+'</b> · '+esc(p.text)+'</li>').join('')+'</ul></details>');
 if(D.mode!=='guided')cards+=card('Evidence','Sources cited in this replay','<details><summary>View '+D.sources.length+' recorded source links</summary>'+D.sources.map(sourceLink).join('')+'</details>');
 if(D.panel&&!branch){const rows=Object.keys(D.panel.before).map(k=>{const a=D.panel.before[k],b=D.panel.after[k];return '<tr><th>'+esc(k)+'</th><td>'+a.yes+' / '+a.maybe+' / '+a.no+'</td><td>'+b.yes+' / '+b.maybe+' / '+b.no+'</td></tr>'}).join('');cards+=card('Simulated buyers','Did peer exposure change the answer?','<details><summary>Compare responses before and after</summary><div class="table-wrap"><table><thead><tr><th>Segment</th><th>Before</th><th>After</th></tr></thead><tbody>'+rows+'</tbody></table></div><p>Counts: yes / maybe / no. '+esc(D.panel.note)+'</p></details>',true);}
 $('#brief').innerHTML='<div class="panel-head"><div><p class="overline">'+(D.mode==='guided'?'GUIDED EXERCISE · LOCAL ONLY':branch?'LOCAL SCENARIO · ILLUSTRATIVE RULES':'RECORDED EXAMPLE · 28 OCT 2026')+'</p><h2>Decision brief</h2></div><button class="secondary" id="export">Download brief ↓</button></div><div class="brief-grid">'+cards+'</div><p class="provenance">'+esc(D.provenance)+(branch?' Your what-if applies illustrative rules to the case.':'')+'</p>';
 $('#export').onclick=()=>{const rows=['VECAID / '+(D.mode==='guided'?'GUIDED EXERCISE':branch?'LOCAL WHAT-IF':'RECORDED EXAMPLE'),D.headline,D.context,branch?branch.label:D.assumption,...(branch?branch.assumptions:[]),...items.map(c=>c.title+'\n'+c.detail),'Unknowns\n'+D.unknowns.join('\n'),'Next experiment\n'+(branch?branch.experiment+'\nPass condition: '+branch.criterion:D.test.detail),...(D.mode==='guided'?['Your notes\n'+Object.entries(notes).filter(([,n])=>n.trim()).map(([id,n])=>byId[id].name+': '+n).join('\n')]:['Recorded predictions (not measured outcomes)\n'+D.predictions.map(p=>p.date+' — '+p.text).join('\n'),'Sources in original recording\n'+D.sources.map(s=>s.title+' — '+s.url).join('\n')]),D.provenance];const u=URL.createObjectURL(new Blob([rows.join('\n\n')],{type:'text/plain'}));const a=document.createElement('a');a.href=u;a.download='vecaid-'+(D.mode==='guided'?'decision':'frontdesk')+'-'+(branch?'what-if':'brief')+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)};
}
function route(){view=location.hash==='#brief'?'brief':'lab';$('#start').hidden=D.mode==='guided'||location.hash!=='#start';$('#lab').hidden=view!=='lab';$('#brief').hidden=view!=='brief';for(const k of ['lab','brief']){const a=$('#'+k+'-nav');if(k===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}reconcile();if(view==='brief')makeBrief();else renderLab()}
$('#voice-filter').innerHTML='<option value="">All voices</option>'+voices.map(v=>'<option value="'+v.id+'">'+esc(v.name)+'</option>').join('');
$('#voice-filter').onchange=e=>{filter=e.target.value;expanded=false;if(filter)choose(filter);else{pin=null;selected=events[pos].voice;renderLab()}renderTrail()};
$('#all-events').onclick=()=>{expanded=!expanded;renderTrail()};$('#play').onclick=()=>{if(clock.wantsPlay()){clock.setRunning(false);paintPlayback()}else requestPlay()};
$('#prev').onclick=()=>seek((pos+events.length-1)%events.length);$('#next').onclick=()=>seek((pos+1)%events.length);
const scrubber=$('#step');
scrubber.addEventListener('pointerdown',()=>{scrubbing=true;reconcile()});
function endScrub(){if(!scrubbing)return;scrubbing=false;reconcile()}
window.addEventListener('pointerup',endScrub,true);window.addEventListener('pointercancel',endScrub,true);window.addEventListener('blur',endScrub);
function scrub(e){const n=e.currentTarget.valueAsNumber-1;if(Number.isFinite(n)&&n!==pos)seek(n)}
scrubber.addEventListener('input',scrub);scrubber.addEventListener('change',scrub);
document.addEventListener('click',e=>{const j=e.target.closest('[data-jump]');if(j)seek(+j.dataset.jump);if(e.target.closest('[data-reset]')){branch=null;showBranch();route();$('#branch-open').focus()}if(e.target.closest('[data-gobrief]'))location.hash='brief'});
const dlg=$('#branch-dialog');let mounted=null;
let opener=null;
function loadCase(data){
 pin=null;shown=null;clock.reset();cycle++;if(D.mode==='guided')draft={data:D,notes:{...notes}};const keepNotes=data.mode==='guided'&&D.mode==='guided';D=data;notes=keepNotes?Object.fromEntries(Object.entries(notes).filter(([id])=>D.voices.some(v=>v.id===id))):(draft?.data===data?{...draft.notes}:{});
 voices=D.voices.map((v,i)=>({...v,color:colors[i]}));byId=Object.fromEntries(voices.map(v=>[v.id,v]));events=D.events;bySource=Object.fromEntries(D.sources.map(s=>[s.id,s]));pos=0;selected=events[0].voice;filter='';expanded=false;branch=null;showBranch();
 const own=D.mode==='guided';$('.case-title').textContent=own?D.headline:'Which customer first?';$('.lede').textContent=D.context;$('#case-mark').textContent=own?'YOUR DECISION':'FRONTDESK EXAMPLE';
 $('#action-label').textContent=own?'Edit decision':'Change an assumption';$('#action-note').textContent=own?'Private to this tab':'Local what-if';$('#demo-return').hidden=!own;$('#own-open').hidden=own;$('#own-open').textContent=draft?'Resume decision':'New decision';
 $('#mode-foot').textContent=own?'Guided exercise · Nothing saved to the server':'Recorded example · No live model calls';$('.mode').innerHTML='<i></i>'+(own?'Guided exercise':'Recorded replay');
 $('#voice-filter').innerHTML='<option value="">All voices</option>'+voices.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.name)+'</option>').join('');
 network.destroy();network=mountNetwork();location.hash='lab';route();window.scrollTo(0,0);
}
function intake(button,seed){opener=button;dlg.setAttribute('aria-label','Set up a decision');mounted=VecaidIntake.mount($('#branch-host'),{initial:D.mode==='guided'?D.form:seed,onClose:()=>dlg.close(),onCreate:data=>{dlg.close();loadCase(data);}});dlg.showModal();reconcile();dlg.querySelector('select,input')?.focus();}
$('#decision-prompt').onsubmit=e=>{e.preventDefault();const question=$('#founder-question').value.trim();if(draft&&!question){loadCase(draft.data);return;}intake($('#prompt-start'),{decision:question});};

$('#explore-example').onclick=()=>{pin=null;clock.setRunning(true);seek(0);location.hash='lab'};
$('#own-open').onclick=()=>draft?loadCase(draft.data):intake($('#own-open'));$('#demo-return').onclick=()=>loadCase(window.VecaidCase);
$('#branch-open').onclick=()=>{if(D.mode==='guided'){intake($('#branch-open'));return;}opener=$('#branch-open');dlg.setAttribute('aria-label','Change an assumption');mounted=VecaidBranch.mount($('#branch-host'),{initial:branch,onClose:()=>dlg.close(),onApply:r=>{branch=r;dlg.close();showBranch();route();$('#branch-result').scrollIntoView({block:'nearest'});}});dlg.showModal();reconcile();dlg.querySelector('select')?.focus()};
dlg.addEventListener('close',()=>{reconcile();mounted?.destroy?.();mounted=null;(opener&&!opener.hidden?opener:$('#branch-open')).focus({preventScroll:true})});
document.addEventListener('visibilitychange',reconcile);window.addEventListener('pageshow',reconcile);addEventListener('hashchange',()=>{route();window.scrollTo(0,0)});
route();
})();
