/* Meridian 17.6.0 (170600) */
'use strict';
const byId=id=>document.getElementById(id);
const $$=selector=>Array.from(document.querySelectorAll(selector));
const tabs=$$('.tabs button'),scene=byId('scene'),large=byId('gallery');
let frame=0;
function selectScene(index){
  frame=(index+tabs.length)%tabs.length;
  tabs.forEach((v,i)=>v.setAttribute('aria-pressed',String(i===frame)));
  const item=tabs[frame];
  const title=item.dataset.caption;
  const src='img/'+item.dataset.image;
  for(const image of [scene,byId('big')]){image.src=src;image.alt=title;}
  byId('caption').textContent=title;
  byId('big-caption').textContent=title;
  byId('chapter').textContent=String(frame+1).padStart(2,'0')+' / '+String(tabs.length).padStart(2,'0');
}
tabs.forEach((button,index)=>button.addEventListener('click',()=>selectScene(index)));
byId('prev').addEventListener('click',()=>selectScene(frame-1));
byId('next').addEventListener('click',()=>selectScene(frame+1));
document.querySelector('.shot').addEventListener('click',()=>large.showModal());
byId('close').addEventListener('click',()=>large.close());
large.addEventListener('click',ev=>{if(ev.target===large)large.close()});
document.addEventListener('keydown',ev=>{
  if(!['ArrowLeft','ArrowRight'].includes(ev.key)||ev.altKey||ev.ctrlKey||ev.metaKey)return;
  if(!large.open&&!document.querySelector('.show').contains(ev.target))return;
  ev.preventDefault();
  selectScene(frame+(ev.key==='ArrowRight'?1:-1));
  if(!large.open&&tabs.includes(ev.target))tabs[frame].focus({preventScroll:true});
});
const prices=[35,60,90],taxes=[8,12,16];
const titles=['Южный оптовый двор','Луговой кооператив','Северный склад тары'];
const bundles=new Intl.PluralRules('ru');
const money=v=>'$ '+Math.floor(v).toLocaleString('ru-RU');
const enabled=id=>byId(id).checked;
const choices=$$('[data-index]');
let market=0;
function total(){
  const quote=Number(byId('price').value);
  const legal17 = byId('legal');
  legal17.disabled = !enabled('home');
  if (legal17.disabled) legal17.checked = false;
  const rate17 = legal17.checked ? 0 : prices[market];
  const extra = Math.floor(quote*rate17/100);
  const resident=enabled('home'),privilege=byId('privilege');
  privilege.disabled=!resident;
  if(!resident)privilege.checked=false;
  const local=resident?Math.floor(quote*(privilege.checked?25:20)/100):0;
  const addition=local+(enabled('port')?Math.floor(quote*15/100):0);
  const gross=quote+extra+addition;
  const fees=(enabled('ward')?Math.floor(gross/20):0)+(enabled('convoy')?Math.floor(gross*taxes[market]/100):0);
  const net=gross-fees;
  const stacks=net<=3000?1:Math.ceil(net/(net<=10000?2500:10000));
  const duration=((net<=3000?12:22)*stacks/30).toLocaleString('ru-RU',{maximumFractionDigits:2});
  byId('nominal').textContent=money(quote);
  byId('freight-pct').textContent='+'+rate17+'%';
  byId('rate').textContent='−'+taxes[market]+'%';
  byId('freight').textContent=money(extra);
  byId('perks').textContent=money(addition);
  byId('fees').textContent=(fees?'− ':'')+money(fees);
  byId('payout').textContent=money(net);
  const noun=({one:'пачка',few:'пачки',many:'пачек'})[bundles.select(stacks)];
  const priority17 = net <= 3000 ? 4 : 4 + 2 * Math.min(stacks,90);
  const target17 = legal17.checked ? 'После подбора деньги поступят на счёт.' : 'Заберите наличные, пока вы в маске.';
  byId('pickup').textContent=stacks+' '+noun+' · Удерживайте E около '+duration+' с. На подбор у вас '+priority17+' с приоритета. '+target17;
}
function selectMarket(index){
  market=index;
  choices.forEach(v=>v.setAttribute('aria-pressed',String(Number(v.dataset.index)===market)));
  $$('#paths path').forEach((v,i)=>v.classList.toggle('visible',i===market));
  byId('client').textContent=titles[index];
  byId('mileage').textContent=byId('market'+market).dataset.meters+' м';
  total();
}
for(const v of choices)v.addEventListener('click',()=>selectMarket(Number(v.dataset.index)));
for(const v of $$('.checkout input'))v.addEventListener('input',total);
selectMarket(0);
let pending=0;
function updateWorld(i){
  const state=byId('state'+i),detail=byId('info'+i);
  const addr='5.222.122.96:'+(23711+i);
  state.textContent='Проверяем';
  state.classList.remove('live');
  detail.textContent='Проверяем связь…';
  return new Promise(resolve=>{
    let ws,over=false;
    const finish=data=>{
      if(over)return;
      over=true;
      clearTimeout(timer);
      if(ws)ws.close();
      if(data){
        state.textContent='На связи';
        state.classList.add('live');
        detail.textContent='В мире '+data.players+' / '+data.capacity+'   ·   Патруль '+data.patrol+'   ·   Соло '+data.solo;
      }else{state.textContent='Ответа нет';detail.textContent='Проверьте соединение и повторите попытку.';}
      resolve();
    };
    const timer=setTimeout(()=>finish(null),6500);
    try{
      ws=new WebSocket('wss://'+addr+'/atrium');
      ws.onopen=()=>ws.send(JSON.stringify({protocol:3,pass:'',health:true}));
      ws.onerror=ws.onclose=()=>finish(null);
      ws.onmessage=e=>{
        let v;
        try{v=JSON.parse(e.data);}catch{finish(null);return;}
        const valid=v!==null&&v.mode==='public'&&v.protocol===3&&v.version===17&&v.hz===30&&v.seasonal===!!i&&v.capacity===100&&
          [v.players,v.patrol,v.solo].every(x=>Number.isInteger(x)&&x>=0&&x<=100);
        finish(valid?v:null);
      };
    }catch{finish(null);}
  });
}
async function refresh(){
  if(pending)return;
  pending=1;
  byId('refresh').disabled=true;
  await Promise.all([updateWorld(0),updateWorld(1)]);
  pending=0;
  byId('refresh').disabled=false;
}
byId('refresh').addEventListener('click',refresh);
if(location.protocol==='https:'&&location.hostname==='mrak0be5.github.io')refresh();
else for(const i of [0,1])byId('state'+i).textContent='Проверить связь';

const cinema=document.querySelector('#film video');
document.querySelector('.trailer-link').addEventListener('click',()=>{
  cinema.muted=true;
  const playback=cinema.play();
  if(playback)playback.catch(()=>{ /* The standard player controls remain available. */ });
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)cinema.pause()});

const bayPlaces=[
  [
    "velvet-175-bike",
    "velvet-176-bike",
    "Мотоцикл",
    "Бензобак получил округлый профиль и узкую золотую полосу. Взгляните на пружину амортизатора и задний диск."
  ],
  [
    "velvet-175-sleeve",
    "velvet-176-sleeve",
    "Куртка",
    "Крупный план из студии. На сгибе видно зерно кожи, на воротнике — отдельные зубцы молнии."
  ],
  [
    "velvet-175-bank",
    "velvet-176-bank",
    "Хранилище",
    "Вокруг штурвала появились кольца замка, по бокам двери — ячейки и латунные накладки."
  ],
  [
    "velvet-175-metro",
    "velvet-176-metro",
    "Метро",
    "Над входом появились часы. Под навесом видны маршрутные таблички, на камне — тонкие полосы латуни."
  ],
  [
    "velvet-175-quay",
    "velvet-176-quay",
    "Порт",
    "Сравните кромку борта, палубу и ограждение надстройки. На воде расходятся блики от солнца."
  ],
  [
    "velvet-175-passage",
    "velvet-176-passage",
    "Тоннель",
    "Первые секунды на Кольце. На месте обрыва дороги теперь видны арки тоннеля и берег залива. Время суток в двух прохождениях может отличаться."
  ],
  [
    "velvet-175-fire",
    "velvet-176-fire",
    "Вспышка",
    "Кадры проверки эффектов. Теперь сквозь вспышку видно искры и расходящееся по плитке кольцо пыли."
  ]
];
const placeControls=bayPlaces.map((_,i)=>byId('place'+i));
placeControls.forEach((b,i)=>b.addEventListener('click',()=>{
  const [before,after,place,caption]=bayPlaces[i];
  placeControls.forEach((c,j)=>c.setAttribute('aria-pressed',String(i===j)));
  for(const [key,file,version] of [['oldPlace',before,'17.5'],['newPlace',after,'17.6']]){
    const photo=byId(key);
    photo.src='img/'+file+'.webp';
    photo.alt=place+', версия '+version;
  }
  byId('bayCaption').textContent=place+'. '+caption;
}));
const bayReveal=byId('reveal');
function compareBay(){
  const v=Math.max(0,Math.min(100,Number(bayReveal.value)));
  byId('split').style.setProperty('--left',v+'%');
  bayReveal.setAttribute('aria-valuetext','17.5 — '+v+'%, 17.6 — '+(100-v)+'%');
}
bayReveal.addEventListener('input',compareBay);
compareBay();
