/* Roster IDs/order and decision types adapted from Vecaid's vecaid/decision_types.py.
   This is question facilitation, not a live swarm, sourced research or an outcome model. */
(()=>{
const types={
 segment:{name:'Which customer first',roles:['buyer_1','buyer_2','operator','competitor','expert','sceptic'],opt:['Customer group A','Customer group B'],examples:['Independent clinics','Multi-site groups'],test:'Run two matched customer conversations',how:'Ask three decision makers in each group about their last purchase. Offer the same scoped paid pilot and compare who will commit to a next step.',unknown:'Which group can the team actually reach, and who can authorize a paid pilot?',case:'What direct buying signal would make this customer group worth pursuing first?'},
 incumbent:{name:'A competitor moves in',roles:['incumbent','loyal_customer','switching_customer','operator','investor','sceptic'],opt:['Response A','Response B'],examples:['Focus on the specialist workflow','Partner with the platform'],test:'Test the switching decision',how:'Show a one-page description of each response to three affected buyers. Ask which workflow they would keep or switch and what proof would change their answer.',unknown:'Which customers still need something the competitor cannot provide?',case:'What would keep a buyer paying for this response once the competitor moves?'},
 pricing:{name:'What to charge',roles:['budget_holder','end_user','competitor','finance','pricing_strategist','sceptic'],opt:['Offer A','Offer B'],examples:['Per-seat plan','Usage-based plan'],test:'Compare two priced offers',how:'Show both offers to three qualified budget holders, alternating the order. Ask for a paid pilot or a dated purchasing step and log the reason for each choice.',unknown:'Who approves the spend, at what threshold, and what does one customer cost to serve?',case:'Which buyer would authorize this offer and at what cost to serve them?'},
 other:{name:'Another decision',roles:['customer','competitor','investor','operator','expert','sceptic'],opt:['Option A','Option B'],examples:['Run a concierge pilot','Build self-service onboarding'],test:'Run the smallest reversible trial',how:'Choose one buyer or partner for each option. Describe the smallest feasible trial, ask for a dated commitment and compare the effort needed to secure it.',unknown:'What is the first irreversible commitment each option requires?',case:'What must be true for this choice to work, and what would make it too costly to unwind?'}
};
const roles={
 buyer_1:['Buyer A','Explore the first customer group’s buying process.','What problem would make {a} commit to a paid pilot, and who can sign it?'],
 buyer_2:['Buyer B','Explore the second customer group’s buying process.','What do buyers in {b} already pay for, and how could you reach the person making that decision?'],
 customer:['Customer','Examine the purchase from the target customer’s perspective.','What would the buyer need to change in their daily routine for {a}, compared with {b}?'],
 incumbent:['Competitor team','Look at the competitor’s public commitments and dependencies.','What published evidence indicates whether the competitor could copy {a} or {b}?'],
 loyal_customer:['Retained buyer','Explore the costs and risks of switching.','What work would a current customer have to repeat to leave, and how do {a} and {b} change that cost?'],
 switching_customer:['Switching buyer','Test whether the bundled alternative could be sufficient.','What specific task would the bundle do well enough to make this buyer reject {a} or {b}?'],
 budget_holder:['Budget holder','Identify the owner of the purchase and the approval threshold.','Which budget pays for {a} and {b}, and at what price would either need extra approval?'],
 end_user:['End user','Explore which features the daily user actually needs.','What would daily users keep under {a}, and what would they miss under {b}?'],
 finance:['Finance lead','Compare cost to serve, margin, and payback.','What usage, service cost and acquisition cost would you need to compare {a} with {b}?'],
 pricing_strategist:['Pricing strategist','Test packaging against what the buyer values.','Which charging unit would make {a} or {b} easiest to explain without penalizing adoption?'],
 competitor:['Competitor','Examine substitutes and possible incumbent responses.','Which alternative already addresses the need behind {a} or {b}, and what source could verify it?'],
 operator:['Operator','Examine the effort, dependencies and sequence required to execute.','Given “{c}”, which prerequisite for {a} or {b} should the team verify first?'],
 investor:['Investor','Identify what evidence would make the decision easier to defend.','What measurable result would strengthen the investment case for {a} more than for {b}?'],
 expert:['Industry expert','Identify operating, regulatory, or procurement constraints.','Which platform term, procurement rule or industry norm needs verification before choosing {a} or {b}?'],
 sceptic:['Sceptic','Find what could falsify either case.','What evidence would make you abandon your preferred option, given “{c}”?']
};
const formFields=[['company','Company or project','Your project name',80],['decision','Decision to make','What choice are you facing?',180],['a','Option A','First option',75],['b','Option B','Second option',75],['constraint','Key constraint','e.g. Two founders, one integration, six months',180],['test','Your own test (optional)','Use the suggested test, or describe yours',250]];
function make(d){
 const k=types[d.type],tpl=s=>s.replace(/\{([abc])\}/g,(_,v)=>d[v==='c'?'constraint':v]);
 const voices=k.roles.map((id,i)=>({id,name:id==='buyer_1'?'Buyer A: '+d.a:id==='buyer_2'?'Buyer B: '+d.b:roles[id][0],short:roles[id][0],role:roles[id][1],stance:'Open question'}));
 const events=voices.map((v,i)=>({id:'G'+(i+1),voice:v.id,kind:'ask',title:({operator:'Check execution constraints',sceptic:'Try to disprove the case',expert:'Verify the industry assumption',competitor:'Compare the substitute'})[v.id]||v.short+' question',detail:tpl(roles[v.id][2]),sourceIds:[],seq:i+1,basis:'Guided question'}));
 const test={title:d.test?'Your proposed experiment':k.test,detail:d.test||k.how};events.push({id:'G7',voice:'sceptic',kind:'test',title:test.title,detail:test.detail,sourceIds:[],seq:7,basis:'Suggested next step'});
 return {mode:'guided',type:d.type,form:{...d},options:[d.a,d.b],constraint:d.constraint,company:d.company,headline:d.decision,context:d.company+' is comparing '+d.a+' and '+d.b+'. Constraint: '+d.constraint,provenance:'Local guided exercise. These are prompts for investigation, not statements from real buyers or model-generated findings. Your inputs stay in this tab unless you export them.',assumption:d.constraint,voices,events,sources:[],cases:[d.a,d.b].map(title=>({title,detail:k.case})),unknowns:[k.unknown,'Which option can be tested within this constraint: '+d.constraint+'?','What result would change the decision?'],test,predictions:[],panel:null};
}
function mount(host,{onClose,onCreate,initial}={}){
 const root=document.createElement('section');root.className='vx-bench';root.setAttribute('aria-label','New decision');host.replaceChildren(root);
 const add=(tag,parent,txt,cl)=>{const n=document.createElement(tag);if(txt!==null)n.textContent=txt;if(cl)n.className=cl;parent.append(n);return n;};
 const header=add('div',root,null,'vx-bhead'),bt=add('div',header,null);
 add('div',bt,'YOUR WORKSPACE / GUIDED EXERCISE','vx-btag');add('h2',bt,'Bring a decision.');const close=add('button',header,'×','vx-close');close.type='button';close.setAttribute('aria-label','Close new decision');close.onclick=()=>onClose?.();
 add('p',root,'Choose two options. Six perspectives will help you question them and design a test. This exercise runs in this tab without model calls.','vx-intro');
 const form=add('form',root,null),group=add('div',form,null,'vx-test'),l=add('label',group,'Decision type'),sel=add('select',l,null);for(const [key,t] of Object.entries(types)){const o=add('option',sel,t.name);o.value=key;}sel.name='type';sel.value=initial?.type||'segment';
 const fields={},labels={};for(const [key,caption,hint,max] of formFields){const label=add('label',group,null);labels[key]=add('span',label,caption);const inp=add('input',label,null);inp.name=key;inp.type='text';inp.required=key!=='test';inp.maxLength=max;inp.placeholder=hint;inp.autocomplete='off';inp.style.cssText='background:#121816;border:1px solid #49534e;border-radius:8px;color:inherit;font:400 14px/1.45 var(--vecaid-font);padding:8px 10px;width:100%;min-width:0';inp.value=initial?.[key]||'';fields[key]=inp;inp.oninput=()=>{inp.setCustomValidity('');fields.b?.setCustomValidity('')};}
 function setLabels(){const k=types[sel.value];['a','b'].forEach((key,i)=>{labels[key].textContent=k.opt[i];fields[key].placeholder=k.examples[i];});}sel.onchange=setLabels;setLabels();
 const actions=add('div',form,null,'vx-actions'),submit=add('button',actions,'Open guided lab →','vx-apply');submit.type='submit';add('small',actions,'Temporary · No signup data attached');
 form.onsubmit=e=>{e.preventDefault();const data={type:sel.value};for(const [key,n] of Object.entries(fields)){data[key]=n.value.trim();if(n.required&&!data[key]){n.setCustomValidity('Please enter a value.');n.reportValidity();return;}}
 if(data.a.toLowerCase()===data.b.toLowerCase()){fields.b.setCustomValidity('Choose a different second option.');fields.b.reportValidity();return;}onCreate?.(make(data));};
 return {destroy(){root.remove();}};
}
window.VecaidIntake={mount};
})();
