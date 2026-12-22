(function (S) {
  "use strict";
  const cfg = S.Config;
  const original = cfg.WAVES.slice();
  const fronts = {north:"Bắc", east:"Đông", west:"Tây", south_river:"Nam"};
  const modes = {
    easy:{name:"Nhập môn", desc:"5 đợt · Thêm 60 lúa, 50 đồng và 70 gỗ. Địch thưa hơn."},
    normal:{name:"Giữ thành", desc:"5 đợt · Giữ các cửa thành, đối đầu Triệu Đà ở đợt cuối."},
    hard:{name:"Thử lửa", desc:"7 đợt · Quân đông, áp sát nhanh. Nỏ thần chỉ khóa mục tiêu trong 55 m."}
  };
  const perks = {
    power:{name:"Nỏ liên châu",desc:"Tướng và tháp gây thêm 15% sát thương.",icon:"tower"},
    guard:{name:"Lũy đất",desc:"Tướng và công trình chịu ít hơn 12% sát thương.",icon:"gate"},
    haste:{name:"Trống trận",desc:"Giảm 10% thời gian hồi cả ba kỹ năng.",icon:"barracks"}
  };
  function group(type,count,interval) {return {type,count,interval};}
  function lane(lane,...groups){return {lane,groups};}
  function extra(name,spawns){return {name,spawns,reward:{rice:75,bronze:50,wood:60}};}
  function prepare(mode){
    const waves=JSON.parse(JSON.stringify(original));
    if(mode==='hard'){
      waves.splice(3,0,extra('Phục kích bến sông',[
        lane('south_river',group('shield',5,1),group('archer',6,.68),group('ram',1,1)),
        lane('east',group('infantry',10,.61),group('archer',3,.9)),
        lane('west',group('shield',4,1.5),group('infantry',5,.9))
      ]));
      waves.splice(5,0,extra('Đêm vỡ vòng vây',[
        lane('west',group('ram',2,3),group('shield',6,.9),group('archer',5,.8)),
        lane('east',group('ram',2,2.6),group('infantry',9,.62),group('archer',6,.7)),
        lane('north',group('shield',6,1.3),group('infantry',10,.67)),
        lane('south_river',group('infantry',8,.9))
      ]));
    }
    waves.forEach((w,i)=>{
      w.wave=i+1;
      w.name="Đợt "+w.wave+" · "+w.name.replace(/^Đợt \d+: /,"");
      w.total=0;
      w.summary=w.spawns.map(sp=>{
        let n=0;
        sp.groups.forEach(g=>{
          if(mode==='easy'){g.count=Math.max(1,Math.floor(g.count*.8));g.interval*=1.18;}
          if(mode==='hard'){g.interval*=.84;if(g.type!=='boss' && g.type!=='ram')g.count=Math.ceil(g.count*1.15);}
          n+=g.count;
        });
        w.total+=n;
        return fronts[sp.lane]+" "+n;
      }).join("  ·  ");
    });
    cfg.WAVES=waves;
  }
  function setup(state,mode,record){
    state.mode=Object.prototype.hasOwnProperty.call(modes,mode)?mode:'normal';
    prepare(state.mode);
    state.planner.skillRange=state.mode==='hard'?55:Infinity;
    state.planner.perks={power:0,guard:0,haste:0};
    state.layout=record ? record.layout||'empty' : document.getElementById("layout")?.value||"dot";
    if(!record && state.layout==="dot"){
      const plan=state.planner.exportState();
      for(const [slotId,type] of Object.entries(S.Dot.slots)){
        const slot=cfg.BUILD_SLOTS.find(s=>s.id===slotId);
        const hp=cfg.BUILDINGS[type].levels[0].maxHp;
        plan.buildings[slotId]={slotId,type,level:1,hp,maxHp:hp,x:slot.x,z:slot.z};
      }
      plan.resources={rice:45,bronze:30,wood:40};
      state.planner.importState(plan);
    }
    if(record){
      Object.keys(perks).forEach(k=>{
        state.planner.perks[k]=Math.max(0,Math.min(4,(record.perks||{})[k]|0));
      });
    }else if(state.mode==='easy'){
      const r=state.planner.resources;
      r.rice+=60;r.bronze+=50;r.wood+=70;
    }
    state.stats=Object.assign({wavesCleared:0,totalBuilt:0,stars:0,defeated:0},record?.stats);
    state.waveIndex=Math.max(1,Math.min(cfg.WAVES.length,record?.waveIndex|0));
    state.battleSpeed=1;
    state.battle.keys={};
    state.planner.selectedSlotId=null;
  }
  function snapshot(state) {
    return {version:4,layout:state.layout,mode:state.mode,waveIndex:state.waveIndex,stats:{...state.stats},
      perks:{...state.planner.perks},planner:state.planner.exportState()};
  }
  function evaluate(state,wave){
    const palace=state.planner.buildings.S00;
    const hp=palace.hp/palace.maxHp;
    const stars=1+Number(hp>=.7)+Number(hp>=1);
    state.stats.stars+=stars;
    state.stats.wavesCleared++;
    state.stats.defeated+=wave.total;
    const bonus=(stars-1)*10;
    return {stars,bonus,hp:Math.round(hp*100)};
  }
  S.Campaign={modes,perks,fronts,setup,snapshot,evaluate};
})(window.SVKQ);
