import {expect,test} from 'vitest'
import {start,beginWork,record,togglePause,remaining,finish,adjustRest,previous} from '../src/engine'
import {empty,type Step} from '../src/model'
const step:Step={slot:0,original:'pushup',exercise:'pushup',name:'Push Up',set:1,sets:2,target:8,type:'reps',weight:0,load:'bodyweight',unit:'lb',eachSide:false,pace:60,rest:30,work:60,reason:'Initial'}
const values={actual:7,weight:0,rir:null,pain:false,skipped:false}
test('pacing expiry waits, replay is idempotent, reload and pause preserve rest',()=>{
  let s=start('Home',[step,{...step,set:2}],240,60,null,null,0)
  beginWork(s,1000);s=JSON.parse(JSON.stringify(s))
  expect(remaining(s,62000)).toBe(0);expect(s.records).toHaveLength(0)
  record(s,0,values,63000);record(s,0,values,64000)
  s=JSON.parse(JSON.stringify(s));expect(remaining(s,73000)).toBe(20)
  togglePause(s,73000);expect(remaining(s,99000)).toBe(20)
  togglePause(s,100000);adjustRest(s,15,100000);expect(remaining(s,101000)).toBe(34)
  beginWork(s,101000);record(s,1,values,104000)
  expect(s.phase).toBe('cooldown');previous(s,105000);expect(s.records).toHaveLength(1)
  record(s,1,values,106000);const state=empty();state.active=s
  finish(state,'Done',110000);finish(state,'',111000)
  expect(state.history).toHaveLength(1);expect(state.history[0].records).toHaveLength(2)
})
