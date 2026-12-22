(function () {
  "use strict";
  var S=window.SVKQ=window.SVKQ||{};
  var models={high:Object.create(null),lite:Object.create(null)};
  var pending={high:null,lite:null}, errors={high:[],lite:[]}, data=null, current="high";
  // Assets stay local. Do not prime the full pack when reopening in Light mode.
  function keyForTier(tier){return tier==="low"?"lite":"high";}
  function entries(kind){return kind==="lite"?(data.lite_models||{}):(data.models||{});}
  function enhance(root,tier){
    root.traverse(function(o){
      if(!o.isMesh)return;
      o.castShadow=tier!=="lite";o.receiveShadow=true;
      (Array.isArray(o.material)?o.material:[o.material]).forEach(function(m){
        if(!m)return;
        m.envMapIntensity=1.25;
        if(m.map)m.map.encoding=THREE.sRGBEncoding;
        if(m.emissiveMap)m.emissiveMap.encoding=THREE.sRGBEncoding;
        m.needsUpdate=true;
      });
    });
  }
  function ensure(tier,progress) {
    if(S.mapMode || (S.mobile && tier!=="low"))return Promise.resolve(false);
    var kind=keyForTier(tier);
    if(!data)return Promise.resolve(false);
    var paths=entries(kind), keys=Object.keys(paths);
    if(!keys.length || (kind==="lite"&&keys.length!==Object.keys(entries("high")).length))return Promise.resolve(false);
    if(keys.every(function(k){return !!models[kind][k];}))return Promise.resolve(true);
    if(pending[kind])return pending[kind];
    errors[kind]=[];
    var loader=new THREE.GLTFLoader(), draco=null;
    if(typeof THREE.DRACOLoader==="function"){
      draco=new THREE.DRACOLoader();draco.setDecoderPath("vendor/draco/");loader.setDRACOLoader(draco);
    }
    var queue=keys.filter(function(k){return !models[kind][k];});
    var total=queue.length, count=0;
    function next(){
      if(!queue.length || S.mapMode || (S.mobile && errors[kind].length))return;
      var k=queue.shift();
      return new Promise(function(done){
        function fail(){errors[kind].push(k);done();}
        loader.load(paths[k],function(res){
          if(S.mapMode || !res||!res.scene)return fail();
          enhance(res.scene,kind);models[kind][k]=res.scene;done();
        },undefined,fail);
      }).then(function(){
        count++;
        if(progress && !S.mapMode)progress(count,total);
        return next();
      });
    }
    var jobs=Array.from({length:S.mobile?Math.min(3,total):total},next);
    pending[kind]=Promise.all(jobs).then(function(){
      if(draco)draco.dispose(); pending[kind]=null;
      return errors[kind].length===0;
    });
    return pending[kind];
  }
  function init(tier,progress){
    if(S.mobile)tier="low";
    var wanted=tier==="high"||tier==="medium"||tier==="low"?tier:"high";
    return fetch("assets/manifest.json").then(function(r){
      if(!r.ok)throw new Error("Manifest HTTP "+r.status);
      return r.json();
    }).then(function(item){
      data=item;
      return ensure(wanted,progress).then(function(ok){
        if(ok){current=wanted;return data;}
        if(S.mobile)throw new Error("Thiếu mô hình nhẹ");
        current="high";
        return ensure("high").then(function(){return data;});
      });
    }).catch(function(e){
      if(S.mobile)throw e;
      data={models:{},lite_models:{}};current="high";return data;
    });
  }
  function turret(root){
    if(root.getObjectByName("turret"))return;
    var match=null;
    root.traverse(function(o){if(!match&&/^turret(?:[._]?\d+)?$/i.test(o.name||""))match=o;});
    if(match)match.name="turret";
  }
  function newChild(desc,kind){
    var pack=models[kind],direct=desc.level&&pack[desc.key+"_l"+desc.level];
    var source=direct||pack[desc.key];
    if(!source)return null;
    if(desc.level&&!direct)source=source.getObjectByName("Level_"+desc.level)||source;
    var o=source.clone(true);o.position.set(0,0,0);
    if(desc.type==="tower")turret(o);
    return o;
  }
  function updateVariant(root,tier){
    var info=root.userData.svkqVariant, kind=keyForTier(tier);
    if(!info||info.kind===kind)return true;
    var child=newChild(info,kind);
    if(!child)return false;
    var old=root.children[0], from=old&&old.getObjectByName("turret"), to=child.getObjectByName("turret");
    if(from&&to)to.quaternion.copy(from.quaternion);
    if(old)root.remove(old);
    root.add(child);
    info.kind=kind;
    return true;
  }
  function wrap(desc, fallback){
    var g=new THREE.Group();
    if(S.mapMode)return g;
    desc.kind="";g.userData.svkqVariant=desc;
    if(!updateVariant(g,current)&&fallback){g.add(fallback());desc.kind="fallback";}
    return g;
  }
  S.AssetLoader={
    init:init,ensureTier:ensure,updateVariant:updateVariant,getTier:function(){return current;},
    setTier:function(tier){if(!["high","medium","low"].includes(tier))return false;current=tier;return true;},
    getLoadReport:function(){
      var kind=keyForTier(current);
      return {active:kind,expected:Object.keys(data&&data.models||{}),loaded:Object.keys(models[kind]).sort(),
        failures:errors[kind].slice(),cache:{high:Object.keys(models.high).length,lite:Object.keys(models.lite).length}};
    },
    createBuildingMesh:function(type,level){
      return wrap({key:"bld_"+type,type:type,level:level},function(){return S.ProceduralAssets.buildBuilding(type,level);});
    },
    createHeroMesh:function(){
      return wrap({key:"char_hero_an_duong_vuong"},function(){return S.ProceduralAssets.buildHeroAnDuongVuong();});
    },
    createUnitMesh:function(type,isEnemy){
      return wrap({key:(isEnemy?"enemy_":"unit_aulac_")+type},function(){return S.ProceduralAssets.buildUnit(type,isEnemy);});
    },
    createEnvironmentMesh:function(key){
      if(!models[keyForTier(current)][key])return null;
      return wrap({key:key});
    }
  };
})();
