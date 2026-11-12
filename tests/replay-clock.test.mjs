import assert from 'node:assert/strict';
import test from 'node:test';
import '../web/replay-clock.js';

function rig({count=12, afterAdvance}={}) {
  let now=0, next=0, pos=0;
  const jobs=new Map(), seen=[0], interval=100;
  const timers={
    setTimeout(cb,delay) {jobs.set(++next,{cb,at:now+delay});return next},
    clearTimeout(id) {jobs.delete(id)}
  };
  function advance(ms) {
    const target=now+ms;
    for (;;) {
      const entry=[...jobs].find(([,j])=>j.at<=target);
      if (!entry) break;
      const [id,{cb,at}]=entry;now=at;jobs.delete(id);cb();
    }
    now=target;
  }
  const clock=VecaidReplayClock.create({interval,getCount:()=>count,timers,onAdvance:()=>{
    pos=(pos+1)%count;seen.push(pos);afterAdvance?.(clock);
  }});
  return {clock,advance,jobs,seen,
    seek(n) {pos=n;clock.reset()},resize(n) {count=n;clock.reset()},
    // Deliver the pending callback late as a background browser might.
    deliverLate(ms) {now+=ms;const [id,j]=[...jobs][0];jobs.delete(id);j.cb()}
  };
}

test('autoplays 12 recorded turns in order twice and keeps one pending tick',()=>{
  const r=rig();
  assert.equal(r.clock.wantsPlay(),true);
  assert.equal(r.clock.isRunning(),true);
  for(let i=1;i<=24;i++){
    r.clock.setRunning(true);r.clock.setSuspended(false);
    assert.equal(r.jobs.size,1);
    r.advance(100);
    assert.equal(r.jobs.size,1);
  }
  assert.deepEqual(r.seen,Array.from({length:25},(_,i)=>i%12));
});
test('seeking while paused persists; resuming from final turn loops to the first',()=>{
  const r=rig();r.advance(230);r.clock.setRunning(false);r.seek(11);
  r.advance(1500);assert.deepEqual(r.seen,[0,1,2]);assert.equal(r.jobs.size,0);
  r.clock.setRunning(true);r.advance(99);assert.deepEqual(r.seen,[0,1,2]);
  r.advance(101);assert.deepEqual(r.seen,[0,1,2,0,1]);
});
test('suspension waits a new interval on return; a manual pause survives tab changes',()=>{
  const r=rig();r.advance(35);r.clock.setSuspended(true);
  assert.equal(r.clock.wantsPlay(),true);assert.equal(r.clock.isRunning(),false);
  r.advance(2000);r.clock.setSuspended(false);r.advance(99);assert.deepEqual(r.seen,[0]);
  r.advance(1);assert.deepEqual(r.seen,[0,1]);
  r.clock.setRunning(false);r.clock.setSuspended(true);r.clock.setSuspended(false);
  r.advance(300);assert.equal(r.clock.wantsPlay(),false);assert.deepEqual(r.seen,[0,1]);
});
test('late delivery advances once; resetting or pausing from a tick cannot start a second timer',()=>{
  const r=rig({afterAdvance:clock=>{clock.reset();clock.setRunning(true)}});
  r.deliverLate(5000);assert.deepEqual(r.seen,[0,1]);assert.equal(r.jobs.size,1);
  r.advance(100);assert.deepEqual(r.seen,[0,1,2]);assert.equal(r.jobs.size,1);
  const paused=rig({afterAdvance:c=>c.setRunning(false)});
  paused.advance(300);assert.deepEqual(paused.seen,[0,1]);assert.equal(paused.jobs.size,0);
});
test('one-turn cases and destroyed clocks stay inactive; case replacement re-evaluates count',()=>{
  const r=rig({count:1});assert.equal(r.jobs.size,0);
  r.resize(3);r.advance(200);assert.deepEqual(r.seen,[0,1,2]);
  r.clock.destroy();r.clock.setSuspended(false);r.clock.setRunning(true);r.clock.reset();
  assert.equal(r.clock.isRunning(),false);assert.equal(r.jobs.size,0);
});
