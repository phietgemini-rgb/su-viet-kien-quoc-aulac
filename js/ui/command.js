(function(S) {
  "use strict";
  const $=S.HUD.$, cfg=S.Config, C=S.Campaign, world=S.World;
  const laneSlots={north:["S10","S09","S11","S12"],east:["S14","S13"],west:["S16","S15"],south_river:["S17","S07","S08"]};
  const names={palace:"Điện",house:"Nhà sàn",foundry:"Lò đúc",gate:"Cổng",tower:"Tháp",trap:"Bẫy",barracks:"Doanh trại",farm:"Ruộng"};
  const index=Object.fromEntries(cfg.BUILD_SLOTS.map(s=>[s.id,s]));
  const visible = id=>!$(id).classList.contains("hidden");
  const blocked=()=>!!document.querySelector(".modal-backdrop:not(.hidden):not(#screen-title)");
  function hide(id){$(id).classList.add("hidden");}
  function open(id){
    const state=S.App.getState();
    state.battle.keys={};
    hide("hover-tooltip");
    $(id).classList.remove("hidden");
  }
  function focusSlot(s,id) {
    if(s.phase!=="day" || !index[id])return;
    const slot=index[id];
    hide("modal-plan");
    s.planner.selectedSlotId=id;
    world.setSlotHighlight(id);
    world.setCameraView(slot.x,0,slot.z+4,.15,.79,44);
    $("svkq-camera").value="";
    S.App.refreshUI();
  }
  function plan(s){
    if(s.phase!=="day"||blocked())return;
    const wave=cfg.WAVES[s.waveIndex-1], sites=s.planner.buildings;
    const groups={north:laneSlots.north, east:laneSlots.east,west:laneSlots.west,south_river:laneSlots.south_river,core:["S00","S01","S02","S03","S04","S05","S06"]};
    $("plan-note").textContent="Chọn một vị trí để xây hoặc nâng cấp. Màu son báo hướng tiến quân đêm nay.";
    $("slot-list").innerHTML=Object.entries(groups).map(([key,slots])=>{
      const danger=wave.spawns.some(a=>a.lane===key);
      return '<section class="'+(danger?'danger':'')+'"><b>'+(danger?'◆ ':'')+(key==='core'?'Khu trung tâm':'Cửa '+C.fronts[key])+'</b><div>'+
        slots.map(id=>{
          const b=sites[id];
          return '<button data-slot="'+id+'" title="'+index[id].label+'"><span>'+id+'　'+(b?names[b.type]+' '+b.level:'Đất trống')+'</span><small>'+(b?'Nâng cấp / Chi tiết':index[id].allowed.map(k=>names[k]).join(' · '))+'</small></button>';
        }).join('')+'</div></section>';
    }).join('');
    open("modal-plan");
  }
  function report(state,result,gain,choose){
    $("stars").textContent="★".repeat(result.stars)+"☆".repeat(3-result.stars);
    $("day-result").textContent="Giữ vững đợt "+state.waveIndex+"  ·  Điện còn "+result.hp+"%";
    $("income").textContent="Thu hoạch  +"+gain.rice+" lúa  /  +"+gain.bronze+" đồng  /  +"+gain.wood+" gỗ"+(result.bonus?"  (gồm "+result.bonus+" đồng thưởng)":"");
    const el=$("perk-options");
    el.replaceChildren();
    for(const [key,k] of Object.entries(C.perks)){
      const b=document.createElement("button"),lvl=state.planner.perks[key];
      b.disabled=lvl>=4;
      b.innerHTML='<img src="assets/icons/'+k.icon+'.jpg" alt=""><b>'+k.name+'</b><small>'+(b.disabled?'Đã tối đa':'Lên cấp '+(lvl+1)+' / 4')+'</small><p>'+k.desc+'</p>';
      b.onclick=()=>{
        if(!visible("modal-perk")||lvl>=4)return;
        state.planner.perks[key]++;
        hide("modal-perk");
        S.Audio.playReward();
        choose();
      };
      el.appendChild(b);
    }
    open("modal-perk");
  }
  function update(s){
    const wave=cfg.WAVES[s.waveIndex-1], p=s.planner, b=s.battle, h=b.hero, night=s.phase==="night";
    const perks=p.perks||{};
    $("perks-line").textContent="Công +"+(perks.power||0)*15+"%　Thủ +"+(perks.guard||0)*12+"%　Hồi chiêu −"+(perks.haste||0)*10+"%";
    for(const k of ["q","e","r"]){
      const cd=h?.["skill"+k.toUpperCase()+"Cd"]||0;
      const button=$("btn-skill-"+k);
      button.disabled=!night || !h || h.hp<=0 || cd>0;
      if(k==="r"){
        $("cd-skill-r").textContent=Math.ceil(cd)+"s";
        $("cd-skill-r").classList.toggle("hidden",cd<=0);
      }
    }
    const track=$("victory-track"),orders=$("front-orders");
    track.classList.toggle("hidden",!night);
    orders.classList.toggle("hidden",night);
    $("rally").classList.toggle("hidden",!night||!b.allies.length);
    if(night){
      for(const a of $("rally").children)a.classList.toggle("sent",+a.dataset.order===s.rally);
      const dead=wave.total-b.spawnQueue.length-b.enemies.length;
      track.max=wave.total;track.value=Math.max(dead,0);
      const boss=b.enemies.find(e=>e.def.id==="boss");
      $("order-title").textContent=boss?"Triệu Đà　"+Math.ceil(boss.hp)+" / "+boss.def.maxHp:"Đã hạ "+dead+" / "+wave.total+"　·　Đồng minh "+b.allies.length;
      $("order-detail").textContent=b.field?"Trận Bạch Hạc còn "+Math.ceil(b.field.left)+" giây":boss?"Ra khỏi vòng đỏ trước khi địch giáng đòn.":s.mode==="hard"?"Q khóa địch trong 55 m　·　E hồi máu　·　R giữ chân":"Q bắn loạt　·　E hồi máu　·　R giữ chân địch";
      return;
    }
    const income=Object.values(p.buildings).reduce((sum,b)=>{
      const lv=cfg.BUILDINGS[b.type].levels[b.level-1];
      return [sum[0]+(lv.incomeRice||0),sum[1]+(lv.incomeBronze||0),sum[2]+(lv.incomeWood||0)];
    },[wave.reward.rice,wave.reward.bronze,wave.reward.wood]);
    $("order-title").textContent=s.waveIndex===1&&Object.keys(p.buildings).length===1?"Đặt tháp nỏ ở cửa Bắc trước khi trời tối":"Bố phòng  ·  "+C.modes[s.mode].name+"  ·  "+s.stats.stars+" ★";
    $("order-detail").textContent=s.waveIndex===cfg.WAVES.length?"Trận quyết chiến · Bảo vệ điện trước bốn hướng.":"Bình minh dự kiến　+"+income[0]+" lúa　+"+income[1]+" đồng　+"+income[2]+" gỗ";
    orders.innerHTML='<button data-plan="1">Sa bàn</button>'+wave.spawns.map(sp=>{
      const slots=laneSlots[sp.lane],id=slots.find(x=>!p.buildings[x])||slots[0];
      return '<button data-slot="'+id+'" title="Xem '+index[id].label+'">'+C.fronts[sp.lane]+' ↗</button>';
    }).join('')+'<button data-slot="S00">Điện</button>';
  }
  function bind(s){
    $("slot-list").onclick=$("front-orders").onclick=e=>{
      const a=e.target.closest("button");
      if(a?.dataset.slot)focusSlot(s,a.dataset.slot);
      if(a?.dataset.plan)plan(s);
    };
    $("rally").onclick=e=>rally(s,+e.target.dataset.order);
    $("plan-close").onclick=()=>hide("modal-plan");
    $("tactical-minimap").onclick=e=>{
      if(s.phase==="day"){plan(s);return;}
      if(s.phase!=="night"||blocked())return;
      const r=e.currentTarget.getBoundingClientRect();
      const x=((e.clientX-r.left)/r.width-.5)/.00412;
      const z=((e.clientY-r.top)/r.height-.48)/.00412;
      world.setCameraView(x,1,z,.05,.95,68);
      s.followHero=false;$("btn-follow-cam").classList.remove("active");
      $("svkq-camera").value="";
    };
    $("modes").onclick=e=>{
      const mode=e.target.dataset.mode;if(!mode)return;
      s.newMode=mode;
      for(const button of $("modes").children) button.setAttribute("aria-pressed",button.dataset.mode===mode);
      $("mode-note").textContent=C.modes[mode].desc;
    };
    $("modes").querySelector('[data-mode="normal"]').click();
  }
  const formations=[null,[0,-38],[38,0],[0,38],[-38,0],[0,-8]];
  function rally(s,f){
    if(!formations[f] || s.phase!=="night" || blocked())return;
    const b=s.battle;
    if(!b.allies.length){S.HUD.showToast("Cần quân từ doanh trại để điều động.");return;}
    const [x,z]=formations[f];
    s.rally=f;
    b.allies.forEach((a,i)=>{
      const t=i*2.4,r=2+Math.sqrt(i)*1.42;
      a.homeX=x+r*Math.cos(t); a.homeZ=z+r*Math.sin(t);
    });
    b.spawnRingVfx(x,z,"#86ffd3",6);
    S.HUD.showToast("Điều quân về "+["","cửa Bắc","cửa Đông","bến Nam","cửa Tây","điện chính"][f]);
  }
  // Thanh sinh lực luôn hướng về người chơi và không che thao tác trên bản đồ.
  let canvas,ctx;
  const point=new THREE.Vector3();
  function clearMarkers(){if(canvas)canvas.hidden=true;}
  function markers(s){
    if(s.phase!=="night"){clearMarkers();return;}
    if(!canvas){
      canvas=document.createElement("canvas");
      canvas.id="unit-markers";canvas.setAttribute('aria-hidden','true');
      document.body.appendChild(canvas);ctx=canvas.getContext('2d');
    }
    canvas.hidden=false;
    if(canvas.width!==innerWidth||canvas.height!==innerHeight){canvas.width=innerWidth;canvas.height=innerHeight;}
    ctx.clearRect(0,0,canvas.width,canvas.height);
    function bar(u,color,w,h){
      if(!u||u.hp<=0)return;
      point.set(u.x,h,u.z);
      world.projectPoint(point);
      if(point.z>1||point.z< -1||Math.abs(point.x)>1||Math.abs(point.y)>1)return;
      const x=Math.round((point.x+1)*canvas.width*.5-w/2),y=Math.round((1-point.y)*canvas.height*.5);
      ctx.fillStyle="#081412dd";ctx.fillRect(x-1,y-1,w+2,5);
      ctx.fillStyle=u.hit>0?"#fff":color;
      ctx.fillRect(x,y,Math.ceil(w*Math.min(1,u.hp/u.maxHp)),3);
    }
    const b=s.battle;
    for(const a of b.allies)bar(a,"#6deabb",17,3.1);
    for(const e of b.enemies)bar(e,"#ff7059",e.def.id==="boss"?50:20,e.def.id==="boss"?5:3.4);
    for(const obj of Object.values(s.planner.buildings))if(obj.hp<obj.maxHp)bar(obj,"#ffc26b",44,7.4);
    bar(b.hero,"#ffe178",33,4.3);
    if(b.floatTexts && b.floatTexts.length){
      ctx.textAlign="center"; ctx.textBaseline="middle";
      for(const ft of b.floatTexts){
        point.set(ft.x, ft.y, ft.z);
        world.projectPoint(point);
        if(point.z>1||point.z<-1||Math.abs(point.x)>1||Math.abs(point.y)>1) continue;
        const fx=(point.x+1)*canvas.width*.5, fy=(1-point.y)*canvas.height*.5;
        const alpha=Math.max(0, 1 - Math.pow(ft.age/ft.dur, 1.8));
        ctx.save();
        ctx.globalAlpha=alpha;
        ctx.font=(ft.big?"800 16px ":"700 12px ")+'system-ui, "Segoe UI", sans-serif';
        ctx.strokeStyle="rgba(16,12,8,0.9)"; ctx.lineWidth=3.2;
        ctx.strokeText(ft.text, fx, fy);
        ctx.fillStyle=ft.color;
        ctx.fillText(ft.text, fx, fy);
        ctx.restore();
      }
    }
    if(b.palaceHitFlash>0){
      const a=Math.min(.42, b.palaceHitFlash*.55);
      const vg=ctx.createRadialGradient(canvas.width*.5,canvas.height*.5,Math.min(canvas.width,canvas.height)*.26,canvas.width*.5,canvas.height*.5,Math.max(canvas.width,canvas.height)*.68);
      vg.addColorStop(0,"rgba(255,40,20,0)");
      vg.addColorStop(1,"rgba(220,38,24,"+a+")");
      ctx.fillStyle=vg; ctx.fillRect(0,0,canvas.width,canvas.height);
    }
  }
  S.Command={rally,markers,clearMarkers,bind,update,plan,blocked,report,visible,open,hide};
})(window.SVKQ);
