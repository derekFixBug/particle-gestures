import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const source = index.match(/\/\/ ===HAND_POSE_START===([\s\S]*?)\/\/ ===HAND_POSE_END===/);
assert(source, 'Gesture helpers must be testable without a camera or a browser');
const { classifyHandPose, pointDeadZone } = runInNewContext(
  source[1] + '\n({classifyHandPose, pointDeadZone});'
);
const points = [
  [0,0,0],[-.31,.25,0],[-.52,.48,0],[-.52,.61,0],[-.50,.71,.02],
  [-.31,.83,0],[-.37,1.11,0],[-.40,1.34,0],[-.42,1.53,-.02],
  [-.06,.97,0],[-.06,1.21,0],[-.05,1.10,.22],[-.05,.86,.25],
  [.19,.91,0],[.2,1.10,0],[.20,.97,.22],[.20,.80,.24],
  [.41,.81,0],[.45,1.00,0],[.45,.87,.18],[.44,.74,.21]
];
const pose = (...changes) => {
  const L = points.map(([x,y,z])=>({x,y,z}));
  for (const [i,x,y,z] of changes) L[i] = {x,y,z};
  return L;
};
const transforms = a => ([x,y,z]) => ({x:x*Math.cos(a)-z*Math.sin(a),y,z:x*Math.sin(a)+z*Math.cos(a)});

test('loose thumb, straight index and relaxed bent index rotate', () => {
  assert.equal(classifyHandPose(pose()),'point');
  const bent = pose([7,-.53,1.25,.14],[8,-.78,1.29,.25]);
  assert.equal(classifyHandPose(bent),'point');
  // Turn away from the camera and scale/translate: a projection would shorten the index.
  const yaw = transforms(1.38);
  const moved = bent.map(({x,y,z})=>yaw([x*.48+2,y*.48-1,z*.48+.8]));
  assert.equal(classifyHandPose(moved),'point');
});

test('pinch releases rotation, even when a rotation is already active', () => {
  for (const hold of [false,true]) {
    const touch = pose([4,-.41,1.50,.02]);
    assert.equal(classifyHandPose(touch,hold),'pinch');
  }
  const overlapOnly = pose([4,-.41,1.50,.40]);
  assert.equal(classifyHandPose(overlapOnly),'point','screen overlap alone is not a pinch');
});

test('closed fist, thumbs-up, V and open palm do not latch into rotation', () => {
  const closed = pose([6,-.33,1.04,0],[7,-.33,.91,.20],[8,-.31,.75,.29]);
  const thumbOnly = pose([6,-.33,1.04,0],[7,-.35,.97,.16],[8,-.34,.89,.26],[4,-.67,1.19,0]);
  const victory = pose([10,.01,1.31,.01],[11,.09,1.55,.02],[12,.13,1.75,.03]);
  const open = victory.map(p=>({...p}));
  open[14]={x:.22,y:1.19,z:0}; open[15]={x:.25,y:1.42,z:0}; open[16]={x:.28,y:1.57,z:0};
  open[18]={x:.48,y:1.08,z:0}; open[19]={x:.56,y:1.28,z:0}; open[20]={x:.62,y:1.43,z:0};
  assert.equal(classifyHandPose(closed),'fist');
  for(const candidate of [closed,thumbOnly,victory,open]) for(const retain of [false,true]){
    assert.notEqual(classifyHandPose(candidate,retain),'point');
  }
});

test('small movements can clear the dead zone without passing stationary jitter', () => {
  assert(pointDeadZone(.10)>.001);
  assert(pointDeadZone(.10)<.004);
  assert(pointDeadZone(.055)<pointDeadZone(.22));
  assert.equal(pointDeadZone(0),.0018);
  assert.equal(pointDeadZone(.8),.0042);
});
