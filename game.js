'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const W = 240, H = 160, TILE = 8;
const SAVE_KEY = 'sunbyte-monster-trails-v4';
const C = {
  ink: '#172038', deep: '#243251', line: '#30486a', paper: '#fff4cf', white: '#fffbe8',
  sun: '#ffc447', orange: '#e8753d', red: '#cf3d4f', pink: '#f0908d',
  grass: '#5fb65b', grass2: '#399a59', darkGrass: '#277158', mint: '#9bda78',
  water: '#3d8ec9', water2: '#62b5d2', sand: '#dfc87d', dirt: '#b78955',
  stone: '#7a8292', stone2: '#a8a592', purple: '#7760a8', black: '#101522'
};

const species = {
  mossprig: { name:'MOSSPRIG', type:'LEAF', color:'#67ba57', accent:'#d8e55a', base:17, catch:0.52, moves:[['VINE TAP',5,0.9],['POLLEN POP',7,0.7]] },
  cindlet: { name:'CINDLET', type:'EMBER', color:'#e65d3f', accent:'#ffc24c', base:18, catch:0.48, moves:[['COAL BITE',6,0.85],['FLARE PIP',8,0.65]] },
  bubblit: { name:'BUBBLIT', type:'TIDE', color:'#4b9fd1', accent:'#a9e2e5', base:18, catch:0.48, moves:[['BUBBLE BOP',6,0.85],['RIPPLE RAM',8,0.65]] },
  voltwing: { name:'VOLTWING', type:'SPARK', color:'#f1bf3d', accent:'#fff08a', base:20, catch:0.38, moves:[['STATIC PECK',7,0.8],['FLASH DIVE',9,0.6]] },
  pebblit: { name:'PEBBLIT', type:'STONE', color:'#8a8290', accent:'#c7bca4', base:21, catch:0.46, moves:[['CHIP SHOT',6,0.9],['BOULDER BUMP',9,0.6]] },
  gloamoth: { name:'GLOAMOTH', type:'GLOOM', color:'#755d9e', accent:'#e48ab2', base:19, catch:0.40, moves:[['DUSK DUST',7,0.8],['MOON FLIT',9,0.6]] },
  thornox: { name:'THORNOX', type:'LEAF', color:'#338057', accent:'#e2724c', base:24, catch:0.28, moves:[['BRAMBLE',8,0.8],['ROOT RUSH',11,0.55]] },
  auracub: { name:'AURACUB', type:'SPARK', color:'#e89e3d', accent:'#fff6a5', base:26, catch:0.18, moves:[['SUN PAW',9,0.8],['AURORA ROAR',13,0.5]] }
};

const types = {
  LEAF:{ strong:'TIDE', weak:'EMBER', color:'#43a653' },
  EMBER:{ strong:'LEAF', weak:'TIDE', color:'#e55d3e' },
  TIDE:{ strong:'EMBER', weak:'LEAF', color:'#398fc6' },
  SPARK:{ strong:'TIDE', weak:'STONE', color:'#e3b632' },
  STONE:{ strong:'SPARK', weak:'LEAF', color:'#817d85' },
  GLOOM:{ strong:'SPARK', weak:'EMBER', color:'#745b9b' }
};

const MAP_W = 48, MAP_H = 38;
let map = [];
function buildMap(){
  map = Array.from({length:MAP_H},(_,y)=>Array.from({length:MAP_W},(_,x)=>{
    if(x===0||y===0||x===MAP_W-1||y===MAP_H-1) return 'tree';
    if(y<7 && x>33) return 'stone';
    if(y>26 && x<15) return 'water';
    return 'ground';
  }));
  // Paths and town square
  for(let y=20;y<37;y++) for(let x=18;x<31;x++) map[y][x]='town';
  for(let x=4;x<44;x++) { map[24][x]='path'; map[25][x]='path'; }
  for(let y=5;y<35;y++) { map[y][23]='path'; map[y][24]='path'; }
  // Grasslands
  for(let y=18;y<30;y++) for(let x=3;x<18;x++) if(map[y][x]==='ground' && (x+y)%3!==0) map[y][x]='grass';
  for(let y=8;y<20;y++) for(let x=26;x<44;x++) if(map[y][x]==='ground' && (x*2+y)%4!==0) map[y][x]='grass';
  // Forest borders
  for(let y=6;y<20;y++) for(let x=2;x<22;x++) if(y<9 || x<5 || (x+y)%9===0) map[y][x]='tree';
  // Lake
  for(let y=28;y<36;y++) for(let x=2;x<15;x++) {
    const dx=(x-8)/7,dy=(y-32)/4;
    if(dx*dx+dy*dy<1) map[y][x]='water';
  }
  // Shrine plateau and bridge gate
  for(let y=2;y<8;y++) for(let x=34;x<46;x++) map[y][x]='stone';
  for(let x=34;x<46;x++){ map[7][x]='cliff'; }
  map[7][39]='gate'; map[7][40]='gate';
  map[5][40]='shrine';
  // Houses
  stampHouse(20,28,'red'); stampHouse(26,28,'blue'); stampHouse(27,20,'green');
  // Signposts / healing spring
  map[26][22]='sign'; map[22][31]='sign'; map[31][24]='spring';
}
function stampHouse(x,y,kind){
  for(let j=0;j<4;j++) for(let i=0;i<5;i++) map[y+j][x+i] = j===3 ? 'wall' : `roof-${kind}`;
  map[y+3][x+2]='door';
}
buildMap();

const npcs = [
  {x:22,y:27,kind:'ranger',name:'RANGER MIRA', lines:[
    'Wildlings hide in\ntall grass. Weaken one,\nthen toss a SUN ORB!',
    'Log 3 different species\nand I can open the\nSunspire trail.'
  ]},
  {x:31,y:24,kind:'kid',name:'PIP',lines:['My PEBBLIT loves naps.\nType matchups matter:\nLEAF beats TIDE!']},
  {x:17,y:24,kind:'hiker',name:'HIKER SOL',lines:['The spring in town\nrestores your whole team.\nThat water really glows!']},
  {x:24,y:19,kind:'sage',name:'SAGE ORI',lines:['The SUNSPIRIT waits\nbeyond the northern gate.\nBuild a strong team.']}
];

function freshState(){
  return { screen:'title', x:24, y:33, dir:'up', step:0, frame:0, held:{}, party:[], seen:[], caught:[], orbs:8,
    coins:0, quest:'CHOOSE A PARTNER', gate:false, champion:false, muted:false, playTime:0 };
}
let game = freshState();
let menuIndex=0, starterIndex=0, message=null, battle=null, shake=0, flash=0, transition=0, moveCooldown=0,walkAnim=null,walkFoot=0,queuedDir=null,stepEffects=[];

function mon(id, level=3){
  const s=species[id], maxHp=s.base+level*3;
  return {id,level,xp:0,hp:maxHp,maxHp, nickname:s.name};
}

function save(){
  if(game.screen==='title') return;
  const data={...game,screen:'world',held:{}};
  localStorage.setItem(SAVE_KEY,JSON.stringify(data));
}
function load(){
  try {
    const raw=localStorage.getItem(SAVE_KEY);
    if(!raw) return false;
    game={...freshState(),...JSON.parse(raw),screen:'world',held:{}};
    return game.party.length>0;
  } catch { return false; }
}

// ---------- INPUT ----------
const keyMap={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyZ:'a',Enter:'a',Space:'a',KeyX:'b',Escape:'b',KeyM:'mute'};
addEventListener('keydown',e=>{
  const k=keyMap[e.code]; if(!k) return; e.preventDefault();
  if(!game.held[k]) press(k);
  game.held[k]=true;
});
addEventListener('keyup',e=>{ const k=keyMap[e.code]; if(k) game.held[k]=false; });
document.querySelectorAll('[data-key]').forEach(btn=>{
  const code=btn.dataset.key,k=keyMap[code];
  const down=e=>{e.preventDefault(); if(!game.held[k]) press(k);game.held[k]=true;};
  const up=e=>{e.preventDefault();game.held[k]=false;};
  btn.addEventListener('pointerdown',down); btn.addEventListener('pointerup',up); btn.addEventListener('pointercancel',up);
});
document.getElementById('reset-save').addEventListener('click',()=>{
  if(confirm('Erase your trail journal and restart?')){localStorage.removeItem(SAVE_KEY);location.reload();}
});

function press(k){
  if(k==='mute'){ game.muted=!game.muted; if(game.muted) stopMusic(); else if(game.screen==='battle') startBattleMusic(); else startMusic(); return; }
  initAudio();
  if(game.screen==='title'){
    if(k==='a'){ sfx('confirm'); if(load()){ message={speaker:'JOURNAL',text:'Adventure restored!',after:null}; startMusic(); }
      else game.screen='intro'; }
    return;
  }
  if(game.screen==='intro'){
    if(k==='left'||k==='up'){starterIndex=(starterIndex+2)%3;sfx('tick');}
    if(k==='right'||k==='down'){starterIndex=(starterIndex+1)%3;sfx('tick');}
    if(k==='a') chooseStarter(); return;
  }
  if(message){
    if(k==='a'||k==='b') advanceMessage(); return;
  }
  if(game.screen==='world'){
    if(['up','down','left','right'].includes(k)){ attemptMove(k); return; }
    if(walkAnim) return;
    if(k==='a') interact();
    if(k==='b') {game.screen='journal';menuIndex=0;sfx('open');}
    return;
  }
  if(game.screen==='journal'){
    if(k==='up'){menuIndex=(menuIndex+3)%4;sfx('tick');}
    if(k==='down'){menuIndex=(menuIndex+1)%4;sfx('tick');}
    if(k==='b'){game.screen='world';sfx('back');}
    if(k==='a') journalAction(); return;
  }
  if(game.screen==='battle') battleInput(k);
  if(game.screen==='victory' && k==='a'){game.screen='world';startMusic();}
}

function chooseStarter(){
  const starters=['mossprig','cindlet','bubblit']; const id=starters[starterIndex];
  game.party=[mon(id,5)];game.caught=[id];game.seen=[id];game.screen='world';
  game.quest='LOG 3 SPECIES'; sfx('capture'); startMusic(); save();
  showMessage('RANGER MIRA',`Great choice! ${species[id].name}\nlooks ready. Find tall\ngrass west of town!`);
}

function showMessage(speaker,text,after=null){ message={speaker,text,after}; sfx('open'); }
function advanceMessage(){ const after=message.after; message=null;sfx('confirm');if(after)after(); }

// ---------- WORLD ----------
function solid(x,y){
  if(x<0||y<0||x>=MAP_W||y>=MAP_H) return true;
  const t=map[y][x];
  if(['tree','water','wall','roof-red','roof-blue','roof-green','cliff','shrine'].includes(t)) return true;
  if(t==='gate'&&!game.gate) return true;
  return npcs.some(n=>n.x===x&&n.y===y);
}

function updateWorld(dt){
  moveCooldown=Math.max(0,moveCooldown-dt);updateWalkAnimation(dt);updateStepEffects(dt);
  if(message || transition>0 || walkAnim) return;
  let d=null;
  if(game.held.up)d='up'; else if(game.held.down)d='down'; else if(game.held.left)d='left'; else if(game.held.right)d='right';
  if(d && moveCooldown<=0){
    attemptMove(d);
  }
}

function attemptMove(d){
  if(message || transition>0)return;
  if(moveCooldown>0||walkAnim){queuedDir=d;game.dir=d;return;}
  game.dir=d; const dx=d==='left'?-1:d==='right'?1:0,dy=d==='up'?-1:d==='down'?1:0;
  if(!solid(game.x+dx,game.y+dy)){
    const fromX=game.x,fromY=game.y;game.x+=dx;game.y+=dy;game.step++;walkFoot^=1;
    walkAnim={fromX,fromY,toX:game.x,toY:game.y,progress:0,duration:.155,foot:walkFoot};sfx('step');
    stepEffects.push({x:fromX+.5,y:fromY+.78,life:1,grass:map[fromY][fromX]==='grass'});
  } else sfx('bump');
  moveCooldown=.155;
}

function updateWalkAnimation(dt){
  if(!walkAnim)return;
  walkAnim.progress=Math.min(1,walkAnim.progress+dt/walkAnim.duration);
  if(walkAnim.progress>=1){
    walkAnim=null;const queued=queuedDir;queuedDir=null;handleArrival();
    if(queued&&!message&&transition<=0&&game.screen==='world'){moveCooldown=0;attemptMove(queued);}
  }
}

function handleArrival(){
  const tile=map[game.y][game.x];
  if(tile==='grass' && game.step>4 && Math.random()<0.13){beginWildBattle();return;}
  if(tile==='spring'){healTeam();showMessage('SUNSPRING','Your whole team feels\nbright and rested!');return;}
  if(game.y===6&&game.x>=39&&game.x<=40&&!game.champion)beginBossBattle();
}

function visualPlayerPosition(){
  if(!walkAnim)return{x:game.x,y:game.y};
  const t=walkAnim.progress;
  return{x:walkAnim.fromX+(walkAnim.toX-walkAnim.fromX)*t,y:walkAnim.fromY+(walkAnim.toY-walkAnim.fromY)*t};
}

function currentWalkPhase(){
  if(!walkAnim)return 0;
  const frames=walkAnim.foot?[3,0,1,0]:[1,0,3,0];
  return frames[Math.min(3,Math.floor(walkAnim.progress*4))];
}

function updateStepEffects(dt){stepEffects.forEach(e=>e.life-=dt*3.8);stepEffects=stepEffects.filter(e=>e.life>0);}

function drawStepEffects(camPxX,camPxY){
  stepEffects.forEach(e=>{
    const x=Math.round(e.x*16-camPxX),y=Math.round(e.y*16-camPxY),spread=Math.floor((1-e.life)*4);
    const color=e.grass?`rgba(39,113,88,${e.life*.75})`:`rgba(255,244,207,${e.life*.6})`;
    px(x-2-spread,y,2,1,color);px(x+1+spread,y-1,2,1,color);if(e.life>.45)px(x,y-3-spread,1,2,color);
  });
}

function interact(){
  const d=game.dir,tx=game.x+(d==='left'?-1:d==='right'?1:0),ty=game.y+(d==='up'?-1:d==='down'?1:0);
  const npc=npcs.find(n=>n.x===tx&&n.y===ty);
  if(npc){
    if(npc.kind==='ranger' && game.caught.length>=3 && !game.gate){
      showMessage(npc.name,'Three species logged!\nTake this SUN CREST.\nThe north gate is open!',()=>{game.gate=true;game.quest='REACH SUNSPIRE';game.orbs+=4;sfx('level');save();});
    } else if(npc.kind==='ranger' && game.gate) showMessage(npc.name,'The Sunspire is north!\nTrain, heal, then face\nthe guardian.');
    else showMessage(npc.name,npc.lines[game.caught.length>1?1%npc.lines.length:0]);
    return;
  }
  const t=map[ty]?.[tx];
  if(t==='sign') showMessage('SIGN',tx<25?'BROOKHOLLOW\n← MEADOW   SUNSPIRE ↑':'EASTWIND THICKET\nRare wildlings ahead!');
  else if(t==='door') showMessage('LOCKED','Gone exploring! There is\na note and 2 SUN ORBS.',()=>{game.orbs+=2;map[ty][tx]='wall';save();});
  else if(t==='gate'&&!game.gate) showMessage('CREST GATE','A sun-shaped crest is\nmissing. Mira may know\nwhat belongs here.');
}

function healTeam(){game.party.forEach(m=>m.hp=m.maxHp);save();sfx('heal');}

function biomeEncounter(){
  if(game.y<18&&game.x>25) return pick([['voltwing',3],['gloamoth',4],['thornox',6]]);
  if(game.x<20&&game.y<20) return pick([['mossprig',3],['pebblit',3],['gloamoth',4]]);
  return pick([['bubblit',3],['mossprig',3],['cindlet',4],['pebblit',4]]);
}
function pick(a){return a[Math.floor(Math.random()*a.length)];}

function beginWildBattle(){
  const [id,bonus]=biomeEncounter(); const avg=Math.max(3,Math.round(game.party.reduce((a,m)=>a+m.level,0)/game.party.length));
  const wild=mon(id,Math.max(2,avg-2+Math.floor(Math.random()*3)+Math.floor(bonus/4)));
  battle={wild,active:0,menu:0,phase:'menu',text:`Wild ${species[id].name} appeared!`,enemy:true,boss:false,turn:0};
  if(!game.seen.includes(id)) game.seen.push(id);
  transition=1; stopMusic(); setTimeout(()=>{game.screen='battle';startBattleMusic();sfx('alert');},320);
}

function beginBossBattle(){
  const wild=mon('auracub',10);wild.maxHp+=16;wild.hp=wild.maxHp;
  battle={wild,active:0,menu:0,phase:'menu',text:'SUNSPIRIT AURACUB challenges you!',enemy:true,boss:true,turn:0};
  game.seen.includes('auracub')||game.seen.push('auracub');transition=1;stopMusic();
  setTimeout(()=>{game.screen='battle';startBattleMusic();sfx('alert');},320);
}

// ---------- BATTLE ----------
function activeMon(){return game.party[battle.active];}
function battleInput(k){
  if(battle.phase==='text'){if(k==='a'||k==='b') battleNext();return;}
  if(battle.phase==='menu'){
    if(k==='left'||k==='right'){battle.menu^=1;sfx('tick');}
    if(k==='up'||k==='down'){battle.menu^=2;sfx('tick');}
    if(k==='a') chooseBattleMenu();
    return;
  }
  if(battle.phase==='moves'){
    if(k==='up'||k==='down'){battle.menu^=1;sfx('tick');}
    if(k==='b'){battle.phase='menu';battle.menu=0;sfx('back');}
    if(k==='a') playerAttack(battle.menu); return;
  }
  if(battle.phase==='party'){
    if(k==='up'){battle.menu=(battle.menu+game.party.length-1)%game.party.length;sfx('tick');}
    if(k==='down'){battle.menu=(battle.menu+1)%game.party.length;sfx('tick');}
    if(k==='b'){battle.phase='menu';battle.menu=0;}
    if(k==='a'&&game.party[battle.menu].hp>0&&battle.menu!==battle.active){battle.active=battle.menu;setBattleText(`Go, ${activeMon().nickname}!`,'enemyTurn');}
  }
}

function chooseBattleMenu(){
  if(battle.menu===0){battle.phase='moves';battle.menu=0;sfx('confirm');}
  if(battle.menu===1) throwOrb();
  if(battle.menu===2){battle.phase='party';battle.menu=battle.active;sfx('open');}
  if(battle.menu===3){
    if(battle.boss){setBattleText('A guardian battle cannot be fled!','menu');return;}
    if(Math.random()<0.8){setBattleText('Got away safely!','flee');}else setBattleText('Could not escape!','enemyTurn');
  }
}

function playerAttack(index){
  const me=activeMon(),move=species[me.id].moves[index],enemy=battle.wild;
  let mult=1;const myType=species[me.id].type,enemyType=species[enemy.id].type;
  if(types[myType].strong===enemyType)mult=1.45;if(types[myType].weak===enemyType)mult=.7;
  const dmg=Math.max(2,Math.round((move[1]+me.level*1.25)*(0.82+Math.random()*.28)*mult));
  enemy.hp=Math.max(0,enemy.hp-dmg);shake=mult>1?8:4;flash=5;sfx(mult>1?'strong':'hit');
  let text=`${me.nickname} used ${move[0]}!`;
  if(mult>1) text+='\nIt is super effective!'; if(mult<1) text+='\nNot very effective.';
  setBattleText(text,enemy.hp<=0?'win':'enemyTurn');
}

function enemyAttack(){
  const enemy=battle.wild,me=activeMon(),move=pick(species[enemy.id].moves);
  let mult=1;const et=species[enemy.id].type,mt=species[me.id].type;
  if(types[et].strong===mt)mult=1.35;if(types[et].weak===mt)mult=.72;
  const dmg=Math.max(2,Math.round((move[1]+enemy.level)*(0.8+Math.random()*.25)*mult));
  me.hp=Math.max(0,me.hp-dmg);shake=5;flash=4;sfx('hurt');
  let text=`Enemy ${species[enemy.id].name}\nused ${move[0]}!`;
  setBattleText(text,me.hp<=0?'faint':'menu');
}

function throwOrb(){
  if(game.orbs<=0){setBattleText('No SUN ORBS left!','menu');return;}
  if(battle.boss){setBattleText('AURACUB refuses the orb!','enemyTurn');return;}
  game.orbs--;sfx('throw');
  const hpFactor=1-battle.wild.hp/battle.wild.maxHp;
  const chance=Math.min(.9,species[battle.wild.id].catch+hpFactor*.48-battle.wild.level*.012);
  if(Math.random()<chance){
    setBattleText(`Click! ${species[battle.wild.id].name}\njoined your trail!`,'capture');sfx('capture');
  } else setBattleText('The orb cracked open!','enemyTurn');
}

function setBattleText(text,next){battle.text=text;battle.phase='text';battle.next=next;}
function battleNext(){
  const next=battle.next;battle.next=null;
  if(next==='end'){endBattle();return;}
  if(next==='champion'){game.screen='victory';battle=null;stopMusic();sfx('level');return;}
  if(next==='menu'){battle.phase='menu';battle.menu=0;return;}
  if(next==='enemyTurn'){enemyAttack();return;}
  if(next==='win'){winBattle();return;}
  if(next==='faint'){
    const nextAlive=game.party.findIndex(m=>m.hp>0);
    if(nextAlive>=0){battle.active=nextAlive;setBattleText(`${activeMon().nickname}, keep going!`,'enemyTurn');}
    else loseBattle();
  }
  if(next==='flee'){endBattle();}
  if(next==='capture'){captureWild();}
}

function winBattle(){
  const me=activeMon(),gain=battle.wild.level*8;me.xp+=gain;game.coins+=battle.wild.level*3;
  let text=`Victory! ${me.nickname}\ngained ${gain} trail XP.`;
  const need=me.level*16;
  if(me.xp>=need){me.xp-=need;me.level++;const hpGain=3;me.maxHp+=hpGain;me.hp=Math.min(me.maxHp,me.hp+hpGain);text+=`\nReached level ${me.level}!`;sfx('level');}
  if(battle.boss){
    game.champion=true;game.quest='TRAIL COMPLETE';healTeam();save();
    battle.text='AURACUB accepts your courage!\nThe Sunspire shines again.';battle.phase='text';battle.next='champion';
  } else {battle.text=text;battle.phase='text';battle.next='end';}
}

function captureWild(){
  const m=battle.wild,id=m.id;
  if(!game.caught.includes(id)) game.caught.push(id);
  const added=game.party.length<6;
  if(added){m.hp=m.maxHp;game.party.push(m);}
  game.coins+=5;save();battle.phase='text';
  battle.text=added?`${species[id].name} was added\nto your team!`:'Team full — logged in journal.';
  battle.next='end';
}
function loseBattle(){healTeam();game.x=24;game.y=33;setBattleText('The Sunspring carried you\nback to Brookhollow.','end');}
function endBattle(){game.screen='world';battle=null;transition=1;startMusic();save();}

function journalAction(){
  if(menuIndex===0){game.screen='world';}
  if(menuIndex===1){showMessage('TRAIL LOG',`${game.caught.length}/8 SPECIES LOGGED\n${game.seen.length}/8 SPECIES SEEN`);game.screen='world';}
  if(menuIndex===2){showMessage('CURRENT QUEST',game.quest);game.screen='world';}
  if(menuIndex===3){save();showMessage('JOURNAL','Adventure saved!');game.screen='world';}
}

// ---------- DRAWING ----------
function px(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
const PIXEL_FONT = {
  'A':['01110','10001','10001','11111','10001','10001','10001'],
  'B':['11110','10001','10001','11110','10001','10001','11110'],
  'C':['01111','10000','10000','10000','10000','10000','01111'],
  'D':['11110','10001','10001','10001','10001','10001','11110'],
  'E':['11111','10000','10000','11110','10000','10000','11111'],
  'F':['11111','10000','10000','11110','10000','10000','10000'],
  'G':['01111','10000','10000','10111','10001','10001','01111'],
  'H':['10001','10001','10001','11111','10001','10001','10001'],
  'I':['11111','00100','00100','00100','00100','00100','11111'],
  'J':['00111','00010','00010','00010','10010','10010','01100'],
  'K':['10001','10010','10100','11000','10100','10010','10001'],
  'L':['10000','10000','10000','10000','10000','10000','11111'],
  'M':['10001','11011','10101','10101','10001','10001','10001'],
  'N':['10001','11001','10101','10011','10001','10001','10001'],
  'O':['01110','10001','10001','10001','10001','10001','01110'],
  'P':['11110','10001','10001','11110','10000','10000','10000'],
  'Q':['01110','10001','10001','10001','10101','10010','01101'],
  'R':['11110','10001','10001','11110','10100','10010','10001'],
  'S':['01111','10000','10000','01110','00001','00001','11110'],
  'T':['11111','00100','00100','00100','00100','00100','00100'],
  'U':['10001','10001','10001','10001','10001','10001','01110'],
  'V':['10001','10001','10001','10001','10001','01010','00100'],
  'W':['10001','10001','10001','10101','10101','10101','01010'],
  'X':['10001','10001','01010','00100','01010','10001','10001'],
  'Y':['10001','10001','01010','00100','00100','00100','00100'],
  'Z':['11111','00001','00010','00100','01000','10000','11111'],
  '0':['01110','10001','10011','10101','11001','10001','01110'],
  '1':['00100','01100','00100','00100','00100','00100','01110'],
  '2':['01110','10001','00001','00010','00100','01000','11111'],
  '3':['11110','00001','00001','01110','00001','00001','11110'],
  '4':['00010','00110','01010','10010','11111','00010','00010'],
  '5':['11111','10000','10000','11110','00001','00001','11110'],
  '6':['01110','10000','10000','11110','10001','10001','01110'],
  '7':['11111','00001','00010','00100','01000','01000','01000'],
  '8':['01110','10001','10001','01110','10001','10001','01110'],
  '9':['01110','10001','10001','01111','00001','00001','01110'],
  '!':['00100','00100','00100','00100','00100','00000','00100'],
  '?':['01110','10001','00001','00010','00100','00000','00100'],
  '.':['00000','00000','00000','00000','00000','00000','00100'],
  ',':['00000','00000','00000','00000','00000','00100','01000'],
  ':':['00000','00100','00100','00000','00100','00100','00000'],
  "'":['00100','00100','00000','00000','00000','00000','00000'],
  '-':['00000','00000','00000','11111','00000','00000','00000'],
  '/':['00001','00010','00010','00100','01000','01000','10000'],
  '(':['00010','00100','01000','01000','01000','00100','00010'],
  ')':['01000','00100','00010','00010','00010','00100','01000'],
  '•':['00000','00000','01110','01110','01110','00000','00000'],
  '▶':['10000','11000','11100','11110','11100','11000','10000'],
  '◀':['00001','00011','00111','01111','00111','00011','00001'],
  '▲':['00100','01110','11111','11111','11111','00000','00000'],
  '▼':['00000','00000','11111','11111','11111','01110','00100']
};
function text(str,x,y,color=C.ink,align='left',size=7){
  const scale=size>=16?3:size>=9?2:1;
  const step=6*scale,lineStep=9*scale;
  ctx.fillStyle=color;
  String(str).toUpperCase().split('\n').forEach((line,lineIndex)=>{
    const width=Math.max(0,line.length*step-scale);
    let startX=align==='center'?x-width/2:align==='right'?x-width:x;
    startX=Math.round(startX);
    for(let i=0;i<line.length;i++){
      const glyph=PIXEL_FONT[line[i]];
      if(!glyph) continue;
      for(let row=0;row<7;row++) for(let col=0;col<5;col++){
        if(glyph[row][col]==='1') ctx.fillRect(startX+i*step+col*scale,y+lineIndex*lineStep+row*scale,scale,scale);
      }
    }
  });
}
function panel(x,y,w,h,fill=C.paper){px(x,y,w,h,C.ink);px(x+2,y+2,w-4,h-4,C.white);px(x+3,y+3,w-6,h-6,fill);}

function drawTile8(t,sx,sy,wx,wy){
  const n=(wx*17+wy*31)%7,sway=(Math.floor(game.frame/20)+wx+wy)&1,wave=(Math.floor(game.frame/14)+n)%3;
  if(t==='ground'){px(sx,sy,8,8,C.mint);if(n<2){px(sx+n+2,sy+5,1,2,C.grass2);px(sx+n+3,sy+4,1,1,C.grass2);}}
  else if(t==='grass'){px(sx,sy,8,8,C.grass);px(sx+1+sway,sy+4,1,3,C.darkGrass);px(sx+3,sy+3+sway,1,4-sway,C.darkGrass);px(sx+6-sway,sy+4,1,3,C.darkGrass);px(sx+2+sway,sy+5,1,1,C.mint);px(sx+5-sway,sy+5,1,1,C.mint);}
  else if(t==='path'||t==='town'){px(sx,sy,8,8,t==='path'?C.sand:'#d9bd78');if(n<3)px(sx+n+1,sy+(n*2)%6+1,1,1,C.dirt);}
  else if(t==='water'){px(sx,sy,8,8,C.water);px(sx+wave,sy+2,4,1,C.water2);px(sx+4-wave,sy+6,3,1,C.water2);}
  else if(t==='tree'){px(sx,sy,8,8,C.darkGrass);px(sx+1,sy,6,5,C.grass2);px(sx+2,sy,4,2,C.grass);px(sx+3,sy+5,2,3,C.dirt);px(sx+1,sy+4,2,1,C.ink);}
  else if(t==='stone'){px(sx,sy,8,8,C.stone2);px(sx,sy+6,8,2,C.stone);if(n<3)px(sx+2,sy+2,3,1,C.paper);}
  else if(t==='cliff'){px(sx,sy,8,8,C.deep);px(sx,sy,8,2,C.stone2);px(sx+2,sy+3,2,3,C.line);px(sx+6,sy+2,1,5,C.line);}
  else if(t==='gate'){px(sx,sy,8,8,game.gate?C.stone2:C.deep);if(!game.gate){px(sx+2,sy,1,8,C.sun);px(sx+5,sy,1,8,C.sun);}else px(sx+3,sy,2,8,C.sand);}
  else if(t.startsWith('roof')){const col=t.includes('red')?C.red:t.includes('blue')?C.water:C.grass2;px(sx,sy,8,8,col);px(sx,sy+6,8,2,C.ink);px(sx+1,sy+1,6,1,C.paper);}
  else if(t==='wall'){px(sx,sy,8,8,C.paper);px(sx,sy,8,2,C.dirt);px(sx+1,sy+4,3,3,C.water2);px(sx+5,sy+4,2,4,C.dirt);}
  else if(t==='door'){px(sx,sy,8,8,C.paper);px(sx+2,sy,4,8,C.dirt);px(sx+3,sy+2,2,3,C.ink);px(sx+5,sy+5,1,1,C.sun);}
  else if(t==='sign'){px(sx,sy,8,8,C.mint);px(sx+1,sy+1,6,4,C.dirt);px(sx+2,sy+2,4,2,C.paper);px(sx+3,sy+5,2,3,C.dirt);}
  else if(t==='spring'){px(sx,sy,8,8,C.stone2);px(sx+1,sy+1,6,6,C.water2);px(sx+2+wave,sy+2,2,2,C.white);px(sx+2,sy+6,4,1,C.water);}
  else if(t==='shrine'){px(sx,sy,8,8,C.stone2);px(sx+1,sy+1,6,7,C.sun);px(sx+2,sy+2,4,5,C.orange);px(sx+3,sy+1,2,7,C.paper);}
}

function drawTile(t,sx,sy,wx,wy){
  ctx.save();ctx.translate(sx,sy);ctx.scale(2,2);drawTile8(t,0,0,wx,wy);ctx.restore();
  const n=(wx*17+wy*31)%7,sway=(Math.floor(game.frame/20)+wx+wy)&1,wave=(Math.floor(game.frame/14)+n)%3;
  // One-pixel accents sit above the doubled 8px base, matching a 16px GBA metatile.
  if(t==='ground'||t==='town'){
    px(sx+3+n,sy+3+(n%3)*4,1,2,t==='ground'?C.grass2:C.dirt);
    if(n===0)px(sx+12,sy+11,2,1,C.paper);
  } else if(t==='grass'){
    px(sx+2+sway,sy+5,1,4,C.mint);px(sx+9-sway,sy+3,1,5,C.darkGrass);px(sx+13,sy+7+sway,1,3-sway,C.mint);
  } else if(t==='path'){
    px(sx+3+n,sy+4,2,1,C.dirt);px(sx+11-(n%4),sy+12,1,1,C.paper);
  } else if(t==='water'){
    px(sx+2+wave,sy+5,6,1,C.paper);px(sx+8-wave,sy+13,5,1,C.water2);
  } else if(t==='tree'){
    px(sx+4,sy+3,2,2,C.mint);px(sx+11,sy+6,2,2,C.grass);if(n===0)px(sx+7,sy+8,2,2,C.red);
  } else if(t==='stone'||t==='cliff'){
    px(sx+3,sy+4,4,1,C.paper);px(sx+10,sy+9,1,4,C.deep);px(sx+11,sy+12,3,1,C.deep);
  } else if(t.startsWith('roof')){
    px(sx+3,sy+3,10,1,C.paper);px(sx+2,sy+11,12,1,C.deep);
  } else if(t==='wall'){
    px(sx+3,sy+5,5,1,C.dirt);px(sx+11,sy+8,2,5,C.water);
  }
}

function drawWorld(){
  const visual=visualPlayerPosition(),playerPxX=Math.round(visual.x*16),playerPxY=Math.round(visual.y*16);
  const camPxX=Math.max(0,Math.min(MAP_W*16-W,playerPxX-112));
  const camPxY=Math.max(0,Math.min(MAP_H*16-H,playerPxY-80));
  const tileX=Math.floor(camPxX/16),tileY=Math.floor(camPxY/16),offsetX=-(camPxX-tileX*16),offsetY=-(camPxY-tileY*16);
  for(let y=0;y<12;y++)for(let x=0;x<17;x++){
    const wx=tileX+x,wy=tileY+y;
    if(wx>=0&&wy>=0&&wx<MAP_W&&wy<MAP_H)drawTile(map[wy][wx],offsetX+x*16,offsetY+y*16,wx,wy);
  }
  drawStepEffects(camPxX,camPxY);
  const actors=npcs.map(n=>({screenX:n.x*16-camPxX,screenY:n.y*16-camPxY,sortY:n.y,kind:n.kind,dir:'down',phase:0}))
    .filter(a=>a.screenX>-24&&a.screenX<W+8&&a.screenY>-24&&a.screenY<H+24);
  actors.push({screenX:playerPxX-camPxX,screenY:playerPxY-camPxY,sortY:visual.y,kind:'hero',dir:game.dir,phase:currentWalkPhase()});
  actors.sort((a,b)=>a.sortY-b.sortY).forEach(a=>drawPerson(a.screenX,a.screenY,a.kind,a.dir,a.phase));
  // HUD plate
  px(4,4,92,14,'rgba(16,21,34,.82)');
  text(game.quest,9,8,C.white,'left',5);
  px(197,4,39,14,'rgba(16,21,34,.82)');drawOrb(203,8,4);text(String(game.orbs).padStart(2,'0'),214,8,C.white,'left',5);
  if(message) drawMessage();
  if(transition>0){px(0,0,W,H,`rgba(16,21,34,${Math.min(1,transition)})`);}
}

function drawPerson(x,y,kind,dir,phase=0){
  const palettes={
    hero:{hat:C.orange,hair:C.ink,skin:'#f2bd78',coat:C.orange,shirt:C.paper,accent:C.red,legs:C.deep},
    ranger:{hat:C.grass2,hair:C.ink,skin:'#dba66f',coat:C.grass2,shirt:C.sun,accent:C.mint,legs:C.deep},
    kid:{hat:C.water,hair:C.deep,skin:'#f0bd86',coat:C.water,shirt:C.paper,accent:C.red,legs:C.deep},
    hiker:{hat:C.dirt,hair:C.ink,skin:'#c98e5d',coat:C.dirt,shirt:C.sun,accent:C.orange,legs:C.deep},
    sage:{hat:C.purple,hair:C.paper,skin:'#dca67b',coat:C.purple,shirt:C.paper,accent:C.sun,legs:C.deep}
  };
  const p=palettes[kind]||palettes.hero,stepL=phase===1?-1:phase===3?1:0,stepR=-stepL,bob=phase? -1:0;
  const blink=phase===0&&game.frame%180>174;
  x=Math.round(x);y=Math.round(y);
  px(x+2,y+13,12,3,'rgba(16,21,34,.28)');px(x+4,y+12,8,2,'rgba(16,21,34,.16)');
  ctx.save();ctx.translate(x,y-16+bob);
  if(dir==='left'){ctx.translate(16,0);ctx.scale(-1,1);}
  if(dir==='left'||dir==='right'){
    // Side pose: peaked cap, profile, backpack, and opposed arm/leg swing.
    px(3,2,10,2,C.ink);px(2,4,13,4,C.ink);px(3,3,10,4,p.hat);px(12,6,4,2,C.ink);px(12,6,3,1,p.hat);
    px(3,8,11,7,C.ink);px(4,8,9,6,p.skin);px(4,8,3,6,p.hair);px(11,10,2,2,blink?C.ink:C.white);px(12,10,1,2,C.ink);px(13,13,2,1,p.skin);
    px(2,15,11,10,C.ink);px(3,15,9,9,p.coat);px(4,16,3,6,p.accent);px(8,16,3,7,p.shirt);
    px(11,16+stepL,4,8,C.ink);px(11,17+stepL,3,6,p.coat);px(0,17-stepL,4,7,C.ink);px(1,18-stepL,3,5,p.coat);
    px(3+stepL,23+stepL,5,8,C.ink);px(4+stepL,24+stepL,4,6,p.legs);px(8+stepR,23+stepR,5,8,C.ink);px(8+stepR,24+stepR,4,6,p.legs);
    px(2+stepL,29+stepL,7,3,C.ink);px(8+stepR,29+stepR,6,3,C.ink);
  } else if(dir==='up'){
    // Back pose: hair under cap, jacket seams, small trail pack, animated limbs.
    px(3,2,10,2,C.ink);px(1,4,14,4,C.ink);px(2,3,12,4,p.hat);px(3,7,10,8,C.ink);px(4,8,8,6,p.hair);px(3,12,2,3,p.skin);px(11,12,2,3,p.skin);
    px(2,15,12,10,C.ink);px(3,15,10,9,p.coat);px(5,16,6,7,p.accent);px(6,17,4,4,p.hair);px(7,22,2,2,p.shirt);
    px(0,16+stepR,4,8,C.ink);px(1,17+stepR,3,6,p.coat);px(12,16+stepL,4,8,C.ink);px(12,17+stepL,3,6,p.coat);
    px(3,23+stepL,5,8,C.ink);px(4,24+stepL,3,6,p.legs);px(8,23+stepR,5,8,C.ink);px(9,24+stepR,3,6,p.legs);
    px(2,29+stepL,6,3,C.ink);px(8,29+stepR,6,3,C.ink);
  } else {
    // Front pose: shaded face, readable eyes, jacket lapels, belt and gait.
    px(3,2,10,2,C.ink);px(1,4,14,4,C.ink);px(2,3,12,4,p.hat);px(3,7,10,8,C.ink);px(4,8,8,6,p.skin);px(4,8,2,5,p.hair);px(10,8,2,5,p.hair);
    px(5,10,2,blink?1:2,C.ink);px(9,10,2,blink?1:2,C.ink);px(7,12,2,1,'#b76f5c');px(3,12,1,2,p.skin);px(12,12,1,2,p.skin);
    px(2,15,12,10,C.ink);px(3,15,10,9,p.coat);px(5,15,6,8,p.shirt);px(5,16,2,6,p.accent);px(9,16,2,6,p.accent);px(4,22,8,2,p.hair);
    px(0,16+stepR,4,8,C.ink);px(1,17+stepR,3,6,p.coat);px(12,16+stepL,4,8,C.ink);px(12,17+stepL,3,6,p.coat);
    px(3,23+stepL,5,8,C.ink);px(4,24+stepL,3,6,p.legs);px(8,23+stepR,5,8,C.ink);px(9,24+stepR,3,6,p.legs);
    px(2,29+stepL,6,3,C.ink);px(8,29+stepR,6,3,C.ink);
  }
  ctx.restore();
}

function drawMessage(){
  panel(5,112,230,43);px(11,107,Math.min(100,message.speaker.length*7+10),10,C.ink);text(message.speaker,16,109,C.sun,'left',5);
  text(message.text,13,121,C.ink,'left',6);text('▼',224,145,C.red,'left',5);
}

function drawTitle(){
  px(0,0,W,H,C.deep);
  for(let y=0;y<H;y+=16)px(0,y,W,8,y%32===0?'#293b5c':'#243451');
  // rising sun and landscape
  px(69,18,102,42,C.sun);px(61,26,118,26,C.sun);px(78,10,84,56,C.sun);
  px(0,58,240,102,C.mint);px(0,80,240,80,C.grass);px(0,112,240,48,C.darkGrass);
  for(let x=0;x<240;x+=16){px(x,76+(x%32),8,12,C.grass2);px(x+2,70+(x%32),4,8,C.grass2);}
  drawMonster('auracub',175,74,2,false);
  drawMonster('mossprig',23,98,1.5,false);
  text('SUNBYTE',120,25,C.ink,'center',20);text('MONSTER TRAILS',120,51,C.orange,'center',8);
  panel(48,128,144,20,C.paper);text('PRESS  Z  TO START',120,135,C.ink,'center',6);
  text(localStorage.getItem(SAVE_KEY)?'JOURNAL FOUND':'NEW ADVENTURE',120,153,C.white,'center',4);
}

function drawIntro(){
  px(0,0,W,H,C.deep);text('CHOOSE YOUR PARTNER',120,13,C.sun,'center',8);
  const ids=['mossprig','cindlet','bubblit'];
  ids.forEach((id,i)=>{
    const x=18+i*74; panel(x,38,58,80,i===starterIndex?C.sun:C.paper);
    drawMonster(id,x+12,48,1.4,false);text(species[id].name,x+29,91,C.ink,'center',5);
    px(x+10,104,38,9,types[species[id].type].color);text(species[id].type,x+29,106,C.white,'center',4);
    if(i===starterIndex)text('▲',x+29,121,C.white,'center',6);
  });
  text('◀  CHOOSE  ▶     Z  CONFIRM',120,145,C.white,'center',5);
}

function drawJournal(){
  drawWorld();px(0,0,W,H,'rgba(16,21,34,.72)');panel(32,16,176,128,C.paper);
  text('TRAIL JOURNAL',120,25,C.red,'center',8);text(`${game.caught.length}/8 LOGGED`,120,39,C.deep,'center',5);
  const opts=['RETURN TO TRAIL','WILDLING LOG','CURRENT QUEST','SAVE ADVENTURE'];
  opts.forEach((o,i)=>{if(i===menuIndex)px(48,56+i*18,144,14,C.sun);text((i===menuIndex?'▶ ':'  ')+o,57,60+i*18,C.ink,'left',5);});
  text(`ORBS ${game.orbs}     COINS ${game.coins}`,120,134,C.deep,'center',5);
}

function drawBattle(){
  const grad=ctx.createLinearGradient(0,0,0,H);grad.addColorStop(0,battle.boss?'#e89145':'#86c5c1');grad.addColorStop(1,battle.boss?'#704c75':'#d8d785');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
  // horizon
  px(0,72,W,3,C.paper);for(let x=0;x<W;x+=18)px(x,65+(x%3),10,8,battle.boss?C.purple:C.grass2);
  const wobble=shake>0?(Math.random()*shake-shake/2):0,enemyBob=Math.floor(game.frame/28)%2,playerBob=Math.floor((game.frame+14)/28)%2;
  drawMonster(battle.wild.id,155+wobble,32-enemyBob,1.65,false);
  drawMonster(activeMon().id,27-wobble,62-playerBob,1.65,true);
  drawStatus(battle.wild,8,10,true);
  drawStatus(activeMon(),112,82,false);
  panel(3,116,234,41,C.paper);
  if(battle.phase==='menu'){
    text('WHAT WILL YOU DO?',11,123,C.deep,'left',5);
    const opts=['FIGHT','ORB','TEAM','RUN'];
    opts.forEach((o,i)=>{const x=116+(i%2)*58,y=121+Math.floor(i/2)*15;if(i===battle.menu)px(x-4,y-2,56,12,C.sun);text((i===battle.menu?'▶':' ')+o,x,y,C.ink,'left',5);});
  } else if(battle.phase==='moves'){
    const moves=species[activeMon().id].moves;
    moves.forEach((m,i)=>{if(i===battle.menu)px(9,121+i*16,145,13,C.sun);text((i===battle.menu?'▶ ':'  ')+m[0],15,124+i*16,C.ink,'left',5);});
    const mv=moves[battle.menu];text(`POW ${mv[1]}`,218,125,C.deep,'right',5);text(species[activeMon().id].type,218,141,types[species[activeMon().id].type].color,'right',5);
  } else if(battle.phase==='party'){
    game.party.slice(0,3).forEach((m,i)=>{if(i===battle.menu)px(8,120+i*11,220,10,C.sun);text(`${i===battle.menu?'▶':' '} ${m.nickname} L${m.level}  ${m.hp}/${m.maxHp}`,13,122+i*11,C.ink,'left',4);});
  } else text(battle.text,11,124,C.ink,'left',6);
  if(flash>0)px(0,0,W,H,`rgba(255,255,255,${flash/10})`);
}

function drawStatus(m,x,y,enemy){
  const s=species[m.id],w=120;px(x,y,w,25,C.ink);px(x+2,y+2,w-4,21,C.paper);
  text(s.name,x+6,y+5,C.ink,'left',5);text(`L${m.level}`,x+w-7,y+5,C.ink,'right',5);
  text('HP',x+6,y+15,C.orange,'left',4);px(x+25,y+15,85,5,C.deep);
  const ratio=m.hp/m.maxHp;px(x+27,y+17,81*ratio,1,ratio>.5?C.grass2:ratio>.2?C.sun:C.red);
}

function drawMonster(id,x,y,scale=1,back=false){
  const s=species[id],animTick=Math.floor(game.frame/18)%2;ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  if(back){ctx.translate(40,0);ctx.scale(-1,1);}
  // shadow
  px(2,28,32,4,'rgba(16,21,34,.28)');
  switch(id){
    case 'mossprig':
      px(7,9,22,19,C.ink);px(4,15,7,10,C.ink);px(25,15,8,10,C.ink);px(11,5,6,8,C.ink);px(15,2,10,7,C.ink);px(18,0,10,5,C.ink);
      px(8,10,20,17,s.color);px(5,16,6,8,s.color);px(26,16,6,8,s.color);px(12,6,4,7,s.accent);px(16,3,8,6,s.accent);px(19,1,8,4,s.accent);
      px(9,12,3,6,C.grass2);px(27,18,3,4,C.grass2);px(19,4,4,1,C.paper);px(11,25,6,5,C.darkGrass);px(22,25,6,5,C.darkGrass);face(13,14);break;
    case 'cindlet':
      px(8,8,22,20,C.ink);px(5,14,7,10,C.ink);px(26,15,7,9,C.ink);px(9,3,7,9,C.ink);px(23,3,7,9,C.ink);px(27,4,6,7,C.ink);
      px(9,9,20,18,s.color);px(6,15,5,8,s.color);px(27,16,5,7,s.color);px(10,4,5,7,s.color);px(24,4,5,7,s.color);px(28,5,4,5,s.accent);
      px(10,11,3,7,'#c74438');px(26,12,2,5,C.pink);px(29,6,2,2,C.paper);px(29,3-animTick,2,2,C.sun);px(13,25,5,5,C.orange);px(23,25,5,5,C.orange);px(17,19,7,5,s.accent);face(14,13);break;
    case 'bubblit':
      px(7,8,24,21,C.ink);px(3,14,9,11,C.ink);px(27,13,8,11,C.ink);px(10,3,7,9,C.ink);px(22,3,7,9,C.ink);
      px(8,9,22,19,s.color);px(4,15,7,9,s.color);px(28,14,6,9,s.color);px(11,4,5,7,s.accent);px(23,4,5,7,s.accent);
      px(9,12,3,8,C.water);px(29,16,2,4,C.water);px(12,6,2,2,C.white);px(24,5,2,3,C.white);px(13,26,5,4,C.water);px(24,26,5,4,C.water);px(18,20,5,3,s.accent);face(14,13);break;
    case 'voltwing':
      px(11,7,17,22,C.ink);px(2,11,12,6,C.ink);px(0,7,10,6,C.ink);px(26,12,11,6,C.ink);px(30,8,8,7,C.ink);px(15,3,8,8,C.ink);
      px(12,8,15,20,s.color);px(3,12,11,4,s.accent);px(1,8,8,4,s.color);px(27,13,9,4,s.accent);px(31,9,6,5,s.color);px(16,4,6,6,s.accent);
      px(5,13,7,1,C.orange);px(29,14,5,1,C.orange);px(13,10,2,8,'#cf9230');px(18,5,2,2,C.white);px(16,26,4,4,C.orange);px(24,26,4,4,C.orange);face(15,12);break;
    case 'pebblit':
      px(6,10,28,18,C.ink);px(9,5,22,10,C.ink);px(3,17,9,10,C.ink);px(29,17,8,10,C.ink);
      px(7,11,26,16,s.color);px(10,6,20,8,s.accent);px(4,18,7,8,s.color);px(30,18,6,8,s.color);
      px(11,8,5,1,C.paper);px(28,12,2,5,C.stone);px(8,19,3,2,C.stone);px(19,7,1,3,C.stone);px(19,9,4,1,C.stone);px(11,25,7,5,C.stone);px(24,25,7,5,C.stone);px(17,20,7,3,C.paper);face(13,13);break;
    case 'gloamoth':
      px(13,9,14,20,C.ink);px(1,6,15,18,C.ink);px(24,6,15,18,C.ink);px(4,9,9,9,C.ink);px(27,9,9,9,C.ink);
      px(14,10,12,18,s.color);px(2,7,13,16,s.accent);px(25,7,13,16,s.accent);px(5,10,7,7,s.color);px(28,10,7,7,s.color);
      px(4,9+animTick,3,3,C.paper);px(9,17,2,2,C.purple);px(32,9+animTick,3,3,C.paper);px(28,18,2,2,C.purple);px(16,4,3,7,C.ink);px(22,4,3,7,C.ink);px(16,26,3,4,C.purple);px(23,26,3,4,C.purple);face(16,13);break;
    case 'thornox':
      px(7,8,26,21,C.ink);px(3,3,9,12,C.ink);px(28,3,9,12,C.ink);px(1,13,10,11,C.ink);px(29,13,10,11,C.ink);
      px(8,9,24,19,s.color);px(4,4,7,10,s.accent);px(29,4,7,10,s.accent);px(2,14,8,9,s.color);px(30,14,8,9,s.color);
      px(5,5,2,5,C.paper);px(31,5,2,5,C.paper);px(9,11,3,7,C.darkGrass);px(29,16,3,4,C.darkGrass);px(11,25,7,5,C.darkGrass);px(25,25,7,5,C.darkGrass);px(17,20,7,5,s.accent);face(14,12);break;
    case 'auracub':
      px(7,8,27,21,C.ink);px(4,3,10,11,C.ink);px(27,3,10,11,C.ink);px(2,15,9,10,C.ink);px(30,14,9,10,C.ink);
      px(8,9,25,19,s.color);px(5,4,8,9,s.accent);px(28,4,8,9,s.accent);px(2,0,4,7,C.sun);px(9,0,3,5,C.sun);px(17,0,4,6,C.sun);px(26,0,3,5,C.sun);px(35,1,4,7,C.sun);px(3,16,7,8,s.color);px(31,15,7,8,s.color);
      px(7,6,3,2,C.white);px(30,6,3,2,C.white);px(9,11,3,7,C.orange);px(29,14,3,5,C.orange);px(11,25,7,6,C.orange);px(26,25,7,6,C.orange);px(17,19,9,5,C.paper);face(14,12);break;
  }
  ctx.restore();
  function face(fx,fy){
    if(back){
      px(fx-1,fy-1,17,9,s.color);px(fx+2,fy+1,11,5,types[s.type]?.color||C.deep);px(fx+5,fy,5,5,s.accent);px(fx+6,fy+1,3,3,C.paper);return;
    }
    const blink=game.frame%210>204;
    if(blink){px(fx,fy+2,4,1,C.ink);px(fx+11,fy+2,4,1,C.ink);}else{px(fx,fy,4,5,C.white);px(fx+1,fy+1,3,4,C.ink);px(fx+11,fy,4,5,C.white);px(fx+11,fy+1,3,4,C.ink);}
    px(fx+5,fy+8,7,2,C.ink);
  }
}

function drawOrb(x,y,r=5){px(x,y+2,r*2,r,C.paper);px(x,y+r+2,r*2,r,C.red);px(x+r-1,y+r,3,3,C.sun);px(x+1,y+r, r*2-2,1,C.ink);}

function drawVictory(){
  px(0,0,W,H,C.deep);
  for(let i=0;i<40;i++){const x=(i*47+game.frame)%240,y=(i*23)%100;px(x,y,2,2,[C.sun,C.red,C.water2,C.mint][i%4]);}
  drawMonster('auracub',89,28,2,false);text('SUNSPIRIT BOND',120,96,C.sun,'center',9);text('TRAIL COMPLETE!',120,112,C.white,'center',7);
  text(`${game.caught.length} SPECIES LOGGED  •  ${game.party.length} FRIENDS`,120,130,C.paper,'center',5);text('PRESS Z TO KEEP EXPLORING',120,147,C.mint,'center',5);
}

// ---------- AUDIO ----------
let audio=null,musicBus=null,noiseBuffer=null,musicTimer=null,musicStep=0,nextNoteTime=0,musicMode='world';
const activeMusicSources=new Set();
function initAudio(){
  if(audio){if(audio.state==='suspended')audio.resume();return;}
  audio=new (window.AudioContext||window.webkitAudioContext)();
  musicBus=audio.createGain();musicBus.gain.value=.58;musicBus.connect(audio.destination);
  noiseBuffer=audio.createBuffer(1,Math.floor(audio.sampleRate*.3),audio.sampleRate);
  const noise=noiseBuffer.getChannelData(0);for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1;
}
function tone(freq,dur=.08,type='square',vol=.035,when=0){
  if(!audio||game.muted)return;const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,audio.currentTime+when);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+when+dur);o.connect(g).connect(audio.destination);o.start(audio.currentTime+when);o.stop(audio.currentTime+when+dur);
}
function sfx(name){
  const f={tick:[300,.03],confirm:[620,.08],open:[420,.06],back:[240,.06],step:[90,.025],bump:[80,.05],alert:[880,.15],hit:[130,.09],strong:[110,.16],hurt:[80,.13],throw:[520,.12],capture:[660,.22],level:[784,.25],heal:[520,.2]}[name];
  if(!f)return;tone(f[0],f[1],name==='step'?'triangle':'square',name==='step'?.012:.035);if(['capture','level','heal'].includes(name))tone(f[0]*1.5,f[1], 'square',.025,.1);
}

const REST=null;
const WORLD_SECTIONS={
  A:{roots:[48,45,53,55],minor:[0,1,0,0],lead:[64,REST,67,REST,69,67,64,REST,62,REST,64,REST,67,REST,64,REST,65,REST,69,REST,72,69,67,REST,69,REST,67,64,62,REST,60,REST]},
  B:{roots:[45,53,48,55],minor:[1,0,0,0],lead:[69,REST,72,REST,76,74,72,REST,69,REST,67,REST,65,67,69,REST,72,REST,69,REST,67,64,62,REST,64,REST,67,69,67,REST,64,REST]},
  C:{roots:[53,55,48,45],minor:[0,0,0,1],lead:[72,REST,72,74,76,REST,72,REST,69,REST,67,69,71,REST,74,REST,72,REST,69,REST,65,67,69,REST,67,REST,64,62,64,REST,60,REST]},
  D:{roots:[50,53,48,55],minor:[1,0,0,0],lead:[62,REST,65,REST,69,REST,67,REST,65,REST,62,REST,60,REST,REST,REST,67,REST,71,REST,74,REST,72,REST,69,REST,67,REST,64,REST,62,REST]}
};
const WORLD_ARRANGEMENT=['A','A','B','A','C','A','B','D','A','C','B','A','D','B','C','A'];
const BATTLE_SECTIONS={
  X:{roots:[40,43,45,47],minor:[1,0,1,0],lead:[64,REST,64,67,69,REST,67,64,62,REST,62,64,67,REST,71,REST,69,67,69,72,74,REST,72,69,67,REST,64,67,66,REST,64,REST]},
  Y:{roots:[45,47,40,43],minor:[1,0,1,0],lead:[69,REST,72,69,76,REST,74,72,71,REST,67,71,74,72,71,REST,69,REST,67,64,67,REST,69,71,72,74,76,74,72,REST,71,REST]},
  Z:{roots:[41,43,45,47],minor:[0,0,1,0],lead:[65,67,69,REST,72,69,65,REST,67,69,71,REST,74,71,67,REST,76,74,72,69,71,REST,74,76,77,REST,76,74,71,REST,69,REST]}
};
const BATTLE_ARRANGEMENT=['X','Y','X','Z','Y','X'];

function midi(note){return 440*Math.pow(2,(note-69)/12);}
function musicVoice(note,time,dur,type='square',vol=.02,pan=0){
  if(!audio||game.muted||note===REST)return;
  const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(midi(note),time);
  g.gain.setValueAtTime(.0001,time);g.gain.linearRampToValueAtTime(vol,time+.008);g.gain.setValueAtTime(vol*.82,Math.max(time+.01,time+dur*.55));g.gain.exponentialRampToValueAtTime(.0001,time+dur);
  if(audio.createStereoPanner){const p=audio.createStereoPanner();p.pan.value=pan;o.connect(g).connect(p).connect(musicBus);}else o.connect(g).connect(musicBus);
  activeMusicSources.add(o);o.onended=()=>activeMusicSources.delete(o);o.start(time);o.stop(time+dur+.01);
}
function musicNoise(time,dur,vol,cutoff){
  if(!audio||game.muted)return;
  const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),g=audio.createGain();src.buffer=noiseBuffer;filter.type='highpass';filter.frequency.value=cutoff;
  g.gain.setValueAtTime(vol,time);g.gain.exponentialRampToValueAtTime(.0001,time+dur);src.connect(filter).connect(g).connect(musicBus);
  activeMusicSources.add(src);src.onended=()=>activeMusicSources.delete(src);src.start(time);src.stop(time+dur);
}
function musicKick(time,vol=.028){
  if(!audio||game.muted)return;
  const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(118,time);o.frequency.exponentialRampToValueAtTime(44,time+.09);
  g.gain.setValueAtTime(vol,time);g.gain.exponentialRampToValueAtTime(.0001,time+.11);o.connect(g).connect(musicBus);
  activeMusicSources.add(o);o.onended=()=>activeMusicSources.delete(o);o.start(time);o.stop(time+.12);
}
function scheduleWorldStep(step,time,stepDur){
  const sectionNumber=Math.floor(step/64),cycle=Math.floor(sectionNumber/WORLD_ARRANGEMENT.length);
  const sectionSlot=(sectionNumber+cycle*3)%WORLD_ARRANGEMENT.length,sectionName=WORLD_ARRANGEMENT[sectionSlot],section=WORLD_SECTIONS[sectionName];
  const pos=step%64,motifPos=pos%32,half=pos>=32,chordIndex=Math.floor(motifPos/8),root=section.roots[chordIndex];
  const chord=section.minor[chordIndex]?[0,3,7,12]:[0,4,7,12];
  let lead=section.lead[motifPos];
  if(lead!==REST){
    if(half&&motifPos%8===6)lead+=[0,2,-2,0][cycle%4];
    if(cycle%6===4&&sectionName==='C'&&motifPos>15)lead+=12;
    musicVoice(lead,time,stepDur*(motifPos%4===0?1.85:1.45),'square',.018,-.18);
  } else if(half&&(motifPos*7+cycle*11+sectionNumber)%37===0){
    musicVoice(root+14,time,stepDur*.65,'square',.009,-.12);
  }
  if(motifPos%2===0){
    const arpPos=Math.floor(motifPos/2)%4,arpIndex=cycle%2?3-arpPos:arpPos;
    musicVoice(root+12+chord[arpIndex],time,stepDur*.62,'square',sectionName==='D'?.0055:.0075,.22);
  }
  if(motifPos%8===6&&sectionName!=='D')musicVoice(root+19,time,stepDur*1.3,'triangle',.007,.12);
  if(motifPos%4===0)musicVoice(root-(motifPos%8===4?5:0),time,stepDur*3.2,'triangle',.026,0);
  if(motifPos%8===0)musicKick(time,sectionName==='D'?.016:.022);
  if(motifPos%8===4)musicNoise(time,.075,.0075,950);
  if(motifPos%2===0&&sectionName!=='D')musicNoise(time,.025,.0025+(motifPos%4?0:.0015),5200);
  if(motifPos===30&&half&&cycle%3===2){musicNoise(time,.035,.004,4000);musicNoise(time+stepDur,.05,.005,3300);}
}
function scheduleBattleStep(step,time,stepDur){
  const sectionNumber=Math.floor(step/32),sectionName=BATTLE_ARRANGEMENT[sectionNumber%BATTLE_ARRANGEMENT.length],section=BATTLE_SECTIONS[sectionName];
  const pos=step%32,cycle=Math.floor(sectionNumber/BATTLE_ARRANGEMENT.length),chordIndex=Math.floor(pos/8),root=section.roots[chordIndex],chord=section.minor[chordIndex]?[0,3,7,12]:[0,4,7,12];
  let lead=section.lead[pos];if(lead!==REST){if(cycle%4===3&&pos>=24)lead+=12;musicVoice(lead,time,stepDur*1.35,'square',.021,-.22);}
  const arpIndex=(pos+(cycle%2?3:0))%4;musicVoice(root+12+chord[arpIndex],time,stepDur*.52,'square',.0065,.24);
  if(pos%4===2)musicVoice(root+24+chord[(arpIndex+2)%4],time,stepDur*.7,'square',.005,.3);
  if(pos%2===0)musicVoice(root-(pos%4===2?5:0),time,stepDur*1.75,'triangle',.027,-.02);
  if(pos%8===0||pos%8===6)musicKick(time,.029);
  if(pos%8===4)musicNoise(time,.09,.011,800);
  if(pos%2===0)musicNoise(time,.022,.0038,5600);
  if(pos>=28&&sectionName==='Z')musicNoise(time,.03,.005+(pos-28)*.0015,3200);
}
function musicScheduler(){
  if(!audio||game.muted)return;
  const bpm=musicMode==='battle'?154:124,stepDur=60/bpm/4;
  if(nextNoteTime<audio.currentTime-.1)nextNoteTime=audio.currentTime+.04;
  while(nextNoteTime<audio.currentTime+.18){
    if(musicMode==='battle')scheduleBattleStep(musicStep,nextNoteTime,stepDur);else scheduleWorldStep(musicStep,nextNoteTime,stepDur);
    musicStep++;nextNoteTime+=stepDur;
  }
}
function startMusic(battleMode=false){
  stopMusic();if(game.muted||!audio)return;musicMode=battleMode?'battle':'world';musicStep=0;nextNoteTime=audio.currentTime+.04;musicScheduler();musicTimer=setInterval(musicScheduler,25);
}
function startBattleMusic(){startMusic(true);}
function stopMusic(){
  if(musicTimer){clearInterval(musicTimer);musicTimer=null;}
  activeMusicSources.forEach(source=>{try{source.stop();}catch{}});activeMusicSources.clear();
}

// ---------- LOOP ----------
let last=performance.now();
function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;game.frame++;game.playTime+=dt;
  if(game.screen==='world')updateWorld(dt);
  if(transition>0)transition=Math.max(0,transition-dt*3.5);
  if(shake>0)shake=Math.max(0,shake-dt*22);if(flash>0)flash=Math.max(0,flash-dt*30);
  ctx.clearRect(0,0,W,H);
  if(game.screen==='title')drawTitle();
  else if(game.screen==='intro')drawIntro();
  else if(game.screen==='world')drawWorld();
  else if(game.screen==='journal')drawJournal();
  else if(game.screen==='battle')drawBattle();
  else if(game.screen==='victory')drawVictory();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
canvas.focus();
