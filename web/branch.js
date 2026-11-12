// Local, explicit branching rules for the fictional Frontdesk segment decision.
// A recorded voice is never presented as having generated new evidence.
(()=>{
'use strict';
const controls=[
 {id:'route',label:'Dental integration',choices:[['unknown','Policy unverified'],['open','Written access'],['shut','Access denied']]},
 {id:'sponsor',label:'Vet group champion',choices:[['none','No sponsor'],['interested','Sponsor interested'],['paid','Paid pilot agreed']]},
 {id:'coverage',label:'Vet systems across sites',choices:[['unknown','Not checked'],['shared','One shared system'],['mixed','Different systems']]}
];
const experiments={
 access:{name:'Verify dental access',text:'Ask the vendor for its written terms, timing, and permitted booking operations before building.',criterion:'Written confirmation that a third party may create, change, and cancel bookings in the target system.'},
 dental:{name:'Ask for paid dental pilots',text:'Give independent practice owners the same offer and ask for a paid pilot before committing to the integration.',criterion:'Two owners agree in writing to a priced pilot and name the workflow they will test.'},
 sites:{name:'Map two vet sites',text:'Ask a vet group sponsor for a two-site systems walkthrough. Record vendors and confirm who can approve a trial.',criterion:'Two pilot sites share a system and the group identifies someone with authority to approve a paid trial.'},
 vet:{name:'Scope a vet pilot',text:'Get a two-site vet pilot scoped with operations and the medical lead, including booking permissions and emergency-call handoff.',criterion:'Two sites sign off on booking permissions, emergency handoff, a pilot price, and a named owner.'},
 sponsor:{name:'Find a vet sponsor',text:'Ask a group director to introduce a decision-maker and lead a short pilot scoping call.',criterion:'One named sponsor secures a meeting with the person who can approve a paid pilot.'}
};
const options=Object.fromEntries(controls.map(c=>[c.id,Object.fromEntries(c.choices)]));
function model(s){
 const dental=s.route==='open', blocked=s.route==='shut', sponsor=s.sponsor!=='none',paid=s.sponsor==='paid',shared=s.coverage==='shared',mixed=s.coverage==='mixed',vet=paid&&shared;
 const mode=dental&&vet?'compare':dental?'dental':vet?'vet':blocked&&sponsor&&!mixed?'vet-check':'verify';
 const headline={compare:'Compare two pilot-ready paths',dental:'Test independent dentists first',vet:'Test the vet group pilot first','vet-check':'Investigate the vet group first',verify:'Resolve a blocker before building'}[mode];
 const dentText=dental?'Written access clears the assumed booking barrier. A short owner-led sale is plausible; willingness to pay still needs a real test.':blocked?'The assumed denial rules out this route. Another authorized integration must fit the one-build limit.':'The scenario has no written confirmation of booking access. A single owner may approve faster, but approval does not unblock integration.';
 const vetText=(paid?'A paid pilot is assumed. ':sponsor?'A sponsor is interested, but has not committed to paying. ':'There is no group sponsor yet. ')+(shared?'The same system across sites makes a single build plausible.':mixed?'Different systems remove the expected multi-site rollout advantage.':'Cross-site system coverage is unknown; one integration may reach only one clinic.');
 const summary={compare:'Both routes clear the selected access gates. Compare scope, time to first booking, and the cost of serving each pilot before spending the single integration slot.',dental:'An authorized dental route fits the one-integration constraint. Test a paid practice pilot before assuming demand.',vet:'A paid vet pilot and a shared system clear this model’s two vet gates. Confirm safe booking and clinical handoff before building.','vet-check':'The dental route is closed under these inputs. Vet sponsorship earns a discovery call, not a build commitment.',verify:'Neither option clears the selected pilot gates. Use the cheapest check that would change the decision.'}[mode];
 const recommended=mode==='compare'||mode==='dental'?'dental':mode==='vet'?'vet':!blocked?'access':!sponsor?'sponsor':'sites';
 const positions=[
  {id:'buyer_1',text:dental?'Ready to test a paid dental pilot if the workflow saves chairside time.':blocked?'Needs a permitted alternative for real-time bookings.':'Would ask for proof that bookings can be made safely.'},
  {id:'buyer_2',text:paid&&shared?'A paid pilot can now be scoped across the two sites.':paid?'Funding is assumed; verify site coverage before rolling out.':sponsor?'A champion can convene the buying group; payment is unresolved.':'A group sale still needs an internal sponsor.'},
  {id:'operator',text:mode==='compare'?'Prefer a timed pilot comparison before consuming the one integration slot.':mode==='dental'?'Prioritize one authorized dental build after a paid commitment.':mode==='vet'?'Scope one shared vet integration and stage the rollout.':'Hold the build until an authorized route and realistic pilot are identified.'},
  {id:'competitor',text:dental?'Direct booking access alone does not differentiate Frontdesk from existing dental vendors.':blocked?'An incumbent with existing dental access becomes harder to displace.':'Which rivals can keep booking access remains a decisive question.'},
  {id:'expert',text:shared?'Shared software is helpful; site-level permissions and emergency escalation still require review.':mixed?'Mixed practice systems complicate deployment under a one-integration limit.':'Verify which systems the pilot clinics use before counting additional sites.'},
  {id:'sceptic',text:mode==='compare'?'A fair comparison needs the same time limit and a priced offer for each segment.':paid?'A paid trial can indicate interest. It cannot establish retention or broad demand.':'Obtain a real paid commitment before interpreting interest as demand.'}];
 return {headline,summary,cases:[{title:'Independent dental practices',text:dentText},{title:'Multi-location veterinary groups',text:vetText}],positions,recommended};
}
function mount(container,{onClose,onApply,initial}={}){
 const root=container,s={route:'unknown',sponsor:'none',coverage:'unknown'}; Object.assign(s,initial?.values||{}); let selection=initial?.experimentId||'',edited=new Map(),last='';if(selection)edited.set(selection,initial.criterion);
 const n=(q)=>root.querySelector(q), all=(q)=>[...root.querySelectorAll(q)];
 root.innerHTML='<section class="vx-bench" aria-label="What-if bench"><div class="vx-bhead"><div><div class="vx-btag">Frontdesk / local scenario</div><h2>Change the assumptions.</h2></div><button type="button" class="vx-close" aria-label="Close what-if bench">×</button></div><p class="vx-intro">Two founders. One integration. See what would make dental practices or vet groups worth testing first.</p><div class="vx-control-grid">'+controls.map(c=>'<label>'+c.label+'<select data-variable="'+c.id+'">'+c.choices.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></label>').join('')+'</div><div class="vx-result" aria-live="polite"><p class="vx-btag">Branch readout</p><h3 data-heading></h3><p data-summary></p></div><details class="vx-reasons"><summary>Compare both cases &amp; inspect the rule</summary><div data-cases></div><p class="vx-rule">Dental clears its access gate with written permission. Vet clears its pilot gates with both a paid pilot and a shared system. If both clear, compare pilots; if neither clears, investigate the blocker. These are illustrative rules, not measured odds.</p></details><div class="vx-test"><label>Next experiment<select data-test>'+Object.entries(experiments).map(([v,t])=>'<option value="'+v+'">'+t.name+'</option>').join('')+'</select></label><p data-test-desc></p><label>What would count as a pass?<textarea rows="2" maxlength="480" data-criterion></textarea></label></div><div class="vx-actions"><button type="button" class="vx-apply">Apply branch ↗</button><small>Runs in your browser. No live AI or new research.</small></div></section>';
 const main=n('.vx-bench');function paintTest(id){last=id;n('[data-test]').value=id;n('[data-test-desc]').textContent=experiments[id].text;n('[data-criterion]').value=edited.get(id)??experiments[id].criterion;}
 function refresh(){const m=model(s);n('[data-heading]').textContent=m.headline;n('[data-summary]').textContent=m.summary;
  const dest=n('[data-cases]');dest.replaceChildren();for(const c of m.cases){const d=document.createElement('div'),b=document.createElement('strong'),p=document.createElement('p');b.textContent=c.title;p.textContent=c.text;d.append(b,p);dest.append(d);}
  paintTest(selection||m.recommended);}
 all('[data-variable]').forEach(el=>{el.value=s[el.dataset.variable];el.addEventListener('change',()=>{s[el.dataset.variable]=el.value;selection='';refresh()})});
 n('[data-test]').addEventListener('change',e=>{selection=e.target.value;paintTest(selection)});
 n('[data-criterion]').addEventListener('input',e=>edited.set(last,e.target.value));
 n('.vx-close').addEventListener('click',()=>onClose?.());
 n('.vx-apply').addEventListener('click',()=>{const m=model(s),field=n('[data-criterion]'),criterion=field.value.trim();if(!criterion){field.setCustomValidity('Add a pass condition before applying.');field.reportValidity();field.setCustomValidity('');field.focus();return;}
  const values={...s},assumptions=controls.map(c=>c.label+': '+options[c.id][s[c.id]]);
  onApply?.({experimentId:last,label:m.headline,summary:m.summary,experiment:experiments[last].name+': '+experiments[last].text,criterion,positions:m.positions.map(p=>({...p})),assumptions,cases:m.cases.map(c=>({...c})),values});});
 refresh();
 return {destroy(){main.remove();}};
}
window.VecaidBranch={mount};
})();
