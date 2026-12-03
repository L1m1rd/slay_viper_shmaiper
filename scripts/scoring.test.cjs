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


for(const adapter of ['supabase-app.js','firebase-app.js'])test(adapter+': equal points use gold, then silver; complete ties use alphabet',()=>{
 const row=(user_id,participant,place)=>({user_id,nomination_id:'cs2',participant,place});
 for(const [rows,winner] of [
  [[row('u1','Борис',1),row('u2','Антон',2),row('u3','Антон',2)],'Борис'],
  [[row('u1','Борис',2),row('u2','Антон',3),row('u3','Антон',3),row('u4','Антон',3)],'Борис'],
  [[row('u1','Борис',1),row('u2','Антон',1)],'Антон'],
  [[row('u1','Борис',1),row('u2','Антон',2),row('u3','Антон',2),row('u4','Антон',2)],'Антон']
 ]){
  const before=JSON.stringify(rows),results=tally(adapter,rows)('cs2');
  assert.equal(results[0].name,winner);
  const snapshot=presentation.snapshot({id:'cs2',title:'CS2',participants:['Антон','Борис']},results);
  assert.deepEqual(snapshot.ranked.map(p=>p.name),results.map(p=>p.name));
  assert.equal(JSON.stringify(rows),before);
 }
});
test('presentation compares medals lexicographically and marks only complete ties',()=>{
 const nomination={id:'cs2',title:'CS2',participants:['А','Я']};
 const scenarios=[
  [{name:'А',total:100,1:2,2:10,3:0},{name:'Я',total:100,1:3,2:0,3:0},'Я',false],
  [{name:'А',total:100,1:2,2:2,3:10},{name:'Я',total:100,1:2,2:3,3:0},'Я',false],
  [{name:'А',total:100,1:2,2:3,3:1},{name:'Я',total:100,1:2,2:3,3:2},'Я',false],
  [{name:'А',total:100,1:2,2:3,3:1},{name:'Я',total:100,1:2,2:3,3:1},'А',true],
  [{name:'А',total:101,1:0,2:0,3:0},{name:'Я',total:100,1:9,2:0,3:0},'А',false]
 ];
 for(const [a,b,winner,tied] of scenarios){
  const rows=[a,b],before=JSON.stringify(rows),snapshot=presentation.snapshot(nomination,rows);
  assert.equal(snapshot.ranked[0].name,winner);assert.equal(snapshot.hasTies,tied);assert.equal(JSON.stringify(rows),before);
 }
 const multi=presentation.snapshot({...nomination,votingType:'multi-vote'},scenarios[0].slice(0,2));
 assert.equal(multi.ranked[0].name,'А');assert.equal(multi.hasTies,true);
});
