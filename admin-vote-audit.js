(function(root){
 'use strict';
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 // Keep the feature available for later; switch this flag to restore it.
 const ENABLED=false;
 const allowed=()=>ENABLED&&root.DB?.getCurrentUser()?.role==='admin'&&root.DB.getCurrentUser().status==='approved';
 function voter(profile,id){return profile?escape(profile.display_name||profile.username)+'<small>@'+escape(profile.username)+'</small>':'Неизвестный пользователь';}
 function status(profile){return profile?.role==='user'&&profile.status==='approved'?'<span class="audit-counted">Учитывается</span>':'<span class="audit-excluded">Не учитывается</span>';}
 function table(headers,rows){return '<div class="audit-scroll" tabindex="0"><table><thead><tr>'+headers.map(x=>'<th scope="col">'+escape(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';}
 function render(nomination,profiles,votes){
  if(!allowed())return '';
  const users=new Map(profiles.map(p=>[p.id,p])),groups=new Map();
  for(const vote of votes){if(vote.nomination_id!==nomination.id)continue;if(!groups.has(vote.user_id))groups.set(vote.user_id,[]);groups.get(vote.user_id).push(vote);}
  const multi=nomination.votingType==='multi-vote';
  const rows=[...groups].sort(([a],[b])=>(users.get(a)?.username||a).localeCompare(users.get(b)?.username||b,'ru')).map(([id,choices])=>{
   const profile=users.get(id);
   const choice=vote=>escape(vote.participant)+(root.SlaySelfVote?.blocked(nomination.id,vote.participant,profile?.nominee_name)?'<small class="audit-excluded">За себя — не учитывается</small>':'');
   const cells=multi?[choices.map(choice).join('<br>')]:[1,2,3].map(place=>choices.filter(v=>Number(v.place)===place).map(choice).join('<br>')||'—');
   return '<tr><th scope="row">'+voter(profile,id)+'</th>'+cells.map(value=>'<td>'+value+'</td>').join('')+'<td>'+status(profile)+'</td></tr>';
  });
  const content=rows.length?table(['Голосующий',...(multi?['Выбор']:['🥇 1 место · 6 баллов','🥈 2 место · 3 балла','🥉 3 место · 1 балл']),'Статус'],rows):'<p>Пока нет сохранённых голосов.</p>';
  return '<details class="admin-vote-audit" data-audit-nomination="'+escape(nomination.id)+'"><summary>Кто за кого голосовал'+(groups.size?' · '+groups.size:'')+'</summary>'+content+(nomination.id==='couple'&&root.SLAY_BACKEND?.provider==='supabase'?'<div data-couple-audit><p>Загружаем выбор по этапам…</p></div>':'')+'</details>';
 }
 function coupleRows(profiles,data){
  if(!allowed())return '';
  const users=new Map(profiles.map(p=>[p.id,p])),names=new Map((data.candidates||[]).map(c=>[c.id,c.name]));
  const stages=['1/8 финала','1/4 финала','Полуфинал','Финал'];
  const ballots=[...(data.qualification||[]).map(b=>({...b,stage:-1})),...(data.playoff||[]).map(b=>({...b,stage:b.round}))];
  ballots.sort((a,b)=>a.stage-b.stage||(users.get(a.user_id)?.username||a.user_id).localeCompare(users.get(b.user_id)?.username||b.user_id,'ru'));
  if(!ballots.length)return '<p>В отборе и плей-офф пока нет сохранённых бюллетеней.</p>';
  return '<h5>Отбор и плей-офф</h5>'+table(['Голосующий','Этап','Выбор','Статус'],ballots.map(b=>{
   const choices=b.stage===-1?(b.choices||[]).map(id=>escape(names.get(id)||id)).join('<br>'):Object.entries(b.choices||{}).sort(([a],[c])=>Number(a)-Number(c)).map(([slot,id])=>'Матч '+(Number(slot)+1)+' — '+escape(names.get(id)||id)).join('<br>');
   return '<tr><th scope="row">'+voter(users.get(b.user_id),b.user_id)+'</th><td>'+escape(b.stage===-1?'Отборочный этап':stages[b.stage]||'Этап')+'</td><td>'+choices+'</td><td>'+status(users.get(b.user_id))+'</td></tr>';
  }));
 }
 async function loadCouple(container,profiles,client){
  if(!container||!allowed())return;
  try{
   const result=await client.rpc('get_admin_vote_audit');
   if(result.error)throw result.error;
   if(container.isConnected&&allowed())container.innerHTML=coupleRows(profiles,result.data||{});
  }catch(error){if(container.isConnected&&allowed())container.textContent='Не удалось загрузить выбор по этапам. Обнови итоги.';}
 }
 function mount(container,html){
  const opened=new Set([...container.querySelectorAll('.admin-vote-audit[open]')].map(n=>n.dataset.auditNomination));
  container.innerHTML=html;
  container.querySelectorAll('.admin-vote-audit').forEach(n=>{n.open=opened.has(n.dataset.auditNomination);});
 }
 function clear(){root.document?.querySelectorAll('.admin-vote-audit').forEach(node=>node.remove());}
 root.SlayVoteAudit={render,loadCouple,coupleRows,clear,mount};
})(typeof window!=='undefined'?window:globalThis);

