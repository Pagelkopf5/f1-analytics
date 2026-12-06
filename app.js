'use strict';
const $=id=>document.getElementById(id), now=new Date().getFullYear();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors={ferrari:'#e8002d',red_bull:'#3671c6',mclaren:'#ff8000',mercedes:'#00a99a',aston_martin:'#229971',williams:'#4279bd',alpine:'#d66ca5',renault:'#d6b72b',racing_point:'#df80ab',force_india:'#ce78a6',sauber:'#78946b',rb:'#6692ff',alphatauri:'#637bab',toro_rosso:'#596ec0',haas:'#a6a8af',audi:'#b9b9bd',cadillac:'#858994',lotus_f1:'#b19a65'};
const color=id=>colors[id]||'#'+Array.from(String(id)).reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))|0,0).toString(16).replace('-','').padStart(6,'8').slice(-6);
const name=d=>d.givenName+' '+d.familyName;
const option=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>';
const years=Array.from({length:now-1949},(_,i)=>now-i);
for(const id of ['year','from','to']) $(id).innerHTML=years.map(y=>option(y,y)).join('');
$('year').value=localStorage.getItem('f1-year')||String(now);$('from').value='2010';$('to').value=String(now);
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
async function loadHistory(){let from=Number($('from').value),to=Number($('to').value);if(from>to||to-from>76){$('historyStatus').textContent='Selecione um intervalo válido de temporadas.';return} $('historyLoad').disabled=true;history=new Map();try{for(let y=from;y<=to;y++){const results=mergeRounds(await pages(y+'/results','RaceTable','Races'),'Results');for(const race of results)for(const r of race.Results){const id=r.Driver.driverId;if(!history.has(id))history.set(id,{driver:r.Driver,years:new Map()});const years=history.get(id).years;if(!years.has(y))years.set(y,[]);const ts=years.get(y);if(!ts.some(t=>t.constructorId===r.Constructor.constructorId))ts.push(r.Constructor);else if(ts.at(-1).constructorId!==r.Constructor.constructorId)ts.push(r.Constructor)}$('historyStatus').textContent='Histórico carregado até '+y;renderHistory(from,y)}const all=new Map();for(const d of history.values())for(const ts of d.years.values())for(const t of ts)all.set(t.constructorId,t.name);$('historyTeam').innerHTML=option('','Todas')+[...all].sort((a,b)=>a[1].localeCompare(b[1])).map(t=>option(...t)).join('');$('historyStatus').textContent=history.size+' pilotos · '+from+'–'+to;renderHistory(from,to)}catch(e){$('historyStatus').textContent='Histórico parcial: '+e.message}finally{$('historyLoad').disabled=false}}
let displayed=[2010,now];
function renderHistory(from=displayed[0],to=displayed[1]){displayed=[from,to];const ys=Array.from({length:to-from+1},(_,i)=>from+i),filter=$('historyTeam').value,search=$('historySearch').value.toLowerCase();const drivers=[...history.values()].filter(d=>name(d.driver).toLowerCase().includes(search)&&(!filter||[...d.years.values()].flat().some(t=>t.constructorId===filter))).sort((a,b)=>a.driver.familyName.localeCompare(b.driver.familyName));$('matrix').innerHTML='<table class="matrix"><thead><tr><th>Piloto</th>'+ys.map(y=>'<th>'+y+'</th>').join('')+'</tr></thead><tbody>'+drivers.map(d=>'<tr><td>'+esc(name(d.driver))+'</td>'+ys.map(y=>{const ts=d.years.get(y);return '<td>'+(ts?'<button class="cell" data-year="'+y+'">'+ts.map(t=>'<span class="tag" style="--team:'+color(t.constructorId)+'">'+esc(t.name)+'</span>').join('')+'</button>':'—')+'</td>'}).join('')+'</tr>').join('')+'</tbody></table>';if(!sankey)return;const nodes=new Map(),links=new Map();for(const d of drivers){const a=d.years.get(to-1)?.at(-1),b=d.years.get(to)?.at(-1);if(!a&&!b)continue;const source=(to-1)+' · '+(a?.name||'Fora da F1'),target=to+' · '+(b?.name||'Fora da F1');nodes.set(source,{name:source,itemStyle:{color:color(a?.constructorId)}});nodes.set(target,{name:target,itemStyle:{color:color(b?.constructorId)}});const key=source+'|'+target;if(!links.has(key))links.set(key,{source,target,value:0,drivers:[]});const l=links.get(key);l.value++;l.drivers.push(name(d.driver))}sankey.setOption({tooltip:{trigger:'item',confine:true,formatter:p=>p.data.drivers?esc(p.data.source)+' → '+esc(p.data.target)+'<br>'+p.data.drivers.map(esc).join('<br>'):esc(p.name)},series:[{type:'sankey',left:10,right:150,top:15,bottom:15,data:[...nodes.values()],links:[...links.values()],label:{color:'#cbd2df',fontSize:10},lineStyle:{color:'source',opacity:.45}}]},true)}
$('matrix').onclick=e=>{const b=e.target.closest('[data-year]');if(b){$('year').value=b.dataset.year;load();$('champ').scrollIntoView({behavior:'smooth'})}};$('historyLoad').onclick=loadHistory;$('historySearch').oninput=()=>renderHistory();$('historyTeam').onchange=()=>renderHistory();$('historyTeam').innerHTML=option('','Todas');$('historyStatus').textContent='Escolha o intervalo e carregue o histórico.';
async function init(){
 try{
  const response=await fetch('./data/index.json',{cache:'no-cache'});
  if(!response.ok)throw Error('Manifesto indisponível');
  const m=await response.json();
  if(!m.years?.length)throw Error('Sem temporadas');
  const available=m.years.map(String);
  const preferred=$('year').value;
  for(const id of ['year','from','to'])$(id).innerHTML=available.map(y=>option(y,y)).join('');
  $('year').value=available.includes(preferred)?preferred:available[0];
  $('from').value=available.includes('2010')?'2010':(available.filter(y=>Number(y)>=2010).at(-1)||available.at(-1));
  $('to').value=available[0];
  const footer=document.querySelector('footer');
  footer.append(document.createTextNode(' · Versão '+m.version+' · Atualização da fonte: '+new Date(m.updatedAt).toLocaleDateString('pt-BR')));
 }catch(e){$('historyStatus').textContent='Aguardando primeira sincronização da F1DB.';load();return}
 load();
 loadHistory();
}
init();
