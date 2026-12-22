// Sa bàn dự phòng dùng cùng ô xây, quân, thời gian và hồ sơ với cảnh 3D.
(function(S){
  "use strict";
  S.World=S.World||{};
  S.useMap=function(container,selectSlot){
    const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d",{alpha:false});
    canvas.style.cssText="width:100%;height:100%;display:block;touch-action:none";
    canvas.setAttribute("aria-label","Sa bàn Cổ Loa · Chạm vào ô đất để xây dựng");
    container.textContent="";
    container.appendChild(canvas);
    S.mapMode=true;
    S.AssetLoader.setTier("low");
    const cfg=S.Config, slots=cfg.BUILD_SLOTS, icons={}, tau=Math.PI*2;
    const units=new THREE.Group(), effects=new THREE.Group();
    const top=S.HUD.$("hud-top"), bottom=S.HUD.$("hud-bottom");
    let view=[0,0,0,0,0,104], follow=null, scale=1, ox=0, oy=0, frames=0;
    Object.keys(cfg.BUILDINGS).forEach(k=>{
      const img=icons[k]=new Image();
      img.src="assets/icons/"+k+".jpg";
    });
    function disc(x,y,r,fill,edge,width){
      ctx.beginPath();ctx.arc(x,y,r,0,tau);
      if(fill){ctx.fillStyle=fill;ctx.fill();}
      if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke();}
    }
    function label(text,x,y,size,color){
      ctx.font="bold "+size+"px sans-serif";ctx.fillStyle=color;
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,x,y);
    }
    function ground(night,wave){
      // Hào, lũy và đường dẫn đến các cửa thành trên cùng trục với quân đi.
      const water=night?"#153a49":"#286863", earth=night?"#364838":"#828647";
      ctx.fillStyle=water;ctx.fillRect(-330,84,660,13);
      ctx.fillStyle=night?"#275367":"#488c83";ctx.fillRect(-330,86,660,.6);
      [72,46,22].forEach((r,i)=>{
        disc(0,0,r+6,water,night?"#2e5147":"#739977",.6);
        disc(0,0,r+1.5,"#503c24","#d2a454",.55);
        disc(0,0,r-1.5,i===2?earth:(night?"#213832":"#536f43"),"#b68647",2.7);
        ctx.setLineDash([.8,1.9]);disc(0,0,r,null,"#f2cd80",1.3);ctx.setLineDash([]);
      });
      for(let j=0;j<4;j++){
        ctx.save();ctx.rotate(j*Math.PI/2);
        ctx.fillStyle=night?"#66563a":"#c3995e";ctx.fillRect(-2.2,0,4.4,116);
        [22,46,72,85].forEach(r=>{
          if(r===85&&j!==0)return;
          ctx.fillStyle="#62442d";ctx.fillRect(-3.6,r-2,7.2,10);
          ctx.fillStyle="#cb9858";
          for(let n=0;n<7;n++)ctx.fillRect(-3,r-1.5+n*1.4,6,1);
        });
        ctx.restore();
      }
      if(!wave)return;
      wave.spawns.forEach(sp=>{
        const origin=cfg.LANE_PATHS[sp.lane][0];
        ctx.save();ctx.rotate(Math.atan2(origin.x,-origin.z));
        ctx.beginPath();ctx.moveTo(-4,-90);ctx.lineTo(0,-82);ctx.lineTo(4,-90);ctx.closePath();
        ctx.fillStyle="#d94b32";ctx.strokeStyle="#ffe3a5";ctx.lineWidth=.8;ctx.fill();ctx.stroke();ctx.restore();
      });
    }
    function health(obj,r){
      if(!obj||obj.hp>=obj.maxHp||obj.hp<=0)return;
      const y=obj.z-r-2, a=Math.max(r,4);
      ctx.fillStyle="#191811";ctx.fillRect(obj.x-a,y,a*2,1.4);
      ctx.fillStyle="#afe690";ctx.fillRect(obj.x-a,y,a*2*obj.hp/obj.maxHp,1.4);
    }
    function site(slot,s,title,night){
      const {id,x,z}=slot;
      const b=s.planner.buildings[id];
      const kind=b?b.type:title&&S.HUD.$("layout").value==="dot"?S.Dot.slots[id]:null;
      if(!kind&&(title||night))return;
      const selected=s.planner.selectedSlotId===id;
      const r=id==="S00"?7.3:kind?5.7:4.9;
      if(selected)disc(x,z,r+1.8,"#ffcd5c66","#fff4b5",1);
      disc(x,z+.7,r+.5,"#0f1c19a8");
      disc(x,z,r,"#183933",kind?"#efc475":"#c6dda8",.8);
      const img=icons[kind];
      if(kind && img && img.complete && img.naturalWidth){
        ctx.save();ctx.clip();ctx.drawImage(img,x-r,z-r,2*r,2*r);ctx.restore();
      } else label(kind?cfg.BUILDINGS[kind].name[0]:"+",x,z+.2,6,"#ffebb3");
      if(b&&b.hp<=0)disc(x,z,r,"#290e0bd9","#b95b41",1);
      if(b&&b.level>1)label("★".repeat(b.level-1),x,z+r,3.6,"#ffdd77");
      health(b,r);
    }
    function actor(u,fill,r){
      if(!u||u.hp<=0)return;
      if(u.mark)disc(u.mark.x,u.mark.z,u.mark.radius,"#ef554944","#ff8262",.65);
      disc(u.x,u.z,r,u.hit>0?"#fff":fill,"#132623",.7);
      health(u,r);
    }
    function draw(){
      const s=S.App.getState(), b=s.battle, title=s.phase==="title", night=s.phase==="night";
      const w=container.clientWidth, h=container.clientHeight;
      if(!w||!h)return;
      const dpr=Math.min(devicePixelRatio||1,1.6,1500/Math.max(w,h));
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      }
      const t=top.getBoundingClientRect().bottom, a=bottom.getBoundingClientRect().top||h;
      const whole=title||view[5]>=100;
      scale=title?Math.max(w,h)/176:Math.min(w,Math.max(128,a-t))/(whole?188:Math.max(75,view[5]*1.75));
      ox=w*(title && w>h ? .66 : .5)-(whole?0:(follow?follow.x:view[0]))*scale;
      oy=(a+t)/2-(whole?0:(follow?follow.z:view[2]))*scale;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const bg=ctx.createRadialGradient(ox,oy,0,ox,oy,Math.max(w,h)*.72);
      bg.addColorStop(0,night?"#1d443f":"#41684e");bg.addColorStop(1,"#071b20");
      ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
      ctx.translate(ox,oy);ctx.scale(scale,scale);
      ground(night,title?null:cfg.WAVES[s.waveIndex-1]);
      slots.forEach(slot=>site(slot,s,title,night));
      if(b.field)disc(b.field.x,b.field.z,b.field.radius,"#78ecff33","#a9eeff",.6);
      for(const fx of b.fxRings){
        const p=fx.mesh.position;
        disc(p.x,p.z,fx.mesh.scale.x,null,"#"+fx.mat.color.getHexString(),.7);
      }
      if(night){
        b.allies.forEach(u=>actor(u,"#72f2d1",2.4));
        b.enemies.forEach(u=>actor(u,"#ff654b",u.maxHp>400?4:2.8));
        actor(b.hero,"#ffcf58",4.2);
        if(b.hero.hp>0)label("★",b.hero.x,b.hero.z+.2,5.8,"#723219");
        b.projectiles.forEach(p=>disc(p.x,p.z,1.15,"#fff7b4"));
      }
      frames++;
    }
    canvas.addEventListener("click",e=>{
      const r=canvas.getBoundingClientRect();
      let best=Math.max(18,scale*7), picked=null;
      slots.forEach(p=>{
        const d=Math.hypot(e.clientX-r.left-ox-p.x*scale,e.clientY-r.top-oy-p.z*scale);
        if(d<best){best=d;picked=p.id;}
      });
      if(picked)selectSlot(picked);
    });
    // Giữ nguyên trạng thái trận khi thay cách hiển thị.
    function noop(){}
    Object.assign(S.World,{
      renderFrame:draw, setCameraView(...v){view=v;follow=null;}, getCameraView:()=>view.slice(),
      setFollowTarget(p){follow=p;if(p)view=[p.x,0,p.z,0,0,65];},getCamYaw:()=>0,
      getBuildingMesh:()=>null, getUnitsGroup:()=>units, getVfxGroup:()=>effects,
      setBuildingMesh:noop,setSlotHighlight:noop,setWarningFlags:noop,
      setTimePhase:noop,setVisualPreset:noop,setAutoOrbit:noop,kickCamera:noop,
      setGraphicsTier:noop,setShadowsEnabled:noop,applyModelTier:noop,getGraphicsTier:()=>"map",
      getRenderStats:()=>({tier:"map",frame:frames,width:canvas.width,height:canvas.height})
    });
  };
})(window.SVKQ);
