'use strict';
const $=id=>document.getElementById(id), now=new Date().getFullYear();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors={ferrari:'#e8002d',red_bull:'#3671c6',mclaren:'#ff8000',mercedes:'#00a99a',aston_martin:'#229971',williams:'#4279bd',alpine:'#d66ca5',renault:'#d6b72b',racing_point:'#df80ab',force_india:'#ce78a6',sauber:'#78946b',rb:'#6692ff',alphatauri:'#637bab',toro_rosso:'#596ec0',haas:'#a6a8af',audi:'#b9b9bd',cadillac:'#858994',lotus_f1:'#b19a65'};
const color=id=>colors[id]||'#'+Array.from(String(id)).reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))|0,0).toString(16).replace('-','').padStart(6,'8').slice(-6);
const name=d=>d.givenName+' '+d.familyName;
const option=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>';
const years=Array.from({length:now-1949},(_,i)=>now-i);
for(const id of ['year','from','to']) $(id).innerHTML=years.map(y=>option(y,y)).join('');
$('year').value=localStorage.getItem('f1-year')||String(now);$('from').value='2020';$('to').value=String(now);
const memory=new Map();
async function pages(path,table,key,force=false){
 const [year,part,sub]=path.split('/');
 let data=memory.get(year);
 if(force||!data){
  try{
   const response=await fetch('./data/'+year+'.json',{cache:force?'reload':'default'});
   if(!response.ok)throw Error('HTTP '+response.status);
   data=await response.json();
   if(!data.standings||!data.results||!data.races)throw Error('Arquivo inválido');
   memory.set(year,data);
   try{localStorage.setItem('f1-static:'+year,JSON.stringify(data))}catch{}
  }catch(e){
   try{data=data||JSON.parse(localStorage.getItem('f1-static:'+year))}catch{}
   if(!data)throw Error('Temporada '+year+' ainda não sincronizada. Consulte GitHub Actions ou escolha outro ano.');
   memory.set(year,data);
  }
 }
 if(part==='results')return data.results;
 if(part==='races')return data.races;
 if(part==='driverstandings')return data.latest;
 if(sub==='driverstandings')return data.standings[part]||[];
 throw Error('Consulta desconhecida: '+path);
}
function mergeRounds(parts,key){const map=new Map();for(const p of parts){const old=map.get(p.round);if(old)old[key].push(...p[key]);else map.set(p.round,{...p,[key]:[...p[key]]})}return [...map.values()].sort((a,b)=>Number(a.round)-Number(b.round))}
let rounds=[],selected=new Set(),history=new Map(),generation=0;
const chart=window.echarts?.init($('chart')), sankey=window.echarts?.init($('sankey'));
window.addEventListener('resize',()=>{chart?.resize();sankey?.resize()});
async function load(force=false){const token=++generation,y=$('year').value;$('status').className='';$('status').textContent='Carregando classificações oficiais de '+y+'…';$('refresh').disabled=true;rounds=[];$('standings').innerHTML='';$('summary').innerHTML='';chart?.clear();$('round').innerHTML='';try{const raw=await pages(y+'/driverstandings','StandingsTable','StandingsLists',force); // season endpoint is final standings only; use round-specific endpoint collection below
const calendar=await pages(y+'/races','RaceTable','Races');
const results=await pages(y+'/results','RaceTable','Races');
const completed=mergeRounds(results,'Results');const latest=raw[0];const snapshots=[];
for(const race of completed){if(token!==generation)return;let list;if(latest&&String(latest.round)===String(race.round))list=latest;else list=(await pages(y+'/'+race.round+'/driverstandings','StandingsTable','StandingsLists'))[0];if(list?.DriverStandings?.length)snapshots.push({...race,standings:list.DriverStandings});$('status').textContent='Carregando '+snapshots.length+' / '+completed.length+' etapas…'}
if(token!==generation)return;rounds=snapshots;const final=rounds.at(-1)?.standings||[];selected=new Set(final.slice(0,5).map(d=>d.Driver.driverId));$('round').innerHTML=rounds.map(r=>option(r.round,r.round+' · '+r.raceName)).join('');if(rounds.length)$('round').value=rounds.at(-1).round;const teams=new Map();for(const r of rounds)for(const d of r.standings)for(const t of d.Constructors)teams.set(t.constructorId,t.name);$('team').innerHTML=option('','Todas')+[...teams].sort((a,b)=>a[1].localeCompare(b[1])).map(t=>option(...t)).join('');$('status').textContent=rounds.length?'Dados F1DB · '+rounds.length+' de '+calendar.length+' etapas.':'Nenhuma etapa com classificação disponível.';localStorage.setItem('f1-year',y);render()}catch(e){if(token===generation){$('status').className='error';$('status').textContent=e.message}}finally{if(token===generation)$('refresh').disabled=false}}
function visible(d){return (!$('team').value||d.Constructors.some(t=>t.constructorId===$('team').value))&&name(d.Driver).toLowerCase().includes($('search').value.toLowerCase())}
function render(){const r=rounds.find(r=>r.round===$('round').value);if(!r)return;const list=r.standings,leader=list[0];$('summary').innerHTML=[['Líder',name(leader.Driver)],['Pontos do líder',leader.points],['Etapa',r.round+' / '+rounds.length],['Pilotos classificados',list.length]].map(([l,v])=>'<div class="stat"><span>'+esc(l)+'</span><strong>'+esc(v)+'</strong></div>').join('');$('standings').innerHTML=list.filter(visible).map(d=>{const t=d.Constructors.at(-1);return '<tr><td><input type="checkbox" aria-label="Comparar '+esc(name(d.Driver))+'" data-driver="'+esc(d.Driver.driverId)+'" '+(selected.has(d.Driver.driverId)?'checked':'')+'></td><td>'+esc(d.position)+'</td><td><div class="driver" style="--team:'+color(t?.constructorId)+'">'+esc(name(d.Driver))+'<small>'+esc(d.Constructors.map(t=>t.name).join(' / '))+'</small></div></td><td><b>'+esc(d.points)+'</b></td><td>'+esc(Number(leader.points)-Number(d.points))+'</td><td>'+esc(d.wins)+'</td></tr>'}).join('');renderChart()}
function renderChart(){if(!chart)return;const upto=rounds.filter(r=>Number(r.round)<=Number($('round').value)),list=upto.at(-1)?.standings||[],metric=$('metric').value;const series=list.filter(d=>visible(d)&&selected.has(d.Driver.driverId)).map((d,i)=>{let prev=0;return {name:name(d.Driver),type:'line',connectNulls:false,showSymbol:false,lineStyle:{type:i%2?'dashed':'solid',width:2},itemStyle:{color:color(d.Constructors.at(-1)?.constructorId)},data:upto.map(r=>{const x=r.standings.find(s=>s.Driver.driverId===d.Driver.driverId);if(!x)return null;const pts=Number(x.points),delta=pts-prev;prev=pts;return metric==='rank'?Number(x.position):metric==='gap'?Number(r.standings[0].points)-pts:metric==='delta'?delta:pts})}});chart.setOption({backgroundColor:'transparent',textStyle:{color:'#b8c0cf'},tooltip:{trigger:'axis',confine:true},legend:{type:'scroll',bottom:0,textStyle:{color:'#b8c0cf'}},grid:{left:55,right:20,top:30,bottom:95},xAxis:{type:'category',data:upto.map(r=>r.raceName.replace(' Grand Prix','')),axisLabel:{rotate:35}},yAxis:{type:'value',inverse:metric==='rank',min:metric==='rank'?1:undefined,splitLine:{lineStyle:{color:'#292c36'}}},dataZoom:[{type:'inside'},{type:'slider',bottom:28,height:15}],series},true)}
$('standings').addEventListener('change',e=>{const id=e.target.dataset.driver;if(id){e.target.checked?selected.add(id):selected.delete(id);renderChart()}});for(const id of ['round','team','search','metric'])$(id).addEventListener(id==='search'?'input':'change',render);
$('year').onchange=()=>load();$('refresh').onclick=()=>load(true);for(const [id,n] of [['top5',5],['all',Infinity],['none',0]])$(id).onclick=()=>{selected=new Set((rounds.find(r=>r.round===$('round').value)?.standings||[]).filter(visible).slice(0,n).map(d=>d.Driver.driverId));render()};
let displayed=[2020,now], latestAvailable=now, selectedCareer=null;
const careerStats=new Map(), careerSegments=new Map();
async function loadHistory(){
 const from=Number($('from').value),to=Number($('to').value);
 if(from>to){$('historyStatus').textContent='Selecione um intervalo válido.';return}
 $('historyLoad').disabled=true;history=new Map();careerStats.clear();careerSegments.clear();
 $('historyTeam').innerHTML=option('','Todas');$('matrix').innerHTML='';
 try{
 for(let y=from;y<=to;y++){
  const results=mergeRounds(await pages(y+'/results','RaceTable','Races'),'Results');
  const calendar=await pages(y+'/races','RaceTable','Races');
  const final=(await pages(y+'/driverstandings','StandingsTable','StandingsLists'))[0]?.DriverStandings||[];
  const total=Math.max(1,...calendar.map(r=>Number(r.round)));
  const finished=y<now || (results.length>=calendar.length && calendar.length>0);
  for(const s of final)careerStats.set(s.Driver.driverId+'|'+y,{position:s.position,points:s.points,wins:s.wins,races:0,champion:finished&&Number(s.position)===1});
  for(const race of results){
   const seen=new Set();
   for(const r of race.Results){
    const id=r.Driver.driverId,key=id+'|'+y,team=r.Constructor;
    if(!history.has(id))history.set(id,{driver:r.Driver,years:new Map()});
    const years=history.get(id).years;
    if(!years.has(y))years.set(y,[]);
    const ts=years.get(y);
    if(ts.at(-1)?.constructorId!==team.constructorId)ts.push(team);
    if(!careerSegments.has(id))careerSegments.set(id,[]);
    const segments=careerSegments.get(id),a=y+(Number(race.round)-1)/total,b=y+Number(race.round)/total,last=segments.at(-1);
    if(last&&last.team.constructorId===team.constructorId&&Math.abs(last.end-a)<1e-7)last.end=b;
    else segments.push({start:a,end:b,team});
    const stat=careerStats.get(key)||{races:0};if(!seen.has(id)){stat.races++;seen.add(id)}careerStats.set(key,stat);
   }
  }
  $('historyStatus').textContent='Carregando histórico até '+y+'…';
 }
 const all=new Map();for(const d of history.values())for(const ts of d.years.values())for(const t of ts)all.set(t.constructorId,t.name);
 $('historyTeam').innerHTML=option('','Todas')+[...all].sort((a,b)=>a[1].localeCompare(b[1])).map(t=>option(...t)).join('');
 $('historyStatus').textContent=history.size+' pilotos · '+from+'–'+to;
 renderHistory(from,to);
 }catch(e){renderHistory(from,to);$('historyStatus').textContent='Histórico incompleto: '+e.message}
 finally{$('historyLoad').disabled=false}
}
const statsFor=(d,y)=>careerStats.get(d.driver.driverId+'|'+y)||{};
const titleCount=d=>[...d.years.keys()].filter(y=>statsFor(d,y).champion).length;
const changes=d=>{const all=[...d.years.values()].flat();return all.filter((t,i)=>i&&t.constructorId!==all[i-1].constructorId).length};
function renderHistory(from=displayed[0],to=displayed[1]){
 displayed=[from,to];
 const ys=Array.from({length:to-from+1},(_,i)=>from+i),filter=$('historyTeam').value,search=$('historySearch').value.toLowerCase(),mode=$('careerMode').value,metric=$('careerMetric').value,sort=$('careerSort').value,active=$('careerActive').value;
 const drivers=[...history.values()].filter(d=>name(d.driver).toLowerCase().includes(search)&&(!filter||[...d.years.values()].flat().some(t=>t.constructorId===filter))&&(active==='all'||(active==='active')===d.years.has(latestAvailable))&&(!$('careerChampions').checked||titleCount(d))&&(!$('careerTransfers').checked||changes(d))).sort((a,b)=>sort==='changes'?changes(b)-changes(a):sort==='titles'?titleCount(b)-titleCount(a):sort==='debut'?Math.min(...a.years.keys())-Math.min(...b.years.keys())||a.driver.familyName.localeCompare(b.driver.familyName):a.driver.familyName.localeCompare(b.driver.familyName));
 const width=Number($('careerZoom').value),col='--year-width:'+width+'px;--track-width:'+(ys.length*width)+'px',header='<thead><tr><th>'+(mode==='teams'?'Equipe':'Piloto')+'</th>'+ys.map(y=>'<th>'+y+'</th>').join('')+'</tr></thead>';
 const val=(d,y,t)=>metric==='team'?t.name:metric==='position'?(statsFor(d,y).position?'P'+statsFor(d,y).position:'—'):statsFor(d,y)[metric]??'—';
 const button=(d,y,t,label,extra='')=>'<button class="career-bar '+(filter&&filter!==t.constructorId?'dim':'')+'" style="--team:'+color(t.constructorId)+';'+extra+'" data-year="'+y+'" data-driver="'+esc(d.driver.driverId)+'" title="'+esc(name(d.driver)+' · '+y+' · '+t.name)+'">'+esc(label)+'</button>';
 const teamMap=new Map();for(const d of history.values())for(const ts of d.years.values())for(const t of ts)teamMap.set(t.constructorId,t);
 $('careerLegend').innerHTML=[...teamMap.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(t=>'<button data-team="'+esc(t.constructorId)+'" class="'+(filter===t.constructorId?'chosen':'')+'"><i style="background:'+color(t.constructorId)+'"></i>'+esc(t.name)+'</button>').join('');
 let body='';
 if(mode==='teams'){
  const teams=[...teamMap.values()].filter(t=>!filter||t.constructorId===filter).sort((a,b)=>a.name.localeCompare(b.name));
  body=teams.map(t=>'<tr><th scope="row">'+esc(t.name)+'</th>'+ys.map(y=>'<td><div class="team-stack">'+drivers.filter(d=>d.years.get(y)?.some(x=>x.constructorId===t.constructorId)).map(d=>button(d,y,t,d.driver.familyName)).join('')+'</div></td>').join('')+'</tr>').join('');
 }else if(mode==='timeline'&&metric==='team'){
  body=drivers.map(d=>'<tr><th scope="row">'+esc(name(d.driver))+'</th><td colspan="'+ys.length+'" class="timeline-cell"><div class="career-track" style="width:'+ys.length*width+'px">'+(careerSegments.get(d.driver.driverId)||[]).map(s=>{const a=Math.max(from,s.start),b=Math.min(to+1,s.end);if(b<=a)return '';return button(d,Math.floor(a),s.team,s.team.name,'left:'+((a-from)*width)+'px;width:'+Math.max(2,(b-a)*width-1)+'px;')}).join('')+ys.filter(y=>statsFor(d,y).champion).map(y=>'<span class="career-star" style="left:'+((y-from+.5)*width)+'px" title="Campeão '+y+'">★</span>').join('')+'</div></td></tr>').join('');
 }else{
  body=drivers.map(d=>'<tr><th scope="row">'+esc(name(d.driver))+'</th>'+ys.map(y=>{const ts=d.years.get(y);return '<td><div class="team-stack">'+(ts?ts.map(t=>button(d,y,t,val(d,y,t))).join(''):'')+(statsFor(d,y).champion?'<span class="matrix-star">★</span>':'')+'</div></td>'}).join('')+'</tr>').join('');
 }
 $('matrix').innerHTML='<table class="matrix career-table" style="'+col+'"><colgroup><col class="career-name-col">'+ys.map(()=>'<col class="career-year-col">').join('')+'</colgroup>'+header+'<tbody>'+body+'</tbody></table>';
 $('historyStatus').textContent=drivers.length+' de '+history.size+' pilotos · '+from+'–'+to;
}

$('matrix').onclick=e=>{const b=e.target.closest('[data-year]');if(!b)return;const track=b.closest('.career-track');const y=track&&e.detail>0?Math.max(displayed[0],Math.min(displayed[1],displayed[0]+Math.floor((e.clientX-track.getBoundingClientRect().left)/Number($('careerZoom').value)))):Number(b.dataset.year),d=history.get(b.dataset.driver);if(!d)return;selectedCareer=y;const s=statsFor(d,y);$('careerDetails').innerHTML='<h2>'+esc(name(d.driver))+' · '+y+'</h2><p>'+esc((d.years.get(y)||[]).map(t=>t.name).join(' / '))+'</p><p>'+(s.champion?'★ Campeão mundial':'')+'</p><dl class="career-detail-grid">'+[['Posição',s.position],['Pontos',s.points],['Vitórias',s.wins],['Corridas',s.races]].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(v??'—')+'</dd></div>').join('')+'</dl>';$('careerDialog').showModal()};
$('careerClose').onclick=()=>$('careerDialog').close();
$('careerOpenSeason').onclick=()=>{$('careerDialog').close();$('year').value=String(selectedCareer);load();$('champ').scrollIntoView({behavior:'smooth'})};
$('historyLoad').onclick=loadHistory;
for(const id of ['historySearch','historyTeam','careerMode','careerMetric','careerSort','careerActive','careerZoom','careerChampions','careerTransfers'])$(id).addEventListener(['historySearch','careerZoom'].includes(id)?'input':'change',()=>renderHistory());
$('careerLegend').onclick=e=>{const b=e.target.closest('[data-team]');if(b){$('historyTeam').value=$('historyTeam').value===b.dataset.team?'':b.dataset.team;renderHistory()}};
document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{if($('historyLoad').disabled)return;const n=Number(b.dataset.period),year=n<100?latestAvailable-n+1:n;const available=[...$('from').options].map(o=>Number(o.value));$('from').value=String(Math.min(...available.filter(y=>y>=year)));$('to').value=String(latestAvailable);loadHistory()});
$('historyTeam').innerHTML=option('','Todas');

let marketToken=0, marketEvents=[], marketRaces=[], marketTeams=new Map();
const marketLabels={transfer:'Transferência',entry:'Entrada / retorno',exit:'Ausência',temporary:'Participação temporária (inferida)',stay:'Permanência'};
function appearances(races){
 const map=new Map();
 for(const race of races)for(const r of race.Results){
  const id=r.Driver.driverId;
  if(!map.has(id))map.set(id,[]);
  map.get(id).push({driver:r.Driver,team:r.Constructor,round:Number(race.round),race:race.raceName,date:race.date});
 }
 return map;
}
function buildMarket(previous,current){
 const old=appearances(previous),cur=appearances(current),events=[];
 const add=(type,period,driver,from,to,at,detail='')=>events.push({type,period,driver,from,to,round:at?.round||0,race:at?.race||'',date:at?.date||'',detail});
 for(const [id,list] of cur){
  const first=list[0],lastOld=old.get(id)?.at(-1);
  if(!lastOld)add('entry',first.round===1?'between':'during',first.driver,null,first.team,first);
  else if(lastOld.team.constructorId!==first.team.constructorId)add('transfer',first.round===1?'between':'during',first.driver,lastOld.team,first.team,first);
  else add('stay','between',first.driver,lastOld.team,first.team,first);
  for(let i=1;i<list.length;i++){
   const p=list[i-1],n=list[i];
   if(p.team.constructorId!==n.team.constructorId)add('transfer','during',n.driver,p.team,n.team,n);
  }
  // A temporary appearance is inferred only if the team returns to its previous driver lineup.
  for(let i=0;i<list.length;i++){
   const x=list[i];
   if(list[i-1]?.round===x.round-1&&list[i-1]?.team.constructorId===x.team.constructorId)continue;
   let j=i;while(j+1<list.length&&list[j+1].round===list[j].round+1&&list[j+1].team.constructorId===x.team.constructorId)j++;
   if(list[j].round-x.round>2)continue;
   const roster=r=>new Set((current.find(z=>Number(z.round)===r)?.Results||[]).filter(z=>z.Constructor.constructorId===x.team.constructorId).map(z=>z.Driver.driverId));
   const before=roster(x.round-1),after=roster(list[j].round+1),during=roster(x.round);
   const restored=[...before].some(d=>d!==id&&!during.has(d)&&after.has(d));
   if(before.size&&after.size&&!before.has(id)&&!after.has(id)&&restored)add('temporary','during',x.driver,null,x.team,x,'Etapas '+x.round+'–'+list[j].round);
  }
 }
 for(const [id,list] of old)if(!cur.has(id)&&current.length){const p=list.at(-1);add('exit','between',p.driver,p.team,null,null,'Sem participação registrada na temporada selecionada');}
 return events.sort((a,b)=>(a.period==='between'?0:a.round)-(b.period==='between'?0:b.round)||name(a.driver).localeCompare(name(b.driver)));
}
async function loadMarket(){
 const token=++marketToken,year=Number($('marketYear').value);$('marketStatus').textContent='Carregando movimentações…';$('marketContent').innerHTML='';$('marketStats').innerHTML='';$('sankey').hidden=true;
 try{
 const current=mergeRounds(await pages(year+'/results','RaceTable','Races'),'Results');
 const previous=[...$('marketYear').options].some(o=>Number(o.value)===year-1)?mergeRounds(await pages((year-1)+'/results','RaceTable','Races'),'Results'):[];
 if(token!==marketToken)return;
 marketRaces=current;marketEvents=buildMarket(previous,current);marketTeams=new Map();
 for(const race of [...previous,...current])for(const r of race.Results)marketTeams.set(r.Constructor.constructorId,r.Constructor);
 const selected=$('marketTeam').value;$('marketTeam').innerHTML=option('','Todas')+[...marketTeams.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(t=>option(t.constructorId,t.name)).join('');
 if(marketTeams.has(selected))$('marketTeam').value=selected;
 renderMarket();
 }catch(e){if(token===marketToken)$('marketStatus').textContent=e.message}
}
const marketChip=t=>'<span class="market-chip" style="--team:'+ (t?color(t.constructorId):'#666b78')+'">'+esc(t?.name||'Sem participação')+'</span>';
function renderMarket(){
 const year=Number($('marketYear').value),period=$('marketPeriod').value,team=$('marketTeam').value,search=$('marketSearch').value.toLowerCase(),mode=$('marketMode').value;
 const types=new Set([...document.querySelectorAll('.market-types input:checked')].map(x=>x.value));
 const events=marketEvents.filter(e=>(period==='all'||e.period===period)&&types.has(e.type)&&(!team||e.from?.constructorId===team||e.to?.constructorId===team)&&name(e.driver).toLowerCase().includes(search));
 $('marketStatus').textContent=events.length+' movimentações selecionadas · '+year;
 $('marketStats').innerHTML=[['Transferências',events.filter(e=>e.type==='transfer').length],['Entradas / retornos',events.filter(e=>e.type==='entry').length],['Ausências',events.filter(e=>e.type==='exit').length],['Temporárias (inferidas)',events.filter(e=>e.type==='temporary').length]].map(([k,v])=>'<div class="stat"><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
 const card=e=>'<div class="market-event"><div class="market-person"><strong>'+esc(name(e.driver))+'</strong><small class="market-kind '+e.type+'">'+marketLabels[e.type]+'</small></div><div class="market-route">'+marketChip(e.from)+'<span class="market-arrow">→</span>'+marketChip(e.to)+'</div><div class="market-date">'+esc(e.period==='between'?(year-1)+' → '+year:'R'+e.round+' · '+e.race)+(e.detail?'<small>'+esc(e.detail)+'</small>':'')+'</div></div>';
 const groups=(key,label)=>{const m=new Map();for(const e of events){const k=key(e);if(!m.has(k))m.set(k,[]);m.get(k).push(e)}return [...m].map(([k,es])=>'<section class="market-group"><h3>'+esc(label(k,es))+'</h3>'+es.map(card).join('')+'</section>').join('')};
 $('sankey').hidden=mode!=='sankey';$('marketContent').innerHTML='';
 if(mode==='round'){
  const races=marketRaces,teams=[...marketTeams.values()].filter(t=>!team||t.constructorId===team);
  $('marketContent').innerHTML='<p class="muted">Participações por GP (filtros de tipo e momento não se aplicam a esta matriz).</p><div class="scroll market-round-scroll"><table class="market-round"><thead><tr><th>Equipe</th>'+races.map(r=>'<th title="'+esc(r.raceName)+'">R'+esc(r.round)+'</th>').join('')+'</tr></thead><tbody>'+teams.map(t=>'<tr><th>'+marketChip(t)+'</th>'+races.map(r=>'<td>'+r.Results.filter(x=>x.Constructor.constructorId===t.constructorId&&name(x.Driver).toLowerCase().includes(search)).map(x=>'<span class="market-roster" title="'+esc(name(x.Driver))+'">'+esc(x.Driver.familyName)+'</span>').join('')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }else if(mode==='sankey'){
  if(!sankey){$('marketContent').textContent='Gráfico indisponível.';return}
  const nodes=new Map(),links=new Map();
  for(const e of events){const source='Origem · '+(e.from?.name||'Sem participação'),target='Destino · '+(e.to?.name||'Sem participação');nodes.set(source,{name:source,itemStyle:{color:e.from?color(e.from.constructorId):'#666b78'}});nodes.set(target,{name:target,itemStyle:{color:e.to?color(e.to.constructorId):'#666b78'}});const key=source+'|'+target;if(!links.has(key))links.set(key,{source,target,value:0,drivers:[]});const l=links.get(key);l.value++;l.drivers.push(name(e.driver))}
  sankey.resize();sankey.setOption({tooltip:{trigger:'item',confine:true,formatter:p=>p.data.drivers?esc(p.data.source)+' → '+esc(p.data.target)+'<br>'+p.data.drivers.map(esc).join('<br>'):esc(p.name)},series:[{type:'sankey',left:155,right:155,top:20,bottom:20,data:[...nodes.values()],links:[...links.values()],label:{color:'#cbd2df',fontSize:10},levels:[{depth:0,label:{position:'left'}},{depth:1,label:{position:'right'}}],lineStyle:{color:'gradient',opacity:.5}}]},true);
 }else if(mode==='driver')$('marketContent').innerHTML=groups(e=>e.driver.driverId,(_,es)=>name(es[0].driver));
 else if(mode==='team'){
  $('marketContent').innerHTML=[...marketTeams.values()].filter(t=>!team||team===t.constructorId).map(t=>{const es=events.filter(e=>e.from?.constructorId===t.constructorId||e.to?.constructorId===t.constructorId);return es.length?'<section class="market-group"><h3>'+marketChip(t)+'</h3>'+es.map(card).join('')+'</section>':''}).join('');
 }else $('marketContent').innerHTML=groups(e=>e.period==='between'?'between':String(e.round),(k,es)=>k==='between'?'Entre temporadas · '+(year-1)+' → '+year:'Etapa '+k+' · '+es[0].race);
 if(!events.length&&mode!=='round')$('marketContent').innerHTML='<p class="market-empty">Nenhuma movimentação encontrada com estes filtros.</p>';
}
$('marketYear').onchange=loadMarket;
for(const id of ['marketPeriod','marketTeam','marketMode','marketSearch'])$(id).addEventListener(id==='marketSearch'?'input':'change',renderMarket);
document.querySelectorAll('.market-types input').forEach(el=>el.onchange=renderMarket);

async function init(){
 try{
  const response=await fetch('./data/index.json',{cache:'no-cache'});
  if(!response.ok)throw Error('Manifesto indisponível');
  const m=await response.json();
  if(!m.years?.length)throw Error('Sem temporadas');
  const available=m.years.map(String);latestAvailable=Number(available[0]);
  const preferred=$('year').value;
  for(const id of ['year','from','to'])$(id).innerHTML=available.map(y=>option(y,y)).join('');
  $('year').value=available.includes(preferred)?preferred:available[0];
  $('from').value=available.includes('2020')?'2020':(available.filter(y=>Number(y)>=2020).at(-1)||available.at(-1));
  $('to').value=available[0];
  $('marketYear').innerHTML=available.map(y=>option(y,y)).join('');
  $('marketYear').value=available[0];
  const footer=document.querySelector('footer');
  footer.append(document.createTextNode(' · Versão '+m.version+' · Atualização da fonte: '+new Date(m.updatedAt).toLocaleDateString('pt-BR')));
 }catch(e){$('historyStatus').textContent='Aguardando primeira sincronização da F1DB.';load();return}
 load();
 loadHistory();
 loadMarket();
}
init();
