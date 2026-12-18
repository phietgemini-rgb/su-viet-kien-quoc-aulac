"use strict";
// Chạy thử logic giữ thành trên Node. Đối tượng 3D có vị trí thật nhưng không vẽ, không phát âm.
const path = require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'AuLac'));
let seed=1;
Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
global.THREE=require(path.join(root,"vendor/three.min.js"));
global.window=global;
global.matchMedia=()=>({matches:true});
function nop(){}
const ctx=new Proxy({createRadialGradient:()=>({addColorStop:nop})},{get:(obj,key)=>obj[key]||nop});
global.document={createElement:()=>({getContext:()=>ctx})};
const units=new THREE.Group(),vfx=new THREE.Group(),khu={};
global.SVKQ={
  World:{getUnitsGroup:()=>units,getVfxGroup:()=>vfx,getCamYaw:()=>0,getBuildingMesh:id=>khu[id],
         setBuildingMesh:(id,type)=>khu[id]=type?new THREE.Group():null},
  AssetLoader:{createHeroMesh:()=>new THREE.Group(),createUnitMesh:()=>new THREE.Group()},
  Audio:new Proxy({},{get:()=>nop})
};
for(const f of ['data/aulac_config','engine/city_planner','engine/battle_engine'])require(path.join(root,'js',f+'.js'));
const {Config,CityPlanner,BattleEngine}=SVKQ;
assert(BattleEngine.prototype.triggerSkillR);
const cases={
 'Không xây':[],
 'Nhiều tháp':[['04tower','09tower','13trap'],['14tower'],['00'],['04'],['10tower','17trap']],
 'Cửa Bắc':[['09gate','10tower','12trap'],['13tower'],['17trap','15tower'],['00'],['10','13']],
 'Giữ trung tâm':[['04tower','03barracks','09trap'],['13trap'],['00'],['03'],['04','17trap']],
 'Sản xuất':[['01farm','02foundry','04tower'],['13tower'],['00'],['04'],['03barracks','17trap']],
};
function campaign(label,skills,perk,randomSeed){
 seed=randomSeed;
 const city=new CityPlanner(),battle=new BattleEngine(city);
 city.perks={power:0,guard:0,haste:0};
 battle.spawnHero();
 let summary=[],score=0;
 for(const [i,wave] of Config.WAVES.entries()){
  const order=cases[label][i]||[];
  const missed=[];
  for(const cmd of order){
   const id='S'+cmd.slice(0,2),type=cmd.slice(2);
   const action=type?city.buildOnSlot(id,type):city.upgradeSlot(id);
   if(!action.ok)missed.push(cmd);
   for(const value of Object.values(city.resources))assert(value>=0);
  }
  let won=null,calls=0,knocked=0,standing=true;
  battle.startWave(wave,result=>{calls++;won=result;});
  const palace=city.buildings.S00;
  let q=0,e=0,r=0;
  for(let t=0;won===null&&t<60*165;t++){
   const hero=battle.hero;
   if(skills && t%15===0){
    if(battle.enemies.length>=4||(!battle.spawnQueue.length&&battle.enemies.length))q+=Number(battle.triggerSkillQ());
    if(hero.hp<270||battle.enemies.some(x=>Math.hypot(x.x-hero.x,x.z-hero.z)<22))e+=Number(battle.triggerSkillE());
    if(battle.enemies.some(x=>Math.hypot(x.x-hero.x,x.z-hero.z)<19))r+=Number(battle.triggerSkillR());
   }
   battle.step(1/60);
   if(standing&&hero.hp<=0)knocked++;
   standing=hero.hp>0;
   if(t%45===0){
    for(const actor of [hero,...battle.allies,...battle.enemies,...Object.values(city.buildings)]) {
     assert(Number.isFinite(actor.x)&&Number.isFinite(actor.z)&&Number.isFinite(actor.hp));
    }
   }
  }
  assert.equal(calls,1);
  assert.equal(battle.active,false);
  summary.push([i+1,Math.round(battle.battleTime),Math.round(100*palace.hp/palace.maxHp)+'%',knocked,q+'/'+e+'/'+r,missed.join(',')].join(' '));
  if(!won)break;
  score++;
  assert(!battle.enemies.length&&!battle.spawnQueue.length&&!battle.projectiles.length&&!battle.allies.length);
  assert.equal(vfx.children.length,0);
  city.collectDailyIncomeAndRepair(wave.reward);
  for(const [id,b]of Object.entries(city.buildings)){
   assert.equal(b.hp,b.maxHp);
   assert(khu[id]);
  }
  if(perk)city.perks[perk]=Math.min(4,1+city.perks[perk]);
 }
 battle.clearBattleMeshes();
 units.clear();
 return {summary,score};
}
const n=+(process.argv[3]||1);
for(const label of Object.keys(cases)){
 for(const [skills,perk] of [[false,null],[true,null],[true,'power']]){
  const scores=[];
  let summary;
  for(let i=0;i<n;i++){
   const data=campaign(label,skills,perk,311+i);
   scores.push(data.score);
   if(!i)summary=data.summary;
  }
  console.log(label,skills?'QER':'tự bắn',perk||'',scores.join(' '),JSON.stringify(summary));
 }
}


