import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const body=html.match(/\/\/ ===MODEL_START===([\s\S]*?)\/\/ ===MODEL_END===/);
assert(body,'preset generators should run without loading WebGL');
const models=runInNewContext(body[1]+'\nPARTICLE_MODELS;');
const legacy=['heart','rose','saturn','fireworks','earth','shanshui','epiphyllum'];

test('each legacy preset is finite, fills the budget and keeps its distinctive 3D silhouette',()=>{
  for(const n of [28000,45000]){
    for(const name of legacy){
      const {pos,col,layer}=models[name](n);
      assert.equal(pos.length,n*3,name);
      assert.equal(col.length,n*3,name);
      assert(pos.every(Number.isFinite) && col.every(Number.isFinite),name);
      assert(!layer||layer.length===n,name);
      for(let axis=0;axis<3;axis++){
        let min=Infinity,max=-Infinity;
        for(let i=axis;i<pos.length;i+=3){min=Math.min(min,pos[i]);max=Math.max(max,pos[i]);}
        assert(max-min>.22,name+' keeps volume on axis '+axis);
      }
    }
  }
});

test('the visual motifs have geometry behind them, not extra textures or presets',()=>{
  const N=28000,count=(a,id)=>a.reduce((n,i)=>n+(i===id),0);
  const sat=models.saturn(N);
  assert(count(sat.layer,11)>5000 && count(sat.layer,12)>1500);
  for(let i=0;i<N;i++) if(sat.layer[i]>=11){
    const p=sat.pos.subarray(i*3,i*3+3),rr=Math.hypot(...p);
    assert(rr<=1.925 || rr>=2.035,'solid Cassini gap');
  }
  const bursts=models.fireworks(N).layer;
  for(let id=4;id<=9;id++) assert(count(bursts,id)>2000,'independent firework group');
  const earth=models.earth(N).layer;
  for(const id of [20,21,22])assert(count(earth,id)>2000,'planet shell, clouds and atmosphere');
  const mountains=models.shanshui(N).layer;
  assert(count(mountains,30)>1500 && count(mountains,31)>500,'mist and thin falls');
  assert(count(models.epiphyllum(N).layer,40)>20000,'independent long white petals');
});
