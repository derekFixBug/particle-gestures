import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const factory = html.match(/\/\/ ===MODEL_START===([\s\S]*?)\/\/ ===MODEL_END===/);
assert(factory, 'Particle generator should run independently of WebGL');
const models = runInNewContext(factory[1] + '\nPARTICLE_MODELS;');

test('both quality levels keep a white-gold shell and two separate dust bands', () => {
  for (const n of [28000, 45000]) {
    const {pos,col,layer} = models.accretion(n);
    assert.equal(pos.length, n*3);
    assert.equal(col.length, n*3);
    assert.equal(layer.length, n);
    assert(pos.every(Number.isFinite) && col.every(Number.isFinite));
    const lim = new Map();
    for(let i=0;i<n;i++){
      const type = layer[i], [x,y,z] = pos.subarray(i*3,i*3+3);
      const radius = type < 0 ? Math.hypot(x,y) : Math.hypot(x,y,z);
      if(!lim.has(type)) lim.set(type,{min:Infinity,max:0,n:0});
      const a = lim.get(type);
      a.min = Math.min(a.min,radius);
      a.max = Math.max(a.max,radius);
      a.n++;
    }
    const [outer,inner,shell,core] = [-2,-1,1,2].map(id=>lim.get(id));
    assert.equal(lim.size,4);
    assert(inner.min - shell.max >= .25, 'dark separation between the shell and the inner disk');
    assert(outer.min - inner.max >= .07, 'dark seam between inner and outer dust bands');
    assert(inner.n > outer.n, 'the inner band is denser');
    assert(core.max < shell.min*.13 && core.n >= 100, 'a compact core remains visible');
  }
});

test('new disk does not replace one of the seven existing presets', () => {
  assert.deepEqual(Object.keys(models), ['heart','rose','saturn','fireworks','earth','shanshui','epiphyllum','accretion']);
});
