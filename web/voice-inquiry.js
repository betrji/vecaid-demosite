// Explore the current case record. Questions read local events, never call a model.
(() => {
  'use strict';
  const sessions = new WeakMap();
  let serial = 0;
  const prompts = [
    ['position', 'Position', 'Where does this voice stand?'],
    ['evidence', 'Evidence', 'What backs that up?'],
    ['test', 'Next test', 'What could change this view?']
  ];
  // Editorial prompts for the recorded Frontdesk case, not additional agent statements.
  const checks = {
    buyer_1: 'Ask a practice owner to sign a priced pilot, then get written booking permissions from the software vendor. Either check can fail even if the other passes.',
    buyer_2: 'Ask one group to commit to a paid single-clinic pilot with a decision date. Check which booking system each site uses before counting a second clinic.',
    operator: 'Get the vendor’s integration terms in writing. For dental, the case also calls for three signed pilot letters; an accessible API alone does not settle the build decision.',
    competitor: 'Compare what existing suppliers can book today with the workflow a clinic would pay Frontdesk to handle. A rival’s call analytics alone do not prove it can book appointments.',
    expert: 'Ask the vendor what a third party is allowed to book. Open-source architecture and actual permission to use an API answer different questions.',
    sceptic: 'Make the same priced offer to buyers in both groups and record who will sign. Compare those commitments alongside the vendors’ written terms.'
  };
  const recorded = {
    E4: 'Dental looks easier to integrate, but the buyer has a vendor comparison and no written permission yet.',
    E20: 'Missed calls make a pilot worth investigating. The buyer still has no price that a veterinary group has agreed to pay.',
    E42: 'An established supplier already serves part of this workflow. A future booking feature is a possibility, not a confirmed launch.',
    E62: 'Other providers advertise direct dental booking. That establishes a comparison point, not demand for Frontdesk.',
    E85: 'The operator leans dental if one platform is reachable and three practices agree to paid pilots. Neither condition has been met.',
    E88: 'Undecided. The sceptic wants buyer interviews and written access terms before backing a segment.',
    E92: 'Back to undecided. If the assumed API closure happens, the operator needs a different authorized route before choosing dental.',
    E95: 'The sceptic challenges the dental case: its six-month plan depends on an integration route the hypothetical closure would remove.',
    E96: 'The buyer questions the closure assumption. A vendor comparison is not an announcement or a signed change of terms.',
    E98: 'The operator wants to check software access and paid commitments in parallel before spending the integration slot.',
    E102: 'One group deal does not mean every clinic can use the same integration. The vet buyer wants the systems at each site checked.',
    E106: 'The dental case is still conditional. Verify policy directly; knowing how the software is built does not establish future access.'
  };
  const element = (tag, cls, value) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (value) el.textContent = value;
    return el;
  };
  function derive(key, c) {
    const {data:d,voice:v,position:p,branch:b,notes} = c;
    const guided = d.mode === 'guided', all = d.events || [];
    const slice = all.slice(0,p + 1), turns = slice.filter(e=>e.voice===v.id), last=turns.at(-1);
    const first=all.find(e=>e.voice===v.id), note=String(notes?.[v.id]||'').trim();
    const lens=b?.positions?.find(item=>item.id===v.id);
    let tag='', body='', sources=[];
    if (guided) {
      if (key==='position') {
        tag='Guided question';
        body=(last||first)?.detail || v.role;
      } else if (key==='evidence') {
        tag=note?'Your note · unverified':'Evidence to collect';
        body=note || ('No evidence has been added for this voice. Use its question to interview someone or check a source, then add what you find in the note above.');
      } else {
        tag=d.form?.test?'Your proposed experiment':'Suggested experiment';
        body=d.test?.detail || first?.detail || v.role;
      }
    } else if (key==='position') {
      if(lens) { tag='Your what-if · local rule'; body=lens.text; }
      else if(last) { tag='Recorded turn '+(all.indexOf(last)+1); body=recorded[last.id]||last.detail; }
      else { tag='No turn yet'; body=first ? v.name+' first contributes at turn '+(all.indexOf(first)+1)+'. Its role: '+v.role : v.role; }
    } else if (key==='evidence') {
      const ids=new Set(turns.flatMap(e=>e.sourceIds||[])), cited=(d.sources||[]).filter(s=>ids.has(s.id)&&/^https:\/\//i.test(s.url));
      tag=cited.length?'Sources cited through turn '+(p+1):'Evidence through turn '+(p+1);
      body=cited.length?('This voice has cited '+cited.length+' linked '+(cited.length===1?'source.':'sources.')):last?'This voice has made a contribution but has not cited a linked source by this turn.':'This voice has not spoken or cited evidence yet.';
      if (lens) body+=' Your what-if changes the assumptions; it adds no source.';
      sources=cited;
    } else {
      if(b?.criterion){tag='Your what-if · pass condition';body=b.criterion;}
      else {tag='Suggested check · case brief';body=(d.company==='Frontdesk'&&checks[v.id])||d.test?.detail||first?.detail||v.role;}
    }
    return {tag,body,sources};
  }
  function setup(host) {
    const root=element('section','voice-inquiry'), id='vi-answer-'+(++serial);
    const header=element('div','vi-header'), title=element('h3','vi-title'), byline=element('p','vi-byline');
    const row=element('div','vi-prompts'), answer=element('div','vi-answer'), tag=element('p','vi-origin'), heading=element('h4','vi-question'), body=element('p','vi-reply'), links=element('div','vi-links');
    title.id=id+'-title';root.setAttribute('aria-labelledby',title.id);
    row.setAttribute('role','group');row.setAttribute('aria-label','Ask a follow-up question');
    answer.hidden=true;answer.id=id;answer.setAttribute('aria-live','polite');answer.setAttribute('aria-atomic','true');
    header.append(title,byline);answer.append(tag,heading,body,links);root.append(header,row,answer);host.replaceChildren(root);
    const session={root,title,byline,answer,tag,heading,body,links,buttons:[],key:null,signature:null,context:null};
    for(const [key,label,question] of prompts) {
      const btn=element('button','vi-option',label);
      btn.type='button';btn.title=question;btn.setAttribute('aria-controls',id);btn.setAttribute('aria-expanded','false');
      btn.addEventListener('click',()=>{
        const was=session.key===key;
        session.key=was?null:key;
        // Pin this voice and turn so the answer stays put while the replay continues.
        if (!was) session.context.onAsk?.(session.context.voice.id,key);
        paint(session);
      });
      row.append(btn);session.buttons.push(btn);
    }
    sessions.set(host,session);
    return session;
  }
  function paint(s) {
    s.buttons.forEach((b,i)=>b.setAttribute('aria-expanded',String(s.key===prompts[i][0])));
    s.answer.hidden=!s.key;
    if(!s.key){s.signature=null;return;}
    const r=derive(s.key,s.context), signature=JSON.stringify([s.key,r]);
    if(signature===s.signature) return;
    s.signature=signature;
    s.tag.textContent=r.tag;s.heading.textContent=prompts.find(([k])=>k===s.key)[2];s.body.textContent=r.body;
    s.links.replaceChildren(...r.sources.map(source=>{
      const a=element('a','',source.title+' ↗');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';return a;
    }));
  }
  window.VecaidInquiry = {render(host,ctx) {
    if(!host || !ctx?.voice || !ctx.data) return;
    const s=sessions.get(host)||setup(host), prev=s.context, changed=prev?.data!==ctx.data || prev?.voice.id!==ctx.voice.id;
    if(changed){s.key=null;s.signature=null;}
    s.context=ctx;
    if(changed) {
      const name=String(ctx.voice.short||ctx.voice.name);
      s.title.textContent=/^Buyer [AB]$/.test(name)?'Ask '+name:'Ask the '+name.toLowerCase();
      s.byline.textContent=ctx.data.mode==='guided'?'Guided prompts for your decision':'Answers from the case record';
    }
    paint(s);
  }};
})();
