const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../playoff-model.js');
test('quarter-finals preserve neighboring round-of-16 winners and reject a different bracket',()=>{
 const pairs=Array.from({length:16},(_,i)=>({id:'p'+i}));
 const matches=M.initialMatches(pairs);
 const winners=matches.filter(m=>m.round===0).map(m=>{m.winner=m.entrants[0];return m.winner;});
 for(const m of matches.filter(m=>m.round===1))m.entrants=winners.slice(m.slot*2,m.slot*2+2);
 const before=JSON.stringify(matches);
 assert.equal(M.consistentBracket(matches),true);
 assert.equal(JSON.stringify(matches),before);
 const bad=structuredClone(matches);bad.find(m=>m.round===1).entrants.reverse();
 assert.equal(M.consistentBracket(bad),false);
 assert.equal(M.consistentBracket(matches.slice(1)),false);
});
test('official votes are accepted only in quarter-finals; other rounds stay closed',async()=>{
 let active=0;const calls=[];
 const window={SlayAdminTest:{enabled:()=>false},supabaseClient:{rpc:async(name,args)=>{calls.push({name,args});return {data:{state:{active_round:active}}};}}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/../playoff-store.js','utf8'),{window});
 for(const round of [0,2,3]){active=round;await window.PlayoffStore.load();assert.throws(()=>window.PlayoffStore.save({},4),/1\/4/);}
 active=1;await window.PlayoffStore.load();await window.PlayoffStore.save({0:'a',1:'b',2:'c',3:'d'},4);
 assert.equal(calls.filter(c=>c.name==='save_couple_playoff_ballot').length,1);
 assert.equal(calls.at(-1).args.expected_version,4);
});
