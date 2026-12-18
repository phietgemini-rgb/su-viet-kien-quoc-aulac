from pathlib import Path
import ast,json,zipfile,re
def get(stem):return Path('../'+stem).read_text(encoding='utf-8-sig')
def save(file,s):Path(file).write_text(s,encoding='utf8')
z=zipfile.ZipFile(r'D:\MAA\SU_VIET_KIEN_QUOC_AULAC\INPUT\SU_VIET_KIEN_QUOC_AULAC\03_SOURCE_CODE\dot_v3_upgrade\SuViet_AuLac_dot_v3_1_source_QA.zip')
rt=z.read('qa/v31_runtime.py').decode('utf8')
snap=z.read('qa/snap.py').decode('utf8')
views=ast.literal_eval(re.search('(?m)^VIEWS=(.*)$',snap).group(1))
slots=dict(ast.literal_eval(re.search(r'pg.evaluate\(BUILD,(\[\[.*?\]\])\)',rt).group(1)))
assert len(slots)==7
print(views[1],slots)
save('js/data/dot.js','// Dot V3.1 · Toàn cảnh Kiến quốc ngày · qa/v31_runtime.py & qa/snap.py\nwindow.SVKQ.Dot = '+json.dumps({'slots':slots,'view':views[1],'palace':views[2],'north':views[4],'river':views[5]},indent=2)+';\n')
s=get('page1.html').replace('<script src="js/engine/campaign.js">','<script src="js/data/dot.js"></script>\n  <script src="js/engine/campaign.js">')
s=s.replace('<div id="modes"', '''<label class="layout-label">Mặt bằng
        <select id="layout"><option value="dot">Cổ Loa · Mẫu Dot</option><option value="empty">Tự xây từ điện chính</option></select></label>
      <div id="modes"''')
s=s.replace('>Toàn cảnh</option>','>Toàn cảnh Dot</option><option value="north">Cửa Bắc</option><option value="river">Bến sông</option>')
s=s.replace('Mỗi sao thêm thưởng 10 đồng.', 'Mỗi sao thêm thưởng 10 đồng. Có doanh trại thì dùng 1–4 để điều quân đến Bắc, Đông, Nam, Tây và 5 để về điện.')
s=s.replace('<progress id="victory-track"', '''<div id="rally" class="hidden"><button data-order="1">1 Bắc</button><button data-order="2">2 Đông</button><button data-order="3">3 Nam</button><button data-order="4">4 Tây</button><button data-order="5">5 Điện</button></div>
        <progress id="victory-track"''')
s=s.replace('Độ khó','Độ khó').replace('Tạm dừng (P)','Tạm dừng (P)').replace('và tăng tốc','và tăng tốc')
save('index.html',s)
s=get('camp1.js').replace('5 đợt · Xây thành từ đầu, đối đầu Triệu Đà ở đợt cuối.','5 đợt · Giữ các cửa thành, đối đầu Triệu Đà ở đợt cuối.')
s=s.replace('    if(record){','''    state.layout=record ? record.layout||'empty' : document.getElementById("layout")?.value||"dot";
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
    if(record){''').replace('version:4,mode:state.mode','version:4,layout:state.layout,mode:state.mode')
save('js/engine/campaign.js',s)
s=get('main1.js')
s=s[:s.index('    const village=')]+'    const village=window.SVKQ.Dot.slots;\n'+s[s.index('    Object.entries(village)'):]
s=s.replace('World.setCameraView(0,0,-12,.07,.94,115);','World.setCameraView(...window.SVKQ.Dot.view);').replace('    $("svkq-camera").value="";','    $("svkq-camera").value="overview";')
s=s.replace('    World.setAutoOrbit(false);\n    // Mô hình','    World.setVisualPreset("dawn",true);\n    World.setAutoOrbit(false);\n    // Mô hình')
s=s.replace('    state.battle.startWave(waveDef','    state.rally=0;\n    state.battle.startWave(waveDef')
s=s.replace('      else if(code==="KeyG"', '      else if(state.phase==="night"&&/^Digit[1-5]$/.test(code))cmd.rally(state,+code.slice(-1));\n      else if(code==="KeyG"')
s=s.replace('    World.renderFrame(dt);','    World.renderFrame(dt);\n    cmd.markers(state);')
s=s.replace('    if (cmd.blocked()) return;','    if (cmd.blocked()) {cmd.clearMarkers(); return;}')
s=s.replace('    $("btn-speed").textContent="1x";','    $("btn-speed").textContent="1x";\n    state.followHero=true;$("btn-follow-cam").classList.add("active");')
s=s.replace('    $("btn-skill-r")','    $("svkq-camera").addEventListener("change",e=>e.target.blur());\n    $("svkq-graphics").addEventListener("change",e=>e.target.blur());\n    $("btn-skill-r")')
s=s.replace('    $("retry").onclick','    $("retry").onclick')
save('js/main.js',s)
s=get('hud1.js').replace('if(cam.value==="citadel") world.setCameraView(0,2.5,0,.56,.42,38);\n        else world.setCameraView(0,0,-4,.45,.72,104);','''const dot=window.SVKQ.Dot;
        world.setCameraView(...({citadel:dot.palace,north:dot.north,river:dot.river}[cam.value]||dot.view));
        if(state.phase==="day"){
          state.planner.selectedSlotId=null;
          world.setSlotHighlight(null);
          window.SVKQ.App.refreshUI();
        }''')
save('js/ui/hud_controller.js',s)
s=get('cmd1.js').replace('    if(night){','''    $("rally").classList.toggle("hidden",!night||!b.allies.length);
    if(night){''').replace('sum[0]+lv.incomeRice||sum[0],sum[1]+lv.incomeBronze||sum[1],sum[2]+lv.incomeWood||sum[2]','sum[0]+(lv.incomeRice||0),sum[1]+(lv.incomeBronze||0),sum[2]+(lv.incomeWood||0)')
s=s.replace('    $("plan-close").onclick', '''    $("rally").onclick=e=>rally(s,+e.target.dataset.order);
    $("plan-close").onclick''')
s=s.replace('      const dead=','      for(const a of $("rally").children)a.classList.toggle("sent",+a.dataset.order===s.rally);\n      const dead=')
s=s.replace('  S.Command={bind,','''  const formations=[null,[0,-38],[38,0],[0,38],[-38,0],[0,-8]];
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
    S.HUD.showToast("Điều quân về "+["","cửa Bắc","cửa Đông","bến Nam","cửa Tây","điện chính"][f]+" sau khi giao chiến");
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
  }
  S.Command={rally,markers,clearMarkers,bind,''')
save('js/ui/command.js',s)
