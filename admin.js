const $=id=>document.getElementById(id),reasons={abuse:'욕설·괴롭힘',hate:'혐오 표현',sexual:'선정적인 표현',personal:'개인정보 노출',impersonation:'사칭',other:'기타 부적절한 이름'};
let auth,api,cursor=null,loading=false,statsRequest=0,authGeneration=0;
function status(v){$('status').textContent=v}
function el(tag,text){const e=document.createElement(tag);e.textContent=text;return e}
// Count Korean calendar days, regardless of the administrator's time zone.
function joinedLabel(joined,now=Date.now()){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(joined))return '확인 불가';
 const start=Date.parse(joined+'T00:00:00+09:00');
 if(!Number.isFinite(start)||start>now)return '확인 불가';
 const days=Math.floor((now-start)/86400000)+1;
 return joined+' · '+days.toLocaleString('ko-KR')+'일째';
}
let dateRequest=0;
let learningRequest=0;
function rateLabel(count,total){
 if(!total||count==null)return '—';
 return (count*100/total).toLocaleString('ko-KR',{maximumFractionDigits:1})+'%';
}
function rateCell(n,total,note){
 const td=document.createElement('td');
 if(!total||n==null){td.textContent=note||'—';return td}
 td.append(el('strong',rateLabel(n,total)),el('small',n+'명 / '+total+'명'));
 if(note)td.append(el('small',note));
 return td;
}
async function showLearning(){
 const request=++learningRequest,button=$('load-learning');
 button.disabled=true;$('learning-status').textContent='집계 중…';
 try{
  const {rows}=await api('safetyRankingStats',{showLearning:true});
  if(request!==learningRequest)return;
  $('learning-rows').replaceChildren(...rows.map(({day,visits,first,returned,age})=>{
   const tr=document.createElement('tr'),date=el('th',day);date.scope='row';
   tr.append(date);
   if(!visits){
    const empty=el('td','집계 전 또는 대상자 없음');empty.colSpan=3;tr.append(empty);
   }else{
    tr.append(el('td',visits+'명'),rateCell(first,visits,age===0?'집계 중':''),
     rateCell(returned,first,age===0?'내일부터 집계':!first?'대상자 없음':age===1?'집계 중':''));
   }
   return tr;
  }));
  $('learning-table').hidden=false;
  $('learning-status').textContent='오늘의 풀이와 어제 방문자의 재참여는 자정까지 집계됩니다.';
  button.textContent='참여율 새로고침';
 }catch(e){
  if(request!==learningRequest)return;
  if(String(e.code).includes('permission-denied'))return resetDates();
  $('learning-status').textContent='참여율을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.';
 }finally{if(request===learningRequest)button.disabled=false}
}
function resetDates(){
 learningRequest++;$('learning-rows').replaceChildren();$('learning-table').hidden=true;
 $('learning-status').textContent='';$('load-learning').onclick=null;
 $('load-learning').textContent='첫날·다음 날 참여율 보기';$('load-learning').disabled=false;
 dateRequest++;$('owner-ranking').hidden=true;$('date-rows').replaceChildren();$('date-period').textContent='';
 $('next-dates').hidden=true;$('next-dates').onclick=null;
}
async function showDates(weekly,cursor=null){
 const request=++dateRequest;
 $('date-rows').replaceChildren();$('next-dates').hidden=true;$('date-period').textContent='불러오는 중…';
 try{
  const page=await api('safetyRankingStats',{showDates:true,weekly,cursor});
  if(request!==dateRequest)return;
  $('date-period').textContent=(weekly?page.startDay+' ~ ':'')+page.day+(page.rows.length?'':' · 득점자 없음');
  $('date-rows').replaceChildren(...page.rows.map((row,i)=>{
   const tr=document.createElement('tr');
   const identity=el('td',''),country=row.countryLookupFailed?'국가 조회 실패':countryLabel(row.country);
   identity.className='scorer';
   identity.append(el('bdi',row.nickname),el('span',country));
   tr.append(el('td',page.offset+i+1),identity,el('td',row.points+'P'),el('td',joinedLabel(row.joined)));
   return tr;
  }));
  $('next-dates').hidden=!page.next;
  $('next-dates').onclick=()=>showDates(weekly,page.next);
 }catch(e){
  if(request!==dateRequest)return;
  if(String(e.code).includes('permission-denied'))return resetDates();
  $('date-period').textContent='가입일을 불러오지 못했습니다. 다시 시도해 주세요.';
 }
}
function clearStats(){
 resetDates();
 statsRequest++;$('statistics').hidden=true;$('registered-line').hidden=true;$('country-table').hidden=true;
 $('registered').textContent='';$('country-days').replaceChildren();$('stats-status').textContent='';
}
function countryLabel(code){
 if(!code)return '국가 미확인';
 try{return new Intl.DisplayNames(['ko'],{type:'region'}).of(code)||code}catch{return code}
}
async function loadStats(){
 resetDates();const request=++statsRequest;
 try{
  const {registered,days,canViewDates}=await api('safetyRankingStats',{});
  if(request!==statsRequest)return;
  if(canViewDates===true){
   $('owner-ranking').hidden=false;$('load-learning').onclick=showLearning;
   $('daily-dates').onclick=()=>showDates(false);$('weekly-dates').onclick=()=>showDates(true);
  }
  $('registered').textContent=registered.toLocaleString('ko-KR');
  const lines=days.map(day=>{
   const tr=document.createElement('tr'),date=el('th',day.tracked && (day.limit || 10) === 10 ? day.day+' (상위 10명 기준)' : day.day),countries=document.createElement('td');date.scope='row';
   if(!day.tracked)countries.textContent='미집계';
   else if(!day.countries.length)countries.textContent='득점자 없음';
   else countries.textContent=day.countries.map(item=>countryLabel(item.country)+' '+item.count+'명').join(' · ');
   tr.append(date,countries);return tr;
  });
  $('country-days').replaceChildren(...lines);$('stats-status').textContent='';
  $('statistics').hidden=false;$('registered-line').hidden=false;$('country-table').hidden=false;
 }catch(e){
  if(request!==statsRequest)return;
  clearStats();
  if(!String(e.code).includes('permission-denied')){
   $('statistics').hidden=false;$('stats-status').textContent='통계를 불러오지 못했습니다. 새로고침해 주세요.';
  }
 }
}
function reportTime(raw){
 const t=raw?Date.parse(raw):NaN;
 if(!Number.isFinite(t))return '확인 불가';
 return new Date(t+9*3600000).toISOString().slice(0,16).replace('T',' ')+' (한국 시간)';
}
function reportHeader(card,r,canViewReporter){
 const target=el('h2','');
 target.className='report-target';
 target.append(el('span','신고 대상'),el('bdi',r.nickname||'(삭제된 사용자)'));
 card.append(target);
 if(canViewReporter===true){
  const by=el('p','');by.className='report-by';
  const name=r.reporterLookupFailed?'조회 실패 · 새로고침해 주세요':r.reporterNickname||'확인 불가';
  by.append(el('span','신고자'),el('bdi',name));
  if(r.reporterNickname)by.append(el('small','현재 닉네임'));
  card.append(by);
 }
 const state={open:'미처리',dismissed:'문제없음',resolved:'조치 완료'}[r.status]||r.status;
 const info=el('div','');info.className='report-meta';
 info.append(el('p','신고 사유: '+(reasons[r.reason]||r.reason)),el('p','접수: '+reportTime(r.createdAt)),
  el('p','상태: '+state),el('p','신고 번호: '+r.id));
 card.append(info);
}
async function load(more=false){if(loading)return;const generation=authGeneration;loading=true;$('refresh').disabled=true;$('more').disabled=true;$('filter').disabled=true;try{
 const {reports,cursor:next,canViewReporter}=await api('safetyListReports',{cursor:more?cursor:null,filter:$('filter').value});if(generation!==authGeneration)return;if(!more)$('reports').replaceChildren();
 else if(canViewReporter!==true)for(const by of $('reports').querySelectorAll('.report-by'))by.remove();
 cursor=next;
 for(const r of reports){if($('filter').value==='open'?r.status!=='open':r.status==='open')continue;const card=el('article','');card.className='card';reportHeader(card,r,canViewReporter);
  const reason=document.createElement('select');reason.setAttribute('aria-label','사용자에게 안내할 사유');for(const [v,label] of Object.entries(reasons)){const o=el('option',label);o.value=v;reason.append(o)}reason.value=r.reason;card.append(reason);
  const controls=document.createElement('div');controls.className='actions';
  for(const [action,label] of [['dismiss','문제없음'],['rename','임시 이름으로 변경'],['lock','임시 이름 + 변경 제한'],['unlock','변경 제한 해제']]){
   if(r.status!=='open'&&(action!=='unlock'||r.action!=='lock'))continue;
   if(r.status==='open'&&action==='unlock')continue;
   const button=el('button',label);button.type='button';button.onclick=async()=>{if(!confirm(`신고 대상 “${r.nickname}”에 ‘${label}’ 조치를 적용할까요?`))return;const buttons=[...card.querySelectorAll('button')];buttons.forEach(x=>x.disabled=true);try{await api('safetyResolveReport',{reportId:r.id,action,reason:reason.value});status('처리했습니다.');await load(false)}catch(e){status('처리 실패: '+(e.message||e.code));buttons.forEach(x=>x.disabled=false)}};controls.append(button);
  }card.append(controls);$('reports').append(card);
 }$('more').hidden=!cursor;status(!reports.length?'표시할 신고가 없습니다.':typeof canViewReporter!=='boolean'
   ?'신고자 표시를 위해 서버의 safetyListReports 함수를 업데이트해 주세요.'
   :'신고를 확인하고 필요한 조치를 선택하세요.');
 }catch(e){if(generation!==authGeneration)return;
 if(!more||/permission-denied|unauthenticated/.test(String(e.code))){$('reports').replaceChildren();$('more').hidden=true;cursor=null}
 status(String(e.code).includes('permission-denied')?'관리자 권한이 없습니다. Firebase의 adminUsers 설정을 확인하세요.':'불러오지 못했습니다: '+(e.message||e.code))}finally{if(generation===authGeneration){loading=false;$('refresh').disabled=false;$('more').disabled=false;$('filter').disabled=false}}}
try{
 const [{app,functions},A,{httpsCallable}]=await Promise.all([import('./firebase-client.js'),import('https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/12.2.1/firebase-functions.js')]);
 auth=A.getAuth(app);await A.setPersistence(auth,A.browserSessionPersistence);api=async(name,data)=>(await httpsCallable(functions,name)(data)).data;
 $('login-button').disabled=false;$('reset').disabled=false;status('관리자 계정으로 로그인하세요.');
 $('login').onsubmit=async e=>{e.preventDefault();$('login-button').disabled=true;try{await A.signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);$('password').value=''}catch{status('로그인하지 못했습니다. 이메일과 비밀번호를 확인하세요.')}finally{$('login-button').disabled=false}};
 $('reset').onclick=async()=>{const email=$('email').value.trim();if(!email){status('이메일을 입력하세요.');return}try{await A.sendPasswordResetEmail(auth,email);status('등록된 계정이라면 비밀번호 재설정 안내를 받을 수 있습니다.')}catch{status('메일 요청을 처리하지 못했습니다.')}};
 $('activateStudy').onclick=async()=>{
  const start=$('studyStart').value;
  if(!start){status('적용할 날짜와 시간을 한국 시간으로 입력하세요.');return}
  if(!confirm(start+' (한국 시간)을 등록할까요? 이 기준 시각은 한 번 등록하면 고정됩니다.'))return;
  try{const result=await api('safetyActivateStudy14',{start:start+':00+09:00'});status('등록된 기준 시각 · '+new Date(result.start).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' (한국 시간)')}catch(e){status('기준 시각을 등록하지 못했습니다. '+e.message)}
 };
 $('logout').onclick=()=>A.signOut(auth);
 $('prepare').onclick=async()=>{if(!confirm('새 버전 배포 전 기존 닉네임을 예약합니다. 기존 이름이나 점수는 바꾸지 않습니다. 진행할까요?'))return;$('prepare').disabled=true;try{let cursor=null,count=0;do{const r=await api('safetyPrepareLegacyNicknames',{cursor});cursor=r.cursor;count+=r.reserved;status(`${count}개 닉네임 예약 중…`)}while(cursor);status(`완료: 기존 닉네임 ${count}개. 이제 새 앱 테스트를 진행하세요.`)}catch(e){status(`설정 중단: ${e.message}. 중복 이름을 확인한 뒤 다시 실행하세요.`)}finally{$('prepare').disabled=false}};
 A.onAuthStateChanged(auth,user=>{authGeneration++;loading=false;cursor=null;clearStats();$('login').hidden=!!user;$('toolbar').hidden=!user;$('reports').replaceChildren();$('more').hidden=true;if(user){void load();void loadStats()}else status('관리자 계정으로 로그인하세요.')});
 $('filter').onchange=()=>load();
 $('refresh').onclick=()=>{void load();void loadStats()};$('more').onclick=()=>load(true);
}catch{status('서버 연결을 준비하지 못했습니다. 설정과 네트워크를 확인하세요.')}
