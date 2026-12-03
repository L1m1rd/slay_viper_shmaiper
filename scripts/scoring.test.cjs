const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const presentation=require('../presentation-model.js');
function tally(adapter,rows){
 const source=fs.readFileSync(__dirname+'/../'+adapter,'utf8');
 const start=source.indexOf('  function getNominationResults(nomId) {');
 const end=source.indexOf('  async function updateProfile()',start);
 assert.ok(start>=0&&end>start);
 const state={adminUsers:[...['u1','u2','u3','u4'].map(id=>({id,role:'user',status:'approved'})),{id:'admin',role:'admin',status:'approved'},{id:'pending',role:'user',status:'pending'}],adminVotes:rows};
 const ctx={state,window:{NOMINATIONS:[{id:'cs2',participants:['Антон','Борис']},{id:'couple',votingType:'multi-vote'}]}};
 vm.runInNewContext(source.slice(start,end)+'\nthis.calculate=getNominationResults;',ctx);
 return id=>JSON.parse(JSON.stringify(ctx.calculate(id)));
}
for(const adapter of ['supabase-app.js','firebase-app.js'])test(adapter+': 6/3/1, same ballots, same exclusions and couple votes',()=>{
 const rows=Object.freeze([
  {user_id:'u1',nomination_id:'cs2',participant:'Борис',place:1},
  {user_id:'u2',nomination_id:'cs2',participant:'Борис',place:3},
  {user_id:'u3',nomination_id:'cs2',participant:'Антон',place:2},
  {user_id:'u4',nomination_id:'cs2',participant:'Антон',place:2},
  {user_id:'admin',nomination_id:'cs2',participant:'Тест',place:1},
  {user_id:'pending',nomination_id:'cs2',participant:'Тест',place:1},
  {user_id:'u1',nomination_id:'couple',participant:'Пара',place:1},
  {user_id:'u2',nomination_id:'couple',participant:'Пара',place:1}
 ].map(Object.freeze));
 const before=JSON.stringify(rows),calculate=tally(adapter,rows),result=calculate('cs2');
 assert.deepEqual(result,[{name:'Борис',1:1,2:0,3:1,total:7},{name:'Антон',1:0,2:2,3:0,total:6}]);
 assert.deepEqual(calculate('couple'),[{name:'Пара',total:2,votes:2}]);
 for (const [index, points] of [[0,6],[2,3],[1,1]]) assert.equal(tally(adapter,[rows[index]])('cs2')[0].total,points);
 assert.equal(JSON.stringify(rows),before);
 const snapshot=presentation.snapshot({id:'cs2',title:'CS2',participants:['Антон','Борис']},result);
 assert.deepEqual(snapshot.podium.map(p=>({name:p.name,total:p.total,rank:p.rank})),[{name:'Борис',total:7,rank:1},{name:'Антон',total:6,rank:2}]);
});
test('both rendered labels show 6/3/1',()=>{
 const html=fs.readFileSync(__dirname+'/../index.html','utf8');
 assert.equal((html.match(/1 место · 6 баллов/g)||[]).length,2);
 assert.equal((html.match(/2 место · 3 балла/g)||[]).length,2);
 assert.equal((html.match(/3 место · 1 балл/g)||[]).length,2);
 assert.equal(html.includes('1 место · 3 балла'),false);
});

