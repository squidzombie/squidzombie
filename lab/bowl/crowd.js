// Human bowling: the crowd. This is IM HIT's dummy (demo/sim.js in the IMHIT repo: the ragdoll, the
// balance, the wounds, the bones) changed in one way: any number of them share a world, so they can be
// knocked into each other. No rendering in this file, so it also runs in Node.
//
// World: Y up. The lane is a deck whose top is at y = 0, running along X. You stand at the -X end; the
// crowd faces you. Off the deck, at the far end and down both sides, it is a drop.
//
// How a dummy stays up: it is a fully simulated ragdoll, plus a hidden assist that carries its weight
// while its feet are under it. The assist does not hold it in place. An inverted-pendulum term pushes
// the hips away from the supporting foot, exactly as a real body tips, so the only way to stay up is to
// put a foot where the body is falling. Wounds make that foot placement late, short and sloppy.

const D = Math.PI / 180, G = 9.81;
const L_STATIC = 0, L_MOVING = 1;

export const LANE = { x0: -17, x1: 5.6, half: 3.1, drop: 4, pit: 3.6 };
// Height of the walkable surface under a point. The stepping controller uses it to know where the
// ground is, and to notice when a foot has come down over an edge.
export function groundY(x, z) { return x >= LANE.x0 && x <= LANE.x1 && Math.abs(z) <= LANE.half ? 0 : -LANE.drop; }

// Centres are relative to the feet, all capsules upright at rest.
// joint: st = swing-twist (ball with cone limit), hinge = elbow / knee.
export const PARTS = [
  { name: 'pelvis', zone: 'gut',   parent: -1, c: [0, 1.00, 0],     hh: 0.05, r: 0.125, mass: 11 },
  { name: 'chest',  zone: 'chest', parent: 0,  c: [0, 1.32, 0],     hh: 0.10, r: 0.145, mass: 24, j: [0, 1.13, 0],     type: 'st', twist: [0, 1, 0],  cone: 32, tw: 25 },
  { name: 'head',   zone: 'head',  parent: 1,  c: [0, 1.69, 0],     hh: 0.03, r: 0.10,  mass: 5,  j: [0, 1.56, 0],     type: 'st', twist: [0, 1, 0],  cone: 42, tw: 45 },
  { name: 'uarm_l', zone: 'arm',   parent: 1,  c: [0, 1.31, 0.24],  hh: 0.11, r: 0.045, mass: 2,  j: [0, 1.46, 0.24],  type: 'st', twist: [0, -1, 0], cone: 100, tw: 50, side: 1 },
  { name: 'larm_l', zone: 'arm',   parent: 3,  c: [0, 1.01, 0.24],  hh: 0.11, r: 0.04,  mass: 1.6, j: [0, 1.16, 0.24], type: 'hinge', min: -145, max: 0, side: 1 },
  { name: 'uarm_r', zone: 'arm',   parent: 1,  c: [0, 1.31, -0.24], hh: 0.11, r: 0.045, mass: 2,  j: [0, 1.46, -0.24], type: 'st', twist: [0, -1, 0], cone: 100, tw: 50, side: -1 },
  { name: 'larm_r', zone: 'arm',   parent: 5,  c: [0, 1.01, -0.24], hh: 0.11, r: 0.04,  mass: 1.6, j: [0, 1.16, -0.24], type: 'hinge', min: -145, max: 0, side: -1 },
  { name: 'uleg_l', zone: 'thigh', parent: 0,  c: [0, 0.70, 0.10],  hh: 0.15, r: 0.07,  mass: 9,  j: [0, 0.92, 0.10],  type: 'st', twist: [0, -1, 0], cone: 75, tw: 25, side: 1 },
  { name: 'lleg_l', zone: 'shin',  parent: 7,  c: [0, 0.26, 0.10],  hh: 0.15, r: 0.055, mass: 5,  j: [0, 0.48, 0.10],  type: 'hinge', min: 0, max: 145, side: 1 },
  { name: 'uleg_r', zone: 'thigh', parent: 0,  c: [0, 0.70, -0.10], hh: 0.15, r: 0.07,  mass: 9,  j: [0, 0.92, -0.10], type: 'st', twist: [0, -1, 0], cone: 75, tw: 25, side: -1 },
  { name: 'lleg_r', zone: 'shin',  parent: 9,  c: [0, 0.26, -0.10], hh: 0.15, r: 0.055, mass: 5,  j: [0, 0.48, -0.10], type: 'hinge', min: 0, max: 145, side: -1 },
];
const IDX = Object.fromEntries(PARTS.map((p, i) => [p.name, i]));
const L1 = 0.44, L2 = 0.425;          // thigh, shin (knee to sole)
const HIP_Y = -0.08, HIP_Z = 0.10;    // hip joint relative to the pelvis centre
const SOLE = 0.205;                   // shin centre to sole
const TUNE = { stretch: 1, over0: 0.05, over1: 0, kv: 1.5, kp: 0.7, foot1: 0.09, foot2: 0.13, thr: 0.115, tscale: 0.8, land: 0.8, swingK: 3200, swingMax: 900, clear: 0.1, bulge: 0.02, yawK: 120, yawD: 18, yawMax: 35, swingHip: 0.3, trunkK: 1400, trunkD: 126, hipMax: 400, aimUntil: 0.85, landAt: 1.25, firstAim: 0.32, brace: 0 };
const HIP_TIP = 30 * Math.PI / 180, HIP_SIGN = -1;
const LEG_REACH = 0.85;                // hip to sole with the knee all but straight
const KNEEL_CARRY = 0.35;              // share of his weight the assist takes while he is on his knees
const H_STAND = 0.915;                // pelvis height when standing with soft knees

// impulse in N·s. A real 9 mm round carries about 3; games exaggerate, and so do we.
export const TOOLS = {
  poke:    { label: 'Poke',    kind: 'blunt',     impulse: 39,  stun: 0.03, bleed: 0 }, // 39: the least that makes him take a step every time
  shove:   { label: 'Shove',   kind: 'blunt',     impulse: 75,  stun: 0.12, bleed: 0 },
  bat:     { label: 'Bat',     kind: 'blunt',     impulse: 130, stun: 0.55, bleed: 0.35, blow: 6.3 }, // blow: how hard it is on the bone under it
  pistol:  { label: 'Pistol',  kind: 'ballistic', impulse: 30,  stun: 0.22, bleed: 1 },
  shotgun: { label: 'Shotgun', kind: 'ballistic', impulse: 115, stun: 0.5,  bleed: 2.1 },
  ram:     { label: 'Ram',     kind: 'blunt',     impulse: 400, stun: 0.9,  bleed: 0.5 },
};
// What it takes to bruise, break and shatter each bone, as the speed (m/s) the part is stopped from.
// 0 means it cannot go that far. Set against measured landings: a fall in the yard stops parts from
// 2 to 5 m/s, the stairs from 2.5 to 9, the window up to 12.
export const BONES = {
  skull: [3.6, 6.4, 8.6], nose: [2.7, 4.0, 0], jaw: [3.4, 5.4, 7.8], neck: [4.6, 7.4, 0],
  collarbone: [3.2, 5.0, 7.5], ribs: [2.9, 4.8, 7.2], spine: [4.2, 7.6, 0], pelvis: [3.2, 5.6, 8.0],
  humerus: [3.4, 5.4, 8.0], forearm: [3.2, 5.0, 7.5], wrist: [2.9, 4.4, 6.5],
  femur: [3.8, 6.4, 8.6], kneecap: [3.0, 4.8, 7.0], tibia: [3.4, 5.4, 7.8], ankle: [3.0, 4.6, 6.8],
};
const LANDING_PAY = 1.2;               // was 2 before bones paid for themselves
export const BONE_PAY = [0, 5, 30, 80]; // nothing, bruised, broken, shattered
const LIMB_BONES = new Set(['femur', 'tibia', 'kneecap', 'ankle', 'humerus', 'forearm', 'wrist']);
// Blood lost per second from one pistol wound, as a share of the total, and how much it can drain
// before it clots. Neck and thigh are the arterial ones.
const BLEED = { neck: 11, chest: 5, gut: 4, thigh: 6, shin: 2.4, arm: 2, head: 8 };
const CLOT = { neck: 999, chest: 999, gut: 999, thigh: 999, shin: 26, arm: 22, head: 999 };

// ---- small vector / quaternion helpers on plain arrays -------------------------------
function quatAxis(ax, ay, az, ang) { const s = Math.sin(ang / 2); return [ax * s, ay * s, az * s, Math.cos(ang / 2)]; }
function quatMul(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}
function rot(q, v, out) { // rotate v by quaternion q
  const x = q[0], y = q[1], z = q[2], w = q[3];
  const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  out[0] = v[0] + w * tx + (y * tz - z * ty);
  out[1] = v[1] + w * ty + (z * tx - x * tz);
  out[2] = v[2] + w * tz + (x * ty - y * tx);
  return out;
}
const conj = (q) => [-q[0], -q[1], -q[2], q[3]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function capLen(x, z, max) { const l = Math.hypot(x, z); return l > max ? [x * max / l, z * max / l] : [x, z]; }
function rng(seed) { // mulberry32
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function createWorld(Jolt) {
  // ---- world ----------------------------------------------------------------
  const js = new Jolt.JoltSettings();
  const pair = new Jolt.ObjectLayerPairFilterTable(2);
  pair.EnableCollision(L_STATIC, L_MOVING);
  pair.EnableCollision(L_MOVING, L_MOVING);
  const bp = new Jolt.BroadPhaseLayerInterfaceTable(2, 2);
  bp.MapObjectToBroadPhaseLayer(L_STATIC, new Jolt.BroadPhaseLayer(0));
  bp.MapObjectToBroadPhaseLayer(L_MOVING, new Jolt.BroadPhaseLayer(1));
  js.mObjectLayerPairFilter = pair;
  js.mBroadPhaseLayerInterface = bp;
  js.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pair, 2);
  const jolt = new Jolt.JoltInterface(js);
  const sys = jolt.GetPhysicsSystem();
  const bi = sys.GetBodyInterface();
  const ident = new Jolt.Quat(0, 0, 0, 1);
  // Reused scratch objects: anything made with `new Jolt.X` lives on the WASM heap until destroyed.
  const tv = new Jolt.Vec3(0, 0, 0), tr = new Jolt.RVec3(0, 0, 0), tq = new Jolt.Quat(0, 0, 0, 1);

  const statics = []; // { c, h, kind } boxes, for the renderer too
  function addStatic(kind, min, max, friction = 0.85) {
    const c = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    const h = [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2];
    const bs = new Jolt.BodyCreationSettings(new Jolt.BoxShape(new Jolt.Vec3(h[0], h[1], h[2]), Math.min(0.02, h[0] * 0.5, h[1] * 0.5, h[2] * 0.5)),
      new Jolt.RVec3(c[0], c[1], c[2]), ident, Jolt.EMotionType_Static, L_STATIC);
    bs.mFriction = friction;
    bs.mRestitution = 0.03;
    bi.AddBody(bi.CreateBody(bs).GetID(), Jolt.EActivation_DontActivate);
    if (kind) statics.push({ c, h, kind });
  }
  addStatic(null, [-60, -LANE.drop - 1, -40], [60, -LANE.drop, 40]);                       // the ground, a long way down
  addStatic('deck', [LANE.x0, -LANE.drop, -LANE.half], [LANE.x1, 0, LANE.half], 0.85);
  addStatic('wall', [LANE.x1 + LANE.pit, -LANE.drop, -9], [LANE.x1 + LANE.pit + 0.6, 3.2, 9]);                // what stops the ball, past the pit

  // ---- ragdoll --------------------------------------------------------------
  const skel = new Jolt.Skeleton();
  for (const p of PARTS) skel.AddJoint(new Jolt.JPHString(p.name, p.name.length), p.parent);
  const rs = new Jolt.RagdollSettings();
  rs.mSkeleton = skel;
  rs.mParts.resize(PARTS.length);
  PARTS.forEach((p, i) => {
    const part = rs.mParts.at(i);
    part.SetShape(new Jolt.CapsuleShape(p.hh, p.r));
    part.mPosition = new Jolt.RVec3(p.c[0], p.c[1], p.c[2]);
    part.mRotation = ident;
    part.mMotionType = Jolt.EMotionType_Dynamic;
    part.mMotionQuality = Jolt.EMotionQuality_LinearCast;
    part.mObjectLayer = L_MOVING;
    part.mFriction = 0.7;
    part.mRestitution = 0.05;
    part.mAngularDamping = 0.3;
    part.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia;
    part.mMassPropertiesOverride.mMass = p.mass;
    p.strength = p.mass * 26; // N·m the joint can exert at full tone
    if (p.parent < 0) return;
    if (p.type === 'st') {
      const cs = new Jolt.SwingTwistConstraintSettings();
      cs.mSpace = Jolt.EConstraintSpace_WorldSpace;
      cs.mPosition1 = cs.mPosition2 = new Jolt.RVec3(p.j[0], p.j[1], p.j[2]);
      cs.mTwistAxis1 = cs.mTwistAxis2 = new Jolt.Vec3(p.twist[0], p.twist[1], p.twist[2]);
      cs.mPlaneAxis1 = cs.mPlaneAxis2 = new Jolt.Vec3(1, 0, 0);
      if (p.zone === 'thigh') {
        // A hip bends a long way forward and hardly at all backward. The joint's cone of movement is the same
        // in every direction, so on the hip's side it is tipped forward: the leg hangs HIP_TIP behind its centre.
        cs.mTwistAxis1 = new Jolt.Vec3(-Math.sin(HIP_TIP), -Math.cos(HIP_TIP), 0);
        cs.mPlaneAxis1 = new Jolt.Vec3(Math.cos(HIP_TIP), -Math.sin(HIP_TIP), 0);
      }
      cs.mNormalHalfConeAngle = cs.mPlaneHalfConeAngle = p.cone * D;
      cs.mTwistMinAngle = -p.tw * D;
      cs.mTwistMaxAngle = p.tw * D;
      cs.mMaxFrictionTorque = p.mass * 0.4;
      for (const m of [cs.mSwingMotorSettings, cs.mTwistMotorSettings]) {
        m.mSpringSettings.mFrequency = 8;
        m.mSpringSettings.mDamping = 1;
        m.mMinTorqueLimit = -p.strength;
        m.mMaxTorqueLimit = p.strength;
      }
      part.mToParent = cs;
    } else {
      const hs = new Jolt.HingeConstraintSettings();
      hs.mSpace = Jolt.EConstraintSpace_WorldSpace;
      hs.mPoint1 = hs.mPoint2 = new Jolt.RVec3(p.j[0], p.j[1], p.j[2]);
      hs.mHingeAxis1 = hs.mHingeAxis2 = new Jolt.Vec3(0, 0, 1);
      hs.mNormalAxis1 = hs.mNormalAxis2 = new Jolt.Vec3(1, 0, 0);
      hs.mLimitsMin = p.min * D;
      hs.mLimitsMax = p.max * D;
      hs.mMaxFrictionTorque = p.mass * 0.4;
      hs.mMotorSettings.mSpringSettings.mFrequency = 8;
      hs.mMotorSettings.mSpringSettings.mDamping = 1;
      hs.mMotorSettings.mMinTorqueLimit = -p.strength;
      hs.mMotorSettings.mMaxTorqueLimit = p.strength;
      part.mToParent = hs;
    }
  });
  // Not calling rs.Stabilize(): it evens out parent/child mass ratios, which here turned each arm into
  // 13 kg and the chest into 9. Real proportions matter more to how a stagger reads.
  let MASS = 0;
  const mass = PARTS.map((p) => { MASS += p.mass; return p.mass; });
  rs.DisableParentChildCollisions();
  // One leg does not collide with the other. Nothing pins his feet any more, so a shin catching the other
  // shin as it swings past would trip him on nothing; a moment's overlap between two capsules costs far less.
  {
    const gf = Jolt.castObject(rs.mParts.at(0).mCollisionGroup.GetGroupFilter(), Jolt.GroupFilterTable);
    for (const a of [IDX.uleg_l, IDX.lleg_l]) for (const b of [IDX.uleg_r, IDX.lleg_r]) gf.DisableCollision(a, b);
  }
  rs.CalculateBodyIndexToConstraintIndex();

  // ---- one dummy --------------------------------------------------------------
  const dummies = [];
  function addDummy(start) {
    const index = dummies.length;
    const rag = rs.CreateRagdoll(index + 1, 0, sys);      // a group of his own: he collides with everybody but himself
    rag.AddToPhysicsSystem(Jolt.EActivation_Activate);
    let present = true;
    // GetBodyID returns a shared temporary; copy each ID before asking for the next.
    const ids = PARTS.map((_, i) => new Jolt.BodyID(rag.GetBodyID(i).GetIndexAndSequenceNumber()));
    const joints = PARTS.map((p, i) => {
      if (p.parent < 0) return null;
      const c = rag.GetConstraint(i - 1);
      return p.type === 'st' ? Jolt.castObject(c, Jolt.SwingTwistConstraint) : Jolt.castObject(c, Jolt.HingeConstraint);
    });

    // ---- body access ----------------------------------------------------------
    const n = PARTS.length;
    const getP = (i, o) => { const p = bi.GetPosition(ids[i]); o[0] = p.GetX(); o[1] = p.GetY(); o[2] = p.GetZ(); return o; };
    const getV = (i, o) => { const p = bi.GetLinearVelocity(ids[i]); o[0] = p.GetX(); o[1] = p.GetY(); o[2] = p.GetZ(); return o; };
    const getQ = (i, o) => { const q = bi.GetRotation(ids[i]); o[0] = q.GetX(); o[1] = q.GetY(); o[2] = q.GetZ(); o[3] = q.GetW(); return o; };
    const getW = (i, o) => { const p = bi.GetAngularVelocity(ids[i]); o[0] = p.GetX(); o[1] = p.GetY(); o[2] = p.GetZ(); return o; };
    const pos = (i) => getP(i, [0, 0, 0]);
    const getP_id = (id, o) => { const p = bi.GetPosition(id); o[0] = p.GetX(); o[1] = p.GetY(); o[2] = p.GetZ(); return o; };
    const getQ_id = (id, o) => { const q = bi.GetRotation(id); o[0] = q.GetX(); o[1] = q.GetY(); o[2] = q.GetZ(); o[3] = q.GetW(); return o; };
    function force(i, fx, fy, fz, at) {
      tv.Set(fx, fy, fz);
      if (at) { tr.Set(at[0], at[1], at[2]); bi.AddForce(ids[i], tv, tr, Jolt.EActivation_Activate); }
      else bi.AddForce(ids[i], tv, Jolt.EActivation_Activate);
    }
    function impulse(i, x, y, z, at) {
      tv.Set(x, y, z);
      if (at) { tr.Set(at[0], at[1], at[2]); bi.AddImpulse(ids[i], tv, tr); } else bi.AddImpulse(ids[i], tv);
    }

    // ---- muscles --------------------------------------------------------------
    const tone = new Float32Array(n).fill(1);      // strength of the joint above each part, 0..1
    const limp = new Float32Array(n);              // 0..1 knocked out by a direct hit
    const applied = new Float32Array(n).fill(-1);
    const vPrev = new Float32Array(n * 3);
    const cooldown = new Float32Array(n);
    const HIP_BACK = quatAxis(0, 1, 0, HIP_SIGN * HIP_TIP);   // undoes the tip above, so poses are still given from a leg hanging straight
    function setTarget(i, q) {
      if (PARTS[i].zone === 'thigh') q = quatMul(HIP_BACK, q);
      tq.Set(q[0], q[1], q[2], q[3]); joints[i].SetTargetOrientationCS(tq);
    }
    // Swing-twist constraint space: X runs along the bone; +Y swings a limb forward, Z swings it sideways.
    const ARM_ROLL = 1; // sign found by test: positive rolls the forearm across the body
    const armQ = (fwd, inward, side, roll = 0) => quatMul(quatMul(quatAxis(0, 1, 0, fwd), quatAxis(0, 0, 1, inward * side)), quatAxis(1, 0, 0, roll * side * ARM_ROLL));
    function applyTone() {
      for (let i = 1; i < n; i++) {
        const t = tone[i] * (1 - limp[i]);
        if (Math.abs(t - applied[i]) < 0.02 && !(t === 0 && applied[i] !== 0)) continue;
        applied[i] = t;
        const p = PARTS[i], j = joints[i];
        const on = t > 0.02 ? Jolt.EMotorState_Position : Jolt.EMotorState_Off;
        const lim = p.strength * t, hz = 2.5 + 5.5 * t;
        if (p.type === 'st') {
          for (const m of [j.GetSwingMotorSettings(), j.GetTwistMotorSettings()]) {
            m.mMinTorqueLimit = -lim; m.mMaxTorqueLimit = lim; m.mSpringSettings.mFrequency = hz;
          }
          j.SetSwingMotorState(on); j.SetTwistMotorState(on);
        } else {
          const m = j.GetMotorSettings();
          m.mMinTorqueLimit = -lim; m.mMaxTorqueLimit = lim; m.mSpringSettings.mFrequency = hz;
          j.SetMotorState(on);
        }
      }
    }

    // ---- state ------------------------------------------------------------------
    const state = {};
    const wounds = [];                 // { part, zone, rate, left, arterial, at:[local xyz] }
    const feet = [
      { shin: IDX.lleg_l, thigh: IDX.uleg_l, side: 1, p: [0, 0, 0], planted: [0, 0], swing: false, t: 0, T: 0.3, from: [0, 0, 0], to: [0, 0], lift: 0.1, hurt: 0, ik: [0, 0, 0], k: [0, 0, 0], gap: 0, kgap: 0, spot: [0, 0], under: false, c: [0, 0, 0], u: [0, 1, 0], on: false, cap: 0, Fv: 0 },
      { shin: IDX.lleg_r, thigh: IDX.uleg_r, side: -1, p: [0, 0, 0], planted: [0, 0], swing: false, t: 0, T: 0.3, from: [0, 0, 0], to: [0, 0], lift: 0.1, hurt: 0, ik: [0, 0, 0], k: [0, 0, 0], gap: 0, kgap: 0, spot: [0, 0], under: false, c: [0, 0, 0], u: [0, 1, 0], on: false, cap: 0, Fv: 0 },
    ];
    const ctl = {};
    let rand = rng(1), takeNo = 0;
      const level = { start };
    const events = [], pending = [];

    function reset() {
      PARTS.forEach((p, i) => {
        tr.Set(level.start[0] + p.c[0], level.start[1] + p.c[1] - 0.03, level.start[2] + p.c[2]);
        bi.SetPositionAndRotation(ids[i], tr, ident, Jolt.EActivation_Activate);
        tv.Set(0, 0, 0);
        bi.SetLinearAndAngularVelocity(ids[i], tv, tv);
      });
      tone.fill(1); limp.fill(0); applied.fill(-1); vPrev.fill(0); cooldown.fill(0);
      wounds.length = 0;
      rand = rng(1234 + 977 * index + 77 * takeNo++);
      Object.assign(state, {
        time: 0, clock: 0, hits: 0, alive: true, ko: false, blood: 100, bleed: 0, stun: 0, strength: 1,
        mode: 'balance',                       // balance | kneel | fall | down
        steps: 0, kneels: 0, onFeet: 0, stumbled: 0, impacts: 0, damage: 0, diedAt: -1, downAt: -1,
        restTimer: 0, wrap: 0, done: false, outcome: '', spent: false, getups: 0, fallHits: 0, airHits: 0, glass: 0, lowest: level.start[1] + 0.93, drop: 0,
        bones: {}, paralysed: false, cantRise: false, touched: false, crashes: 0, rest: '',   // bones: name -> 1 bruised, 2 broken, 3 shattered
      });
      Object.assign(ctl, {
        support: 1, hT: level.start[1] + H_STAND, hx: -1, hz: 0,           // facing
        stepCool: 0, lastFoot: -1, buckle: 0, buckleDip: 0, kneelT: 0, kneelMax: 3,
        reel: [0, 0], reelT: 0, walk: [0, 0], fleeAt: 1e9, fleeDir: [1, 0], flinch: 0, lookDown: 0,
        clutch: null, clutchEnd: 0, clutchArm: 0, phase: [rand() * 6.28, rand() * 6.28, rand() * 6.28, rand() * 6.28],
        lastCom: [level.start[0], level.start[2]], settle: 0, fallT: 0, legWound: 0, offT: 0, grip: 1, airT: 0, legT: 0, load: 0, buckleLeg: 0, upT: 0, rollSide: 1, rollT: 0, chT: 0, gettingUp: false, upStage: 1, upFoot: 0, stageT: 0, baseT: 0, lostT: 0, prone: false, flops: 0, fight: 0, fallDir: [0, 0], lead: 0,
        riseAt: 0, riseT: 0, riseTries: 0, riseFrom: 0, riseFail: 9,
      });
      for (const f of feet) { f.swing = false; f.hurt = 0; f.broken = 0; f.kneeDown = false; f.planted = [level.start[0], level.start[2] + f.side * HIP_Z]; f.t = 0; }
      applyTone();
    }

    // ---- wounds ---------------------------------------------------------------
    function die(cause) {
      if (!state.alive) return;
      state.alive = false;
      state.diedAt = state.time;
      state.outcome = cause;
      pending.push({ type: 'dead', cause, pos: pos(IDX.head), time: state.time });
    }
    function knockOut() {
      if (state.ko || !state.alive) return;
      state.ko = true;
      pending.push({ type: 'out', pos: pos(IDX.head) });
    }

    // ---- bones ---------------------------------------------------------------
    // Which bones a blow to this part lands on. `d` says where on the part, in the part's own frame
    // (forward is -X, up the bone is +Y, his left is +Z). Returns [[bone, share of the force], ...].
    function bonesAt(i, d) {
      const z = PARTS[i].zone, s = PARTS[i].side === 1 ? '_l' : '_r';
      if (z === 'head') return d[0] < -0.45 ? (d[1] < -0.25 ? [['jaw', 1], ['nose', 0.5]] : [['nose', 1], ['jaw', 0.6]]) : d[1] < -0.55 ? [['jaw', 1]] : [['skull', 1]];
      if (i === IDX.chest) {
        const out = d[0] > 0.45 ? [['spine', 0.85], ['ribs', 0.7]] : [['ribs', 1]];
        if (Math.abs(d[2]) > 0.55 || d[1] > 0.5) out.push(['collarbone' + (d[2] >= 0 ? '_l' : '_r'), 0.9]);
        return out;
      }
      if (i === IDX.pelvis) return d[0] > 0.5 ? [['pelvis', 1], ['spine', 0.6]] : [['pelvis', 1]];
      if (z === 'arm') {
        if (PARTS[PARTS[i].parent].zone === 'arm') return d[1] < -0.35 ? [['wrist' + s, 1]] : [['forearm' + s, 1]];
        return d[1] > 0.5 ? [['humerus' + s, 0.8], ['collarbone' + s, 0.8]] : [['humerus' + s, 1]];
      }
      if (z === 'thigh') return [['femur' + s, 1]];
      return d[1] > 0.35 ? [['kneecap' + s, 1]] : d[1] < -0.5 ? [['ankle' + s, 1]] : [['tibia' + s, 1]];
    }
    // Record it, and make it matter: a broken leg will not hold him, a broken arm hangs, a broken neck ends it.
    function injure(bone, level, at, cause) {
      const base = bone.split('_')[0], th = BONES[base];
      while (level > 0 && !th[level - 1]) level--;
      const had = state.bones[bone] || 0;
      if (level <= had) return 0;
      state.bones[bone] = level;
      const side = bone.endsWith('_l') ? 1 : bone.endsWith('_r') ? -1 : 0;
      pending.push({ type: 'injury', bone, base, side, level, was: had, pos: [at[0], at[1], at[2]], cause });
      const ua = side === 1 ? IDX.uarm_l : IDX.uarm_r, la = side === 1 ? IDX.larm_l : IDX.larm_r;
      const stun = (x) => { state.stun = Math.min(1.6, state.stun + x); };
      if (base === 'femur' || base === 'tibia' || base === 'kneecap' || base === 'ankle') {
        const f = feet[side === 1 ? 0 : 1];
        f.hurt = Math.min(1, Math.max(f.hurt + 0.15, level === 2 ? 0.8 : level === 3 ? 1 : 0));
        f.broken = Math.max(f.broken, level);
        limp[f.thigh] = Math.max(limp[f.thigh], f.hurt * 0.5); limp[f.shin] = Math.max(limp[f.shin], f.hurt * 0.6);
        ctl.legWound = Math.max(ctl.legWound, f.hurt);
        if (level >= 2 && state.mode === 'balance') { ctl.buckle = 0.24; ctl.buckleDip = 0.3; }
      } else if (base === 'humerus') { if (level >= 2) { limp[ua] = 0.9; limp[la] = Math.max(limp[la], 0.6); } }
      else if (base === 'forearm' || base === 'wrist') { if (level >= 2) limp[la] = 0.9; }
      else if (base === 'collarbone') { if (level >= 2) limp[ua] = Math.max(limp[ua], 0.7); }
      else if (base === 'ribs') {
        stun([0, 0.08, 0.22, 0.4][level]);
        if (level === 3) wounds.push({ part: IDX.chest, zone: 'chest', at: [-0.1, 0, 0.05], arterial: false, rate: 1.2, left: 12 }); // bleeding inside
      } else if (base === 'nose') {
        stun(0.1);
        if (level >= 2) wounds.push({ part: IDX.head, zone: 'head', at: [-0.1, -0.02, 0], arterial: false, rate: 0.5, left: 3 });
      } else if (base === 'jaw') stun(0.12 * level);
      else if (base === 'skull') { if (level === 3) die('Skull shattered'); else if (level === 2) { stun(0.5); knockOut(); } }
      else if (base === 'neck') { if (level >= 2) die('Broken neck'); else stun(0.3); }
      else if (base === 'spine') {
        if (level >= 2) { state.paralysed = true; for (const f of feet) { f.hurt = 1; limp[f.thigh] = 1; limp[f.shin] = 1; } } // nothing below the waist
      } else if (base === 'pelvis') { if (level >= 2) { state.cantRise = true; for (const f of feet) f.hurt = Math.max(f.hurt, 0.5); } }
      return level;
    }
    // A blow of this strength on a bone. One already hurt goes sooner; no two blows are quite alike.
    function load(bone, v, at, cause) {
      const th = BONES[bone.split('_')[0]];
      if (state.bones[bone]) v *= 1.15;
      v *= 0.85 + 0.3 * rand();
      const level = th[2] && v >= th[2] ? 3 : v >= th[1] ? 2 : v >= th[0] ? 1 : 0;
      return level ? injure(bone, level, at, cause) : 0;
    }
    const canStand = () => !state.paralysed && !state.cantRise && !(feet[0].broken >= 3 || feet[1].broken >= 3) && !(feet[0].broken >= 2 && feet[1].broken >= 2);

    const tmpQ = [0, 0, 0, 1], tmpV = [0, 0, 0], tmpP = [0, 0, 0];
    // tool: entry of TOOLS. point: world hit position. dir: unit direction of travel.
    function hit(partIndex, point, dir, tool) {
      state.touched = true; state.rest = '';
      const p = PARTS[partIndex];
      const chestY = pos(IDX.chest)[1], headY = pos(IDX.head)[1];
      const neck = p.zone === 'chest' && point[1] - chestY > 0.13 || p.zone === 'head' && headY - point[1] > 0.06;
      const zone = neck ? 'neck' : p.zone;
      state.hits++;
      if (state.mode === 'fall') {                      // hitting him on the way down is a trick shot
        state.fallHits++;
        if (pp[1] - groundY(pp[0], pp[2]) > 1.2) state.airHits++;
      }
      if (tool.impulse > 200) {
        // a blow this heavy moves the whole man, not just the part it lands on
        for (const [i, k] of [[partIndex, 0.5], [IDX.chest, 0.3], [IDX.pelvis, 0.2]]) impulse(i, dir[0] * tool.impulse * k, dir[1] * tool.impulse * k, dir[2] * tool.impulse * k, i === partIndex ? point : null);
      } else impulse(partIndex, dir[0] * tool.impulse, dir[1] * tool.impulse, dir[2] * tool.impulse, point);
      for (let i = 0; i < n; i++) cooldown[i] = 0.45; // the hit itself, and the whip it sends through him, is not a "landing"

      // where on the part, so the renderer can make it bleed from the right spot
      getP(partIndex, tmpP); getQ(partIndex, tmpQ);
      const local = rot(conj(tmpQ), [point[0] - tmpP[0], point[1] - tmpP[1], point[2] - tmpP[2]], [0, 0, 0]);

      if (tool.bleed > 0) {
        const blunt = tool.kind === 'blunt';
        wounds.push({ part: partIndex, zone, at: local, arterial: !blunt && (zone === 'neck' || zone === 'thigh'),
          rate: blunt ? 1.6 : BLEED[zone] * tool.bleed, left: blunt ? 7 : CLOT[zone] * tool.bleed });
      }
      state.stun = Math.min(1.6, state.stun + tool.stun * (zone === 'head' ? 2.2 : zone === 'neck' ? 1.4 : 1));
      if (zone === 'head' && tool.kind === 'ballistic') { die('Headshot'); tone.fill(0); }
      else if (zone === 'head' && state.stun > 1) knockOut();

      // what it did to the bone underneath
      const where = [local[0] / p.r, local[1] / (p.hh + p.r), local[2] / p.r];
      if (tool.kind === 'ballistic') {
        // A bullet either finds the bone or it does not; when it does, it breaks or shatters it.
        const big = tool.impulse > 60, bone = zone === 'neck' ? 'neck' : zone === 'head' ? 'skull' : bonesAt(partIndex, where)[0][0], base = bone.split('_')[0];
        const [miss, shatter] = base === 'skull' ? [0, 1] : base === 'neck' ? [big ? 0.8 : 0.9, 0] : base === 'spine' ? [big ? 0.5 : 0.65, 0]
          : LIMB_BONES.has(base) ? (big ? [0.1, 0.6] : [0.25, 0.25]) : base === 'pelvis' ? (big ? [0.45, 0.2] : [0.75, 0.05]) : (big ? [0.2, 0.3] : [0.45, 0.1]);
        const r = rand();
        if (r >= miss) injure(bone, r > 1 - shatter ? 3 : 2, point, 'shot');
      } else {
        const v = tool.blow ?? (tool.impulse - 45) / 19;   // a poke or a shove breaks nothing; the bat breaks, the ram shatters
        if (zone === 'neck') load('neck', v * 0.6, point, 'blow');
        else for (const [bone, share] of bonesAt(partIndex, where)) load(bone, v * share, point, 'blow');
      }

      if (zone === 'thigh' || zone === 'shin') {
        const f = feet[p.side === 1 ? 0 : 1];
        f.hurt = Math.min(1, f.hurt + (tool.kind === 'ballistic' ? 0.7 : 0.45) * (tool.bleed > 1.5 || tool.impulse > 150 ? 1.4 : 1));
        limp[f.thigh] = Math.max(limp[f.thigh], f.hurt * 0.5); limp[f.shin] = Math.max(limp[f.shin], f.hurt * 0.6);
        ctl.legWound = Math.max(ctl.legWound, f.hurt);
      }
      if (zone === 'arm') {
        limp[partIndex] = 0.9;
        const child = PARTS.findIndex((q) => q.parent === partIndex);
        if (child > 0) limp[child] = 0.9;
      }
      // reaction: a bullet's own push is small, so the body's recoil from it is added here
      if (tool.kind === 'ballistic') {
        const hl = Math.hypot(dir[0], dir[2]) || 1, k = { neck: 1.15, chest: 1, gut: 1, head: 0, arm: 0.6, thigh: 0.55, shin: 0.45 }[zone];
        const j = (38 + 34 * rand()) * k * (tool.impulse > 60 ? 0.5 : 1), wob = (rand() - 0.5) * 0.35;
        // hit on his left and he goes right: this is what lets a player aim where he staggers
        const off = clamp(((point[0] - tmpP[0]) * ctl.hz + (point[2] - tmpP[2]) * -ctl.hx) / 0.12, -1, 1) * 0.65;
        const dx = dir[0] / hl - ctl.hz * off - dir[2] / hl * wob, dz = dir[2] / hl + ctl.hx * off + dir[0] / hl * wob, dl = Math.hypot(dx, dz) || 1;
        ctl.reel = [dx / dl * j, dz / dl * j];
        ctl.reelT = 0.16;
      }
      if (state.mode === 'balance') { ctl.buckle = 0.22; ctl.buckleDip = ({ gut: 0.17, thigh: 0.24, shin: 0.22, chest: 0.09, neck: 0.07 }[zone] || 0.04) * (tool.kind === 'ballistic' ? 1 : 0.6); }
      // then: flinch first, and a hand finds the wound
      ctl.flinch = 0.2;
      ctl.clutch = zone;
      ctl.clutchEnd = tool.bleed > 0 ? 1e9 : Math.max(ctl.clutchEnd < 1e8 ? 0 : ctl.clutchEnd, state.clock + 0.9 + tool.stun * 4);
      const lateral = (point[0] - tmpP[0]) * ctl.hz + (point[2] - tmpP[2]) * -ctl.hx; // + = his left
      let arm = zone === 'arm' ? -p.side : (PARTS[partIndex].side || (lateral >= 0 ? 1 : -1));
      if (limp[arm === 1 ? IDX.uarm_l : IDX.uarm_r] > 0.5) arm = -arm;
      ctl.clutchArm = zone === 'neck' || zone === 'head' ? 0 : arm; // 0 = both hands
      if (zone === 'gut' && tool.kind === 'ballistic' && tool.impulse < 60) ctl.lookDown = 1.1; // the stare at the wound
      if (tool.kind === 'ballistic' && ctl.fleeAt > 1e8) {
        ctl.fleeAt = state.time + 0.7 + rand() * 0.7 + ctl.lookDown;
        const a = (rand() - 0.5) * 1.3;
        const l = Math.hypot(dir[0], dir[2]) || 1, bx = dir[0] / l, bz = dir[2] / l; // away from where the shot came from, roughly
        ctl.fleeDir = [bx * Math.cos(a) - bz * Math.sin(a), bx * Math.sin(a) + bz * Math.cos(a)];
      }
      pending.push({ type: 'hit', zone: zone === 'thigh' || zone === 'shin' ? 'leg' : zone, part: partIndex, pos: point, tool, fatal: !state.alive });
      return zone;
    }

    // ---- balance ----------------------------------------------------------------
    const pp = [0, 0, 0], pv = [0, 0, 0], pq = [0, 0, 0, 1], cp = [0, 0, 0], cv = [0, 0, 0], sq = [0, 0, 0, 1], sv = [0, 0, 0], av = [0, 0, 0];
    const hip = [0, 0, 0], v3 = [0, 0, 0], loc = [0, 0, 0];

    function torque(i, x, y, z) { tv.Set(x, y, z); bi.AddTorque(ids[i], tv, Jolt.EActivation_Activate); }
    // The torque that would turn a part upright (toward a wanted lean), without applying it.
    function rightingTorque(i, k, c, tx, tz, out) {
      getQ(i, tmpQ); getW(i, av);
      const x = tmpQ[0], y = tmpQ[1], z = tmpQ[2], w = tmpQ[3];
      const ux = 2 * (x * y - w * z), uy = 1 - 2 * (x * x + z * z), uz = 2 * (y * z + w * x);
      const l = Math.hypot(tx, 1, tz), nx = tx / l, ny = 1 / l, nz = tz / l;
      out[0] = k * (uy * nz - uz * ny) - c * av[0]; out[1] = -c * 0.3 * av[1]; out[2] = k * (ux * ny - uy * nx) - c * av[2];
      return out;
    }
    // A force between two parts of him, equal and opposite along the line joining the two points. It can
    // change his shape and press him into the ground; it cannot lift, carry or turn him as a whole.
    function pushPair(iA, iB, atB, fx, fy, fz) { force(iA, fx, fy, fz); force(iB, -fx, -fy, -fz, atB); }
    function upright(i, k, c, tx, tz, yawTorque) {
      getQ(i, tmpQ); getW(i, av);
      const x = tmpQ[0], y = tmpQ[1], z = tmpQ[2], w = tmpQ[3];
      const ux = 2 * (x * y - w * z), uy = 1 - 2 * (x * x + z * z), uz = 2 * (y * z + w * x); // body up axis
      const l = Math.hypot(tx, 1, tz), nx = tx / l, ny = 1 / l, nz = tz / l;                   // wanted up axis
      tv.Set(k * (uy * nz - uz * ny) - c * av[0], (yawTorque || 0) - c * 0.3 * av[1], k * (ux * ny - uy * nx) - c * av[2]);
      bi.AddTorque(ids[i], tv, Jolt.EActivation_Activate);
      return uy;
    }

    // Two-bone leg IK: point the hip and bend the knee so the sole reaches a world position.
    function legIK(f, target) {
      rot(pq, [0, HIP_Y, f.side * HIP_Z], hip);
      v3[0] = target[0] - (pp[0] + hip[0]); v3[1] = target[1] - (pp[1] + hip[1]); v3[2] = target[2] - (pp[2] + hip[2]);
      rot(conj(pq), v3, loc);
      let d = Math.hypot(loc[0], loc[1], loc[2]) || 1e-6;
      const ux = loc[0] / d, uy = loc[1] / d, uz = loc[2] / d;
      d = clamp(d, 0.24, L1 + L2 - 0.004);
      const phi = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      // knee goes forward: forward is -X in the pelvis frame, made perpendicular to the hip-to-sole line
      const dot = -ux;
      let fx = -1 - dot * ux, fy = -dot * uy, fz = -dot * uz;
      const fl = Math.hypot(fx, fy, fz) || 1;
      fx /= fl; fy /= fl; fz /= fl;
      const c = Math.cos(phi), s = Math.sin(phi);
      const dx = ux * c + fx * s, dy = uy * c + fy * s, dz = uz * c + fz * s; // thigh direction, pelvis frame
      // into constraint space (X along the rest bone, which points down), then shortest arc from +X
      thighDir(f, dx, dy, dz);
      const knee = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
      joints[f.shin].SetTargetAngle(knee);
    }

    const CLUTCH = { // arm: [forward, inward, elbow, roll], then spine flex and neck flex
      head:  { arm: [1.5, 0.3, -2.45, 0.6],   spine: 0.15, neck: 0.3 },
      neck:  { arm: [1.0, 0.25, -2.45, 0.85], spine: 0.25, neck: 0.4 },
      chest: { arm: [0.6, 0.2, -2.2, 0.85],   spine: 0.38, neck: 0.35 },
      gut:   { arm: [0.05, 0.15, -1.45, 0.85], spine: 0.6, neck: 0.4 },
      arm:   { arm: [0.5, 0.5, -1.9, 0.85],   spine: 0.25, neck: 0.25 },
      thigh: { arm: [0.15, 0, -0.3, 0.3],     spine: 0.6,  neck: 0.2 },
      shin:  { arm: [0.25, 0, -0.2, 0.3],     spine: 0.7,  neck: 0.15 },
    };
    function upperBody(imb, dt) {
      const c = ctl, t = state.clock;
      let spine = 0.03, neck = 0, twist = 0;
      const cl = c.clutch ? CLUTCH[c.clutch] : null;
      if (cl) { spine = cl.spine + (1 - state.strength) * 0.25; neck = cl.neck; }
      if (c.lookDown > 0) { neck = 0.7; spine += 0.1; }
      if (c.flinch > 0) { spine = -0.22; neck = -0.3; }
      if (state.mode === 'down') { spine += 0.15 * Math.sin(t * 1.3 + c.phase[0]); twist = 0.25 * Math.sin(t * 0.9 + c.phase[1]); }
      setTarget(IDX.chest, quatMul(quatAxis(0, 1, 0, spine), quatAxis(1, 0, 0, twist)));   // +Y here bends forward
      setTarget(IDX.head, quatAxis(0, 1, 0, neck));
      for (const side of [1, -1]) {
        const ua = side === 1 ? IDX.uarm_l : IDX.uarm_r, la = side === 1 ? IDX.larm_l : IDX.larm_r;
        let a;
        if (state.mode === 'rise' && c.riseT < 1.5) a = [0.75, -0.25, -0.15];       // pushing himself up: arms straight, hands down
        else if (c.flinch > 0) a = [0.5, -0.95, -1.0];                             // startle: arms fly out
        else if (cl && (c.clutchArm === 0 || c.clutchArm === side)) a = cl.arm;    // hand on the wound
        else if (state.mode === 'down') {                                          // weak reach
          const r = Math.max(0, Math.sin(t * 0.8 + c.phase[2] + side));
          a = [0.4 + 1.5 * r * state.strength, -0.2, -0.5 - 0.6 * r];
        } else {                                                                   // free arm: out for balance, windmilling when in trouble
          const out = clamp(0.12 + 2.6 * imb, 0, 1.45);
          const flail = imb > 0.12 ? Math.sin(t * 13 + side * 1.7) * 0.45 * clamp(imb * 3, 0, 1) : 0;
          a = [0.1 + flail + 0.6 * imb, -out, -0.3 - 0.5 * clamp(imb * 3, 0, 1)];
        }
        setTarget(ua, armQ(a[0], a[1], side, a[3] || 0));
        joints[la].SetTargetAngle(a[2]);
      }
    }

    function footPoint(f) {
      getP(f.shin, f.p); getQ(f.shin, sq);
      rot(sq, [0, -SOLE, 0], v3);
      f.p[0] += v3[0]; f.p[1] += v3[1]; f.p[2] += v3[2];
      return f.p;
    }

    // How far each end of a leg is off the ground: the foot end of the shin, and the knee. Also finds the knee.
    const UP = [0, 1, 0];
    function legGaps(f) {
      getP(f.shin, tmpP); getQ(f.shin, sq);
      rot(sq, UP, v3);                                   // along the shin, toward the knee
      const ax = v3[0], ay = v3[1], az = v3[2];
      f.c[0] = tmpP[0] - 0.15 * ax; f.c[1] = tmpP[1] - 0.15 * ay; f.c[2] = tmpP[2] - 0.15 * az;   // centre of the ball he stands on
      f.gap = f.c[1] - 0.055 - groundY(f.c[0], f.c[2]);
      f.k[0] = tmpP[0] + 0.22 * ax; f.k[1] = tmpP[1] + 0.22 * ay; f.k[2] = tmpP[2] + 0.22 * az;
      getQ(f.thigh, tmpQ); rot(tmpQ, UP, v3);            // along the thigh, toward the hip
      f.kgap = Math.min(tmpP[1] + 0.15 * ay - 0.055, f.k[1] + 0.07 * v3[1] - 0.07) - groundY(f.k[0], f.k[2]);
    }
    // Point a thigh along a direction given in the pelvis frame (forward is -X, down is -Y).
    function thighDir(f, dx, dy, dz) {
      const cx = -dy, cy = -dz, cz = dx;
      const ql = Math.hypot(cz, cy, 1 + cx) || 1;
      setTarget(f.thigh, [0, -cz / ql, cy / ql, (1 + cx) / ql]);
    }

    function startFall(nudge, why) {
      if (state.mode === 'fall' || state.mode === 'down') return;
      state.mode = 'fall'; state.fellBecause = why || ''; ctl.gettingUp = false; state.touched = true;
      for (const f of feet) f.swing = false;
      if (nudge) impulse(IDX.chest, nudge[0], 0, nudge[1]);
      // A man who is awake does not go limp when he loses his feet: he fights it all the way down.
      // How hard depends on what he has left. Dead or out cold, nothing.
      const c = ctl;
      c.fight = state.alive && !state.ko ? clamp(0.2 + 0.95 * state.strength, 0, 1) : 0;
      c.fallT = 0; c.settle = 0;
      let dx = (pv[0] + cv[0]) * 0.5 + (nudge ? nudge[0] / 40 : 0), dz = (pv[2] + cv[2]) * 0.5 + (nudge ? nudge[1] / 40 : 0);
      if (Math.hypot(dx, dz) < 0.3) { dx += (cp[0] - pp[0]) * 4; dz += (cp[2] - pp[2]) * 4; } // barely moving: the way he leans
      if (Math.hypot(dx, dz) < 0.1) { dx = c.hx; dz = c.hz; }                                  // straight down: he folds forward
      const dl = Math.hypot(dx, dz);
      c.fallDir[0] = dx / dl; c.fallDir[1] = dz / dl;
      // the foot left behind is the one he throws out to catch himself
      footPoint(feet[0]); footPoint(feet[1]);
      c.lead = feet[0].p[0] * c.fallDir[0] + feet[0].p[2] * c.fallDir[1] < feet[1].p[0] * c.fallDir[0] + feet[1].p[2] * c.fallDir[1] ? 0 : 1;
      pending.push({ type: 'fall', pos: pos(IDX.chest), onFeet: state.onFeet });
    }

    // Every force that holds him up pushes equally on the ground through his feet. See docs/ROADMAP.md,
    // "What holds him up". The physics this replaced is kept in demo/sim.classic.js for comparison.
    // The stepping controller. Runs while the dummy is on its feet or its knees.
    function balance(dt) {
      const c = ctl, S = state, rising = S.mode === 'rise';
      if (rising) { c.riseT += dt; c.support = Math.min(1, c.riseT / 0.8); }
      const onKnees = S.mode === 'kneel';                          // down on his knees: his own legs carry him
      const kneel = onKnees || rising && c.riseT < 1.9;            // getting up goes by way of the knees
      const coord = clamp(S.strength, 0, 1);
      const w = Math.sqrt(G / 0.95);
      let comx = 0, comz = 0, vx = 0, vz = 0;
      for (let i = 0; i < n; i++) {
        const m = mass[i] / MASS;
        getP(i, tmpP); getV(i, tmpV);
        comx += tmpP[0] * m; comz += tmpP[2] * m; vx += tmpV[0] * m; vz += tmpV[2] * m;
      }
      const fl = feet[0], fr = feet[1];
      footPoint(fl); footPoint(fr);
      legGaps(fl); legGaps(fr);
      // His left, as his hips actually sit (they turn after his intentions do). Feet are placed by this, so they
      // never have to pass through each other.
      rot(pq, [0, 0, 1], v3);
      const ll = Math.hypot(v3[0], v3[2]), twist = ll > 0.5 ? (v3[0] * c.hz + v3[2] * -c.hx) / ll : 0;   // 1 when his hips face where he means to go
      const lx = twist > 0.8 ? v3[0] / ll : c.hz, lz = twist > 0.8 ? v3[2] / ll : -c.hx;
      // On his knees, what is under him is his shins: a third of the way back from knee to foot.
      if (onKnees) for (const f of feet) {
        f.planted[0] = f.k[0] + (f.p[0] - f.k[0]) * 0.33; f.planted[1] = f.k[2] + (f.p[2] - f.k[2]) * 0.33;
        if (!f.kneeDown && f.kgap < 0.012) { f.kneeDown = true; load('kneecap' + (f.side === 1 ? '_l' : '_r'), -pv[1] * 1.3, f.k, 'fall'); } // the knee takes the drop
      }

      // ---- is anything actually on the ground? No contact, no support: he cannot be held up by nothing.
      let touch = 9;
      for (const f of feet) {
        if (!f.swing) touch = Math.min(touch, f.gap);
        if (kneel) touch = Math.min(touch, f.kgap);
      }
      c.grip += clamp((touch < 0.028 ? 1 : 0) - c.grip, -dt / 0.09, dt / 0.05);
      c.airT = c.grip < 0.5 ? c.airT + dt : 0;

      // ---- intent: once bleeding, try to get away from whoever did it
      let wantX = 0, wantZ = 0;
      const wounded = S.touched;
      const far = Math.hypot(comx - level.start[0], comz - level.start[2]) > 8.5 || S.time > c.fleeAt + 16; // he only has so much running in him
      if (!kneel && S.bleed > 0.2 && S.time > c.fleeAt && coord > 0.3 && !far) {
        const sp = (0.2 + 0.6 * coord) * (1 - 0.45 * c.legWound); // a hobble, not a run
        const veer = Math.sin(S.clock * 1.1 + c.phase[3]) * (0.25 + 0.9 * (1 - coord));  // he cannot hold a line
        wantX = (c.fleeDir[0] * Math.cos(veer) - c.fleeDir[1] * Math.sin(veer)) * sp; wantZ = (c.fleeDir[0] * Math.sin(veer) + c.fleeDir[1] * Math.cos(veer)) * sp;
        // turn to face where he is going
        const ang = Math.atan2(c.hz * wantX - c.hx * wantZ, c.hx * wantX + c.hz * wantZ);
        const da = clamp(ang, -2.2 * dt, 2.2 * dt), cs = Math.cos(da), sn = Math.sin(da);
        const nhx = c.hx * cs + c.hz * sn, nhz = -c.hx * sn + c.hz * cs;
        c.hx = nhx; c.hz = nhz;
      }
      c.walk[0] += (wantX - c.walk[0]) * Math.min(1, dt * 2); c.walk[1] += (wantZ - c.walk[1]) * Math.min(1, dt * 2);

      // ---- support point
      let sx, sz, single = null;
      if (fl.swing) { sx = fr.planted[0]; sz = fr.planted[1]; single = fr; }
      else if (fr.swing) { sx = fl.planted[0]; sz = fl.planted[1]; single = fl; }
      else { sx = (fl.planted[0] + fr.planted[0]) / 2; sz = (fl.planted[1] + fr.planted[1]) / 2; }
      const ex = comx - sx, ez = comz - sz;
      const gS = single ? groundY(single.planted[0], single.planted[1]) : Math.max(groundY(fl.planted[0], fl.planted[1]), groundY(fr.planted[0], fr.planted[1]));
      const xix = comx + vx / w, xiz = comz + vz / w;          // capture point
      const cxd = xix - sx, czd = xiz - sz, capDist = Math.hypot(cxd, czd);
      const imb = Math.min(1, capDist);

      // ---- wooziness: sway that grows as strength goes, and knees that give for a moment
      const active = S.bleed > 0.2 || S.stun > 0.05;
      const woozy = wounded && active ? 1 - coord + 0.35 * Math.min(1, S.stun) : 0;
      const t = S.clock;
      const swayA = MASS * (0.25 + 4.2 * woozy) * (kneel ? 0.45 : 1);
      const swayX = swayA * (Math.sin(t * 1.7 + c.phase[0]) * 0.55 + Math.sin(t * 0.63 + c.phase[1]) * 0.45);
      const swayZ = swayA * (Math.sin(t * 1.4 + c.phase[2]) * 0.55 + Math.sin(t * 0.51 + c.phase[3]) * 0.45);
      c.buckle -= dt;
      if (wounded && !kneel && c.buckle < -0.5 && rand() < dt * ((active ? 0.12 : 0) + 1.5 * woozy + (Math.hypot(c.walk[0], c.walk[1]) > 0.1 ? 0.8 * c.legWound : 0))) {
        c.buckle = 0.24; c.buckleDip = 0.1 + 0.2 * rand() + 0.12 * woozy;
        c.buckleLeg = single ? single.side : rand() < 0.5 ? 1 : -1;   // that knee stops holding for a moment; he lurches over it by himself
        events.push({ type: 'buckle', pos: [pp[0], pp[1], pp[2]] });
      }

      // ---- how high his hips should ride
      const instab = 1; // nothing artificial tips him any more: gravity acting through his real feet does it
      const kneelSag = onKnees ? clamp(c.kneelT / c.kneelMax, 0, 1) * (1 - 0.6 * coord) : 0;   // he sinks back toward his heels as it goes out of him
      // (kneeling, his hips sit where that pose puts them: knee on the ground, thigh leaning back by the same angle the legs are folded to)
      let hWant = gS + (onKnees ? 0.135 + L1 * Math.cos(0.36 + 0.42 * kneelSag) : kneel ? 0.5 : H_STAND - 0.1 * (1 - coord));
      let onArc = false;
      if (rising && c.riseT < 1.0) hWant = gS + c.riseFrom + (0.5 - c.riseFrom) * (c.riseT / 1.0); // hips come up off the ground first
      if (c.buckle > 0) hWant -= c.buckleDip;
      if (single && single.hurt > 0) hWant -= 0.13 * single.hurt;              // sinking onto the bad leg
      if (!kneel) {
        // His hips can be no higher than the leg he stands on reaches. A foot about to land pulls him down into the step.
        let reachTop = 0, swingTop = 9, swingLate = 0;
        for (const f of feet) {
          rot(pq, [0, HIP_Y, f.side * HIP_Z], hip);
          const r = Math.hypot((f.swing ? f.to[0] : f.planted[0]) - pp[0] - hip[0], (f.swing ? f.to[1] : f.planted[1]) - pp[2] - hip[2]);
          const top = gS - HIP_Y + Math.sqrt(Math.max(0, LEG_REACH * LEG_REACH - r * r));
          if (f.swing) { swingTop = top; swingLate = clamp((f.t - 0.4) / 0.4, 0, 1); } else if (top > reachTop) reachTop = top;
        }
        if (reachTop < hWant) { hWant = reachTop; onArc = true; }
        if (swingLate > 0 && swingTop < hWant) hWant += (Math.max(swingTop, gS + 0.6) - hWant) * swingLate;
      }
      const hWas = c.hT;
      c.hT += clamp(hWant - c.hT, -(onArc ? 3.2 : 2.2) * dt, 1.1 * dt);
      const hVel = onArc ? Math.min(0, (c.hT - hWas) / dt) : 0;
      const lean = capLen(cxd * 0.9, czd * 0.9, 0.38);   // his torso leans the way he is going over
      getQ(IDX.pelvis, tmpQ);
      rot(tmpQ, [-1, 0, 0], v3);
      const yawErr = Math.atan2(v3[2] * c.hx - v3[0] * c.hz, v3[0] * c.hx + v3[2] * c.hz);
      getW(IDX.pelvis, av);
      const yawT = TUNE.yawK * yawErr - TUNE.yawD * av[1];
      const swayNX = Math.sin(t * 1.7 + c.phase[0]) * 0.55 + Math.sin(t * 0.63 + c.phase[1]) * 0.45, swayNZ = Math.sin(t * 1.4 + c.phase[2]) * 0.55 + Math.sin(t * 0.51 + c.phase[3]) * 0.45;

      {
        // ---- his legs carry him. Each leg that is on the ground pushes his hips and the ground apart along
        // its own line, from the foot (or the knee, kneeling) to the hips. That is all that holds him up, so
        // everything that follows is real: he tips about his feet, a foot pushed sideways too hard slides,
        // a foot in the air holds nothing.
        let load = 0;
        if (onKnees) {
          // On his knees he rests on four points: each knee, and each foot behind it. His weight is shared
          // between them the way it is between two feet, so he neither pitches forward nor sits back.
          const pts = [];
          for (const f of feet) for (const knee of [true, false]) {
            const from = knee ? f.k : f.c, gap = knee ? f.kgap : f.gap;
            const sx2 = pp[0] - from[0], sy2 = pp[1] - from[1], sz2 = pp[2] - from[2], len = Math.hypot(sx2, sy2, sz2) || 1;
            pts.push({ f, knee, from, ux: sx2 / len, uy: sy2 / len, uz: sz2 / len, on: gap < 0.03 && sy2 / len > 0.25, w: 0, Fv: 0 });
          }
          const down = fl.kneeDown || fr.kneeDown;        // until a knee has landed he is dropping, and little holds him
          const miss = 0.01 + 0.1 * woozy;
          const qx = comx + TUNE.kv * vx / w + swayNX * miss, qz = comz + TUNE.kv * vz / w + swayNZ * miss;
          for (const f of feet) {
            const dx = f.c[0] - f.k[0], dz = f.c[2] - f.k[2], d2 = dx * dx + dz * dz;
            const back = d2 > 0.0025 ? clamp(((qx - f.k[0]) * dx + (qz - f.k[2]) * dz) / d2, 0.05, 0.95) : 0.3;
            for (const q of pts) if (q.f === f) q.w = (q.knee ? 1 - back : back) * 0.5;
          }
          const need = (down ? clamp(MASS * G + 6000 * (c.hT - pp[1]) - 900 * pv[1], 0, MASS * G * 1.3) : MASS * G * 0.3) * c.support;
          let spare = 0;
          // a point he leans on at a shallow angle would only skid out from under him: it is asked for less, down to nothing
          const hold = (q) => clamp((0.95 - Math.hypot(q.ux, q.uz) / q.uy) / 0.25, 0, 1);
          for (const q of pts) { const want = need * q.w, cap = MASS * G * 0.6 * (1 - 0.5 * q.f.hurt) * q.uy * hold(q); if (!q.on) { spare += want; continue; } q.Fv = Math.min(want, cap); q.cap = cap; spare += want - q.Fv; }
          for (const q of pts) if (q.on && spare > 0) { const more = Math.min(spare, q.cap - q.Fv); q.Fv += more; spare -= more; }
          for (const f of feet) { f.Fv = 0; f.on = false; }
          for (const q of pts) if (q.on) {
            const F = q.Fv / q.uy;
            pushPair(IDX.pelvis, q.f.shin, q.from, F * q.ux, F * q.uy, F * q.uz);
            load += q.Fv; q.f.Fv += q.Fv; if (q.knee) q.f.on = true;
          }
        } else {
        for (const f of feet) {
          const from = f.c;
          const sx2 = pp[0] - from[0], sy2 = pp[1] - from[1], sz2 = pp[2] - from[2], len = Math.hypot(sx2, sy2, sz2) || 1;
          f.u[0] = sx2 / len; f.u[1] = sy2 / len; f.u[2] = sz2 / len;
          f.on = !f.swing && f.gap < 0.03 && f.u[1] > 0.25;
          // what this leg can push with: his strength, less if it is hurt, almost nothing while its knee is giving
          f.cap = MASS * G * (1.05 + 0.75 * coord) * (1 - 0.5 * f.hurt) * (c.buckle > 0 && c.buckleLeg === f.side ? 0.25 : 1);
          f.Fv = 0;
        }
        // Where his weight goes between two feet: toward the point that would bring him to rest (it runs ahead
        // of him when he is moving). A dazed man puts it in the wrong place.
        let wl = fl.on ? 1 : 0, wr = fr.on ? 1 : 0;
        if (fl.on && fr.on) {
          const A = fl.c, B = fr.c, dx = B[0] - A[0], dz = B[2] - A[2], d2 = dx * dx + dz * dz;
          const miss = 0.01 + 0.16 * woozy;
          // a little past that point, so he is brought back to between his feet and not merely stopped
          const mx = (A[0] + B[0]) / 2, mz = (A[2] + B[2]) / 2;
          const qx = comx + TUNE.kv * (vx - c.walk[0]) / w + TUNE.kp * (comx - mx) + swayNX * miss, qz = comz + TUNE.kv * (vz - c.walk[1]) / w + TUNE.kp * (comz - mz) + swayNZ * miss;
          wr = d2 > 0.0025 ? clamp(((qx - A[0]) * dx + (qz - A[2]) * dz) / d2, 0, 1) : 0.5;
          wl = 1 - wr;
        }
        const need = clamp(MASS * G + 12000 * (c.hT - pp[1]) - 1400 * (pv[1] - hVel), 0, MASS * G * 1.9) * c.support;
        // each takes its share up to what it can hold; what one cannot take is offered to the other
        let spare = 0;
        feet.forEach((f, i) => { const want = need * (i === 0 ? wl : wr); if (!f.on) { spare += want; return; } f.Fv = Math.min(want, f.cap * f.u[1]); spare += want - f.Fv; });
        for (const f of feet) if (f.on && spare > 0) { const more = Math.min(spare, f.cap * f.u[1] - f.Fv); f.Fv += more; spare -= more; }
        for (const f of feet) {
          if (f.on) {
            // A leg he is coming down onto braces: it resists being shortened, along its own line. A foot planted
            // ahead of him therefore pushes back and takes speed out of him, the way a braced leg does.
            const closing = -(pv[0] * f.u[0] + pv[1] * f.u[1] + pv[2] * f.u[2]);
            const F = Math.min(f.Fv / f.u[1] + TUNE.brace * (0.3 + 0.7 * coord) * (1 - 0.6 * f.hurt) * Math.max(0, closing), f.cap * 1.25);
            pushPair(IDX.pelvis, f.shin, f.c, F * f.u[0], F * f.u[1], F * f.u[2]); load += F * f.u[1];
          }
          else if (!f.swing && f.u[1] > 0.25) { const F = clamp(40 + 7000 * f.gap, 40, 280) * c.support; pushPair(IDX.pelvis, f.shin, f.c, F * f.u[0], F * f.u[1], F * f.u[2]); } // reaching for the ground
        }
        }
        c.load = load;

        // ---- the length of his feet. In the physics a foot is a single point; a real one is 25 cm long and he
        // can shift his weight along it. That, and only that, is allowed as a force from outside: no more than a
        // foot of that size, carrying the load his feet actually carry, could give. With no load there is none.
        let ax = 0, az = 0;
        if (load > 0) {
          let e0 = comx - sx, e1 = comz - sz, v0 = vx - c.walk[0], v1 = vz - c.walk[1];
          if (fl.on && fr.on && !onKnees) { // between two feet his weight shift already does this along the line joining them
            const dx = fr.c[0] - fl.c[0], dz = fr.c[2] - fl.c[2], dl = Math.hypot(dx, dz) || 1, nx = -dz / dl, nz = dx / dl;
            const en = (comx - fl.c[0]) * nx + (comz - fl.c[2]) * nz, vn = v0 * nx + v1 * nz;
            e0 = en * nx; e1 = en * nz; v0 = vn * nx; v1 = vn * nz;
          }
          const foot = onKnees ? 0.2 / 0.5 : (single ? TUNE.foot1 : TUNE.foot2) / 0.95;
          const push = MASS * (0.25 + 2 * woozy);
          const a = capLen(-1500 * (e0 - c.walk[0] * 0.3) - 330 * v0 + swayNX * push, -1500 * (e1 - c.walk[1] * 0.3) - 330 * v1 + swayNZ * push, load * foot * (0.25 + 0.75 * coord));
          ax = a[0]; az = a[1];
        }
        // the jolt of a bullet (his own recoil from it) is part of the hit, and is the other thing from outside
        if (c.reelT > 0) { c.reelT -= dt; ax += c.reel[0] / 0.16 * c.grip; az += c.reel[1] / 0.16 * c.grip; }
        force(IDX.pelvis, ax * 0.5, 0, az * 0.5);
        force(IDX.chest, ax * 0.5, 0, az * 0.5);

        // ---- posture. His chest is held up from his hips, and his hips from his legs: turning his hips one way
        // pushes his feet the other way along the ground, and the ground has to hold them. In the air, nothing.
        // His trunk (hips and chest together; his spine holds one to the other) is kept upright from his legs.
        // Each leg on the ground can turn it only by pushing its foot the other way along the ground, so the
        // ground has to hold that foot, and with no foot down nothing rights him at all.
        const tt = rightingTorque(IDX.chest, (TUNE.trunkK * (0.5 + 0.5 * coord)) * c.support, TUNE.trunkD * c.support, lean[0], lean[1], [0, 0, 0]);
        const onLegs = feet.filter((f) => f.on);
        if (onLegs.length) {
          let hipMax = 0;
          for (const f of onLegs) hipMax += TUNE.hipMax * (1 - 0.5 * f.hurt);
          const tm = Math.hypot(tt[0], tt[2]), k = tm > hipMax ? hipMax / tm : 1;
          const tx2 = tt[0] * k, tz2 = tt[2] * k;
          torque(IDX.chest, tx2 * 0.6, 0, tz2 * 0.6); torque(IDX.pelvis, tx2 * 0.4, 0, tz2 * 0.4);
          for (const f of onLegs) {
            const from = onKnees ? f.k : f.c, sh = 1 / onLegs.length;
            const rx = pp[0] - from[0], ry = pp[1] - from[1], rz = pp[2] - from[2], r2 = rx * rx + ry * ry + rz * rz;
            // f = (r x t) / |r|^2 : the sideways push at the hips, and its opposite at the foot, that this turning needs
            pushPair(IDX.pelvis, f.shin, from, (ry * tz2) / r2 * sh, (rz * tx2 - rx * tz2) / r2 * sh, (-ry * tx2) / r2 * sh);
          }
        }
        // turning to face where he is going: the grip of his soles, no more
        torque(IDX.pelvis, 0, clamp(yawT, -TUNE.yawMax, TUNE.yawMax) * Math.min(1, load / (MASS * G)), 0);   // a shoe's worth: its length times the grip under it
      }

      // ---- stepping
      c.stepCool -= dt;
      // Where the foot should come down: where the capture point will be when it lands.
      const wantPoint = (other, remain) => {
        const dirl = capDist > 1e-4 ? 1 / capDist : 0;
        const err = 0.02 + 0.2 * (1 - coord);
        // the capture point runs away from the stance foot exponentially while the other foot is in the air
        const ox = xix - other.planted[0], oz = xiz - other.planted[1];
        const grow = Math.exp(w * Math.sqrt(instab) * remain * TUNE.stretch * (0.55 + 0.45 * coord)); // the weaker he is, the more he under-reads it
        const over = TUNE.over0 + TUNE.over1 * capDist * coord;   // he aims past the point that would only just stop him
        return [other.planted[0] + ox * grow + cxd * dirl * over - c.walk[0] / w * 0.55 + (rand() - 0.5) * err,
          other.planted[1] + oz * grow + czd * dirl * over - c.walk[1] / w * 0.55 + (rand() - 0.5) * err];
      };
      // What this particular foot can actually do about it. Returns [x, z, how far short it falls].
      const constrain = (f, other, want) => {
        let rx = want[0] - other.planted[0], rz = want[1] - other.planted[1];
        const reach = (0.36 + 0.36 * coord) * (1 - 0.35 * f.hurt);
        [rx, rz] = capLen(rx, rz, reach);
        const lat = (rx * lx + rz * lz) * f.side;            // keep each foot on its own side
        if (lat < TUNE.clear) { rx += (TUNE.clear - lat) * f.side * lx; rz += (TUNE.clear - lat) * f.side * lz; }   // room for one shin to pass the other
        const x = other.planted[0] + rx, z = other.planted[1] + rz;
        return [x, z, Math.hypot(x - want[0], z - want[1])];
      };
      if (!kneel) {
        if (!single) {
          const sep = Math.hypot(fl.planted[0] - fr.planted[0], fl.planted[1] - fr.planted[1]);
          const thr = TUNE.thr - 0.035 * (1 - coord);
          const tidy = capDist < 0.06 && Math.hypot(vx, vz) < 0.12 && sep > 0.36 && c.stepCool < -0.35 && coord > 0.45;
          if (c.stepCool <= 0 && (capDist > thr || tidy)) {
            let k, to;
            if (tidy) {
              k = c.lastFoot === 0 ? 1 : 0;                   // bring the feet back together
              to = [feet[1 - k].planted[0] + feet[k].side * lx * 0.2, feet[1 - k].planted[1] + feet[k].side * lz * 0.2];
            } else {
              // Try the step with each foot and take the one that gets closer to where it needs to be.
              // If both can make it, the trailing foot goes (it has further to travel).
              const opt = [0, 1].map((i) => {
                const tgt = constrain(feet[i], feet[1 - i], wantPoint(feet[1 - i], TUNE.firstAim));
                return { tgt, move: Math.hypot(tgt[0] - feet[i].p[0], tgt[1] - feet[i].p[2]) };
              });
              const score = (o) => o.tgt[2] - 0.25 * Math.min(o.move, 0.4) + (o.move < 0.08 ? 1 : 0);
              k = Math.abs(score(opt[0]) - score(opt[1])) < 0.02 ? (c.lastFoot === 0 ? 1 : 0) : score(opt[0]) < score(opt[1]) ? 0 : 1;
              to = [opt[k].tgt[0], opt[k].tgt[1]];
            }
            const f = feet[k], other = feet[1 - k];
            f.swing = true; f.t = 0;
            f.from = [f.p[0], f.p[1], f.p[2]];
            f.to = to;
            const len = Math.hypot(f.to[0] - f.p[0], f.to[1] - f.p[2]);
            f.T = TUNE.tscale * clamp(0.15 + 0.24 * len, 0.17, 0.34) * (1.3 - 0.3 * coord) * (capDist > 0.3 ? 0.75 : 1) * (other.hurt > 0 ? 1 - 0.3 * other.hurt : 1);
            f.lift = f.hurt > 0.3 ? 0.035 : 0.07 + 0.09 * rand() + 0.05 * Math.min(1, capDist * 2);
            f.tidy = tidy;
            c.lastFoot = k;
          }
        } else {
          const f = single === fl ? fr : fl; // the swinging one
          f.t += dt / f.T;
          if (f.t < TUNE.aimUntil && !f.tidy) { const nt = constrain(f, single, wantPoint(single, Math.max(0, TUNE.landAt - f.t) * f.T)); f.to[0] += (nt[0] - f.to[0]) * 0.3; f.to[1] += (nt[1] - f.to[1]) * 0.3; }
          // The step ends when the foot is on the ground, not when the clock says so. Over an edge there is no ground to wait for.
          if ((f.t > TUNE.land && f.gap < 0.012) || f.t >= 1.4 || (f.t >= 1 && groundY(f.p[0], f.p[2]) < gS - 0.12)) {
            f.swing = false;
            // the foot came down over an edge: nothing there to stand on
            if (groundY(f.p[0], f.p[2]) < gS - 0.12) return startFall(null, 'edge');
            // the foot was stopped short by something in the way (a sill, a kerb): he goes over it
            const short = Math.hypot(f.to[0] - f.p[0], f.to[1] - f.p[2]), sp0 = Math.hypot(vx, vz);
            if (short > 0.16 && groundY(f.to[0], f.to[1]) - gS > 0.12) {   // something higher was in the way; a drop ahead is not a trip
              // tipping over it: the shoulders keep going and the hips come up
              const tx = sp0 > 0.05 ? vx / sp0 : -c.hx, tz = sp0 > 0.05 ? vz / sp0 : -c.hz;
              impulse(IDX.pelvis, tx * 22, 26, tz * 22);
              return startFall([tx * 62, tz * 62], 'trip');
            }
            f.planted = [f.p[0], f.p[2]];
            c.stepCool = 0.03 + 0.12 * (1 - coord);
            // (the leg he has just planted takes speed out of him by itself now: it is in front of him and it pushes back)
            if (wounded && !f.tidy) S.steps++; // shuffling his feet back together is not a stagger step
            events.push({ type: 'step', pos: [f.p[0], gS, f.p[2]], hurt: f.hurt });
          }
        }
      } else if (!onKnees) {
        // getting up by way of his knees: feet slide back under him
        for (const f of feet) {
          const wx = comx + c.hx * -0.16 + lx * f.side * 0.12, wz = comz + c.hz * -0.16 + lz * f.side * 0.12;
          const m = capLen(wx - f.planted[0], wz - f.planted[1], 0.9 * dt);
          f.planted[0] += m[0]; f.planted[1] += m[1];
        }
      }

      // ---- legs: drive each sole toward where it should be
      for (const f of feet) {
        getV(f.shin, sv);
        if (onKnees) {
          // folded under him: thighs a little forward of the hips, shins flat behind, knees apart
          // and he sinks back toward his heels as it goes out of him
          const sag = clamp(c.kneelT / c.kneelMax, 0, 1) * (1 - 0.6 * coord);
          const a = 0.36 + 0.42 * sag + 0.08 * Math.sin(S.clock * 0.9 + c.phase[f.side === 1 ? 0 : 1]) * (1 - coord);
          // set by the world, not by his hips: knee on the ground ahead of the hip, whichever way his hips are tipped
          // (they are still coming upright when he has just pushed himself up)
          rot(conj(pq), [c.hx * Math.sin(a) + lx * f.side * 0.1, -Math.cos(a), c.hz * Math.sin(a) + lz * f.side * 0.1], loc);
          const tl = Math.hypot(loc[0], loc[1], loc[2]) || 1;
          thighDir(f, loc[0] / tl, loc[1] / tl, loc[2] / tl);
          joints[f.shin].SetTargetAngle(a + Math.PI / 2);
          continue;
        }
        if (f.swing) {
          const u = clamp(f.t, 0, 1), e = u * u * (3 - 2 * u);
          const out = TUNE.bulge * Math.sin(Math.PI * u) * f.side;   // it swings out around the other leg, not through it
          f.ik[0] = f.from[0] + (f.to[0] - f.from[0]) * e + lx * out;
          f.ik[2] = f.from[2] + (f.to[1] - f.from[2]) * e + lz * out;
          f.ik[1] = gS + Math.max(f.lift * Math.sin(Math.PI * u), u < TUNE.land ? 0.035 : 0) - (u > TUNE.land ? 0.045 * (u - TUNE.land) / (1 - TUNE.land) : 0); // aimed a little under the ground, so it arrives
          const k = TUNE.swingK, cdamp = 170 * Math.sqrt(TUNE.swingK / 1900);
          const F = [k * (f.ik[0] - f.p[0]) - cdamp * sv[0], k * (f.ik[1] - f.p[1]) - cdamp * sv[1], k * (f.ik[2] - f.p[2]) - cdamp * sv[2]];
          const l = Math.hypot(F[0], F[1], F[2]), m = l > TUNE.swingMax ? TUNE.swingMax / l : 1;
          // his hips swing the leg, so whatever moves the foot pushes back on his hips at the same point
          const sx3 = F[0] * m * c.support, sy3 = (F[1] * m - (f.t > 1 ? 160 : 0)) * c.support, sz3 = F[2] * m * c.support;
          force(f.shin, sx3, sy3, sz3, f.p);
          // ...and on his trunk as a whole, hips and chest in proportion to their weight, so the push of a swinging
          // leg turns his body a little rather than whipping his hips round under it
          { const ps = TUNE.swingHip; force(IDX.pelvis, -sx3 * ps, -sy3 * ps, -sz3 * ps, f.p); force(IDX.chest, -sx3 * (1 - ps), -sy3 * (1 - ps), -sz3 * (1 - ps), f.p); }
        } else {
          // Nothing pins the foot he stands on: his weight and the grip of the ground do. If it slides, it slides.
          if (f.gap < 0.03) { f.planted[0] += (f.p[0] - f.planted[0]) * Math.min(1, dt * 30); f.planted[1] += (f.p[2] - f.planted[1]) * Math.min(1, dt * 30); }
          f.ik[0] = f.planted[0]; f.ik[1] = gS; f.ik[2] = f.planted[1];
        }
        legIK(f, f.ik);
      }
      upperBody(imb, dt);

      // ---- bookkeeping, and the ways this ends
      if (wounded) {
        S.onFeet += dt;
        S.stumbled += Math.hypot(comx - c.lastCom[0], comz - c.lastCom[1]);
      }
      c.lastCom[0] = comx; c.lastCom[1] = comz;
      const footDist = (f) => f.swing ? Math.hypot(comx - f.p[0], comz - f.p[2]) : Math.hypot(comx - f.planted[0], comz - f.planted[1]);
      const nearest = Math.min(footDist(fl), footDist(fr));
      getQ(IDX.chest, tmpQ);
      const tilt = 1 - 2 * (tmpQ[0] * tmpQ[0] + tmpQ[2] * tmpQ[2]);
      if (!S.alive || S.ko) return startFall(null, 'out');
      if (rising) {
        // Getting up: arms planted, hips up to the knees, then standing. It can give out halfway.
        if (c.riseT > c.riseFail || coord < 0.3) { events.push({ type: 'gaveout', pos: [pp[0], pp[1], pp[2]] }); return startFall(null, 'gave out'); }
        if (c.riseT > 2.7 && pp[1] - gS > H_STAND - 0.16) {
          S.mode = 'balance'; S.getups++; c.offT = 0; c.stepCool = 0.2;
          for (const f of feet) { f.swing = false; f.planted = [f.p[0], f.p[2]]; }
          events.push({ type: 'up', pos: [pp[0], pp[1], pp[2]] });
        } else if (c.riseT > 5) return startFall(null, 'gave out');
        return;
      }
      // Held in a pose no one could hold: hips well off the feet, or the body tipped far over, for more than a moment.
      c.offT = !kneel && (nearest > 0.46 || tilt < 0.8) ? c.offT + dt : Math.max(0, c.offT - 2 * dt);
      const why = nearest > (kneel && !c.gettingUp ? 0.5 : 0.7) ? 'reach' : c.offT > 0.3 ? 'lean' : capDist > 2.4 ? 'capture' : tilt < 0.45 && !c.gettingUp ? 'tilt' : pp[1] - gS < (c.gettingUp ? 0.17 : kneel ? 0.3 : 0.52) ? 'height' : '';   // (sitting back on his heels on the way up is not a fall)
      const toKnees = () => {
        S.mode = 'kneel'; S.kneels++;
        c.kneelT = 0; c.kneelMax = 1.6 + 3.2 * rand();
        for (const f of feet) { f.swing = false; f.kneeDown = false; f.planted = [f.p[0], f.p[2]]; }
        events.push({ type: 'kneel', pos: [pp[0], pp[1], pp[2]] });
      };
      // His hips have dropped but his feet are still under him and he is not going anywhere: his legs have
      // given, and he comes down on his knees rather than toppling.
      if (why === 'height' && !kneel && wounded && nearest < 0.45 && Math.hypot(vx, vz) < 1.4 && tilt > 0.75) return toKnees();
      if (why) return startFall(null, why);
      if (c.airT > 0.3) return startFall(null, 'air');       // nothing under him for a third of a second
      if (S.paralysed) return startFall(null, 'spine');
      c.legT = !kneel && (fl.broken >= 3 || fr.broken >= 3) ? c.legT + dt : 0;
      if (c.legT > 0.35) return startFall(null, 'leg');      // a shattered leg holds nothing
      const speed = Math.hypot(vx, vz);
      if (onKnees && speed > 2.0) return startFall(null, 'thrown'); // knocked off his knees
      if (kneel) {
        c.kneelT += dt;
        if (onKnees && (c.gettingUp ? c.kneelT > 0.7 && tilt > 0.9 && coord > 0.3 : c.kneelT > Math.min(c.kneelMax, 1.4) && coord > 0.52 && S.bleed < 0.5) && c.grip > 0.9 && canStand()) {
          // Not dying, just dropped: he gets a foot under him and stands back up.
          S.mode = 'rise'; c.riseT = 1.9; c.riseFail = 9; c.support = 1; c.hT = pp[1]; c.offT = 0; c.buckle = -1.5;
          for (const f of feet) { f.swing = false; f.planted = [f.p[0], f.p[2]]; }
          if (!c.gettingUp) events.push({ type: 'rise', pos: [pp[0], pp[1], pp[2]], fromKnees: true });
          c.gettingUp = false;
        } else if (coord < 0.2 || c.kneelT > c.kneelMax) {
          const s = rand() < 0.5 ? 1 : -1, side = rand() < 0.45;
          startFall(side ? [lx * s * 28, lz * s * 28] : [c.hx * 30, c.hz * 30], 'slump'); // slump sideways or pitch forward
        }
      } else if (wounded && speed < 1.5 && (coord < 0.5 || (c.buckle > 0 && coord < 0.72 && c.buckleDip > 0.24))) { // nobody drops to his knees while being thrown
        toKnees();
      }
    }

    // Losing his feet but still in it: his legs give way under him instead of vanishing, he throws a foot
    // out the way he is going, his hands go for the ground, and he keeps his head off it.
    function fightFall(k, dt) {
      const c = ctl, S = state;
      legGaps(feet[0]); legGaps(feet[1]);
      const touch = Math.min(feet[0].gap, feet[0].kgap, feet[1].gap, feet[1].kgap);
      c.grip += clamp((touch < 0.03 ? 1 : 0) - c.grip, -dt / 0.09, dt / 0.05);
      // Legs that are folding still take some of his weight and slow the drop, while they are on the ground.
      // Never all of it: he is going down. This fades out within a second.
      // A leg can only push along its own line, from where it meets the ground to the hip, and only while it
      // reaches. So a man leaning far out over his feet gets very little holding him up and a shove outward,
      // which is what happens. Nothing rights his body: there is no way back from here.
      const hold = k * clamp(1 - c.fallT / (0.45 + 0.6 * k), 0, 1);
      if (hold > 0) for (const f of feet) {
        const knee = f.kgap < 0.03, foot = f.gap < 0.03;
        if (!knee && !foot) continue;
        footPoint(f);
        const from = knee ? f.k : f.p, reach = knee ? L1 + 0.1 : LEG_REACH + 0.08;
        rot(pq, [0, HIP_Y, f.side * HIP_Z], hip);
        const sx = pp[0] + hip[0] - from[0], sy = pp[1] + hip[1] - from[1], sz = pp[2] + hip[2] - from[2], len = Math.hypot(sx, sy, sz) || 1;
        if (len > reach || sy / len < 0.25) continue;          // out of reach, or lying nearly along the ground
        const along = (pv[0] * sx + pv[1] * sy + pv[2] * sz) / len;                       // how fast the leg is being shortened (-) or lengthened (+)
        const F = clamp(MASS * G * 0.3 - 240 * along, 0, MASS * G * 0.45) * hold * (1 - 0.7 * f.hurt);
        pushPair(IDX.pelvis, f.shin, from, F * sx / len, F * sy / len, F * sz / len);
      }
      // which way he is going, as his hips see it (forward is -X, his left is +Z)
      rot(conj(pq), [c.fallDir[0], 0, c.fallDir[1]], loc);
      const fx = loc[0], fz = loc[2], back = Math.max(0, fx);
      const flat = clamp((0.42 - (pp[1] - groundY(pp[0], pp[2]))) / 0.2, 0, 1);                     // hips on the ground: legs let go
      feet.forEach((f, i) => {
        let x, z, knee;
        if (i === c.lead) { x = fx * 0.95; z = fz * 0.95 + f.side * 0.08; knee = 0.95 - 0.65 * back; } // thrown out to catch him
        else { x = fx * 0.15 - 0.3 * (1 - back); z = f.side * 0.1; knee = 1.65; }                    // folding under him
        x *= 1 - flat; knee *= 1 - 0.75 * flat;
        const l = Math.hypot(x, 1, z);
        thighDir(f, x / l, -1 / l, z / l);
        joints[f.shin].SetTargetAngle(knee);
      });
      // the same, as his chest sees it: hands toward where the ground is coming from
      getQ(IDX.chest, tmpQ);
      rot(conj(tmpQ), [c.fallDir[0], 0, c.fallDir[1]], loc);
      const ax = loc[0], az = loc[2], air = c.grip < 0.3 && c.fallT > 0.35 ? 1 : 0;
      setTarget(IDX.chest, quatAxis(0, 1, 0, 0.12 + 0.55 * Math.max(0, ax)));  // going backward he curls
      setTarget(IDX.head, quatAxis(0, 1, 0, ax > 0 ? 0.7 * ax : 0.5 * ax));    // chin hard to his chest going back, head up going forward
      // Keeping his head off the ground is a reflex: his neck works as hard as it can for as long as he is awake.
      tone[IDX.head] = Math.max(tone[IDX.head], 0.95);
      if (c.flinch > 0) return;
      for (const side of [1, -1]) {
        const toward = clamp(az * side, -1, 1);                                // falling to this arm's side
        const wave = air * 0.55 * Math.sin(S.clock * 11 + side * 1.7);         // nothing under him: they windmill
        const fwd = clamp(-ax * 1.25, -0.8, 1.3) + 0.15 + wave;
        const inward = -0.25 - 0.9 * Math.max(0, toward) + 0.3 * Math.max(0, -toward);
        setTarget(side === 1 ? IDX.uarm_l : IDX.uarm_r, armQ(fwd, inward, side));
        joints[side === 1 ? IDX.larm_l : IDX.larm_r].SetTargetAngle(-0.35 - 0.3 * air);
      }
    }

    // Getting up off the ground. Nothing lifts him: a hand pushes its shoulder and the ground apart, a knee or a
    // foot pushes his hips and the ground apart, each along its own line, and that is all. On his back he
    // first rolls over, by planting one foot and driving that hip up; then he pushes up onto hands and knees;
    // then he brings his body upright over his knees, and from there he stands the ordinary way.
    const hand = [[0, 0, 0], [0, 0, 0]], shoulder = [[0, 0, 0], [0, 0, 0]];
    // A limb on the ground pushes a part of his trunk: the force acts on the trunk along a line through the
    // point where the limb meets the ground, and the limb is pushed into the ground there by the same amount.
    // (His joints carry it between the two; a real limb does the same.) No ground under the limb, no push.
    function pushFrom(limb, at, part, fx, fy, fz) {
      tv.Set(fx, fy, fz); tr.Set(at[0], at[1], at[2]);
      bi.AddForce(ids[part], tv, tr, Jolt.EActivation_Activate);
      force(limb, -fx, -fy, -fz, at);
    }
    function getUp(dt) {
      const c = ctl, S = state, coord = clamp(S.strength, 0, 1);
      c.upT += dt; c.support = 1;
      for (let i = 0; i < n; i++) bi.ActivateBody(ids[i]);   // a body that has lain still is asleep to the engine; his muscles alone do not wake it
      if (!S.alive || S.ko) return startFall(null, 'out');
      if (c.upT > c.riseFail * 2.2 || coord < 0.3 || c.upT > 8) { events.push({ type: 'gaveout', pos: [pp[0], pp[1], pp[2]] }); return startFall(null, 'gave out'); }
      const fl = feet[0], fr = feet[1];
      footPoint(fl); footPoint(fr); legGaps(fl); legGaps(fr);
      const g0 = groundY(pp[0], pp[2]);
      getQ(IDX.chest, tmpQ);
      const front = rot(tmpQ, [-1, 0, 0], [0, 0, 0]), faceDown = front[1] < (c.prone ? 0.25 : -0.45);   // once he is face down it takes a clear turn onto his side to undo it
      upperBody(0, dt);
      // where his hands and shoulders are
      [1, -1].forEach((side, k) => {
        const ua = side === 1 ? IDX.uarm_l : IDX.uarm_r, la = side === 1 ? IDX.larm_l : IDX.larm_r;
        getP(la, tmpP); getQ(la, sq); rot(sq, UP, v3);
        hand[k][0] = tmpP[0] - 0.11 * v3[0]; hand[k][1] = tmpP[1] - 0.11 * v3[1]; hand[k][2] = tmpP[2] - 0.11 * v3[2];
        getP(ua, tmpP); getQ(ua, sq); rot(sq, UP, v3);
        shoulder[k][0] = tmpP[0] + 0.15 * v3[0]; shoulder[k][1] = tmpP[1] + 0.15 * v3[1]; shoulder[k][2] = tmpP[2] + 0.15 * v3[2];
      });

      // Each time he loses it and ends up off his front again counts against him: twice, and he has nothing left
      // for this attempt. (Otherwise he would thrash until the clock ran out.)
      if (c.prone && !faceDown) c.flops++;
      c.prone = faceDown;
      if (c.flops >= 3) { events.push({ type: 'gaveout', pos: [pp[0], pp[1], pp[2]] }); return startFall(null, 'gave out'); }
      if (!faceDown && c.upStage === 1 && cp[1] - g0 < 0.3) {
        // ---- on his back or his side: roll over. One knee comes up, that foot is planted, and it drives its hip.
        const side = c.rollSide, f = side === 1 ? fl : fr, other = side === 1 ? fr : fl;
        // knee up and foot planted; then, as it pushes, that knee is thrown across to the other side and its weight
        // carries his hips round after it
        const over = clamp((c.rollT - 0.45) / 0.3, 0, 1);
        { const x = -Math.sin(1.05), y = -Math.cos(1.05), z = side * (0.15 - 1.1 * over), l = Math.hypot(x, y, z); thighDir(f, x / l, y / l, z / l); }
        joints[f.shin].SetTargetAngle(2.2 - 0.7 * over);
        thighDir(other, 0, -1, -side * 0.05);
        joints[other.shin].SetTargetAngle(0.1);
        setTarget(IDX.chest, quatMul(quatAxis(0, 1, 0, 0.1), quatAxis(1, 0, 0, -side * 0.4)));           // he turns his shoulders into it
        setTarget(side === 1 ? IDX.uarm_l : IDX.uarm_r, armQ(1.2, 0.9, side));                             // that arm thrown across with it
        joints[side === 1 ? IDX.larm_l : IDX.larm_r].SetTargetAngle(-0.6);
        setTarget(side === 1 ? IDX.uarm_r : IDX.uarm_l, armQ(1.0, 0.7, -side));                            // the other folded across his chest, out of the way of the roll
        joints[side === 1 ? IDX.larm_r : IDX.larm_l].SetTargetAngle(-1.9);
        // It pushes only until his hips are going over; the rest of the roll is his own weight.
        const hipsUp = rot(pq, [-1, 0, 0], [0, 0, 0])[1];                                                  // 1 with his hips flat on their back
        if (c.rollT > 0.3 && hipsUp > 0.2 && f.gap < 0.05 && Math.hypot(f.c[0] - pp[0], f.c[2] - pp[2]) < 0.78) {
          // that foot pushes down and away, and its hip comes up and over
          rot(pq, [0, 0, -side], v3);                                                                      // from this hip toward the other
          const F = MASS * G * 0.95 * (0.4 + 0.6 * coord) * (1 - 0.6 * f.hurt) * clamp((c.rollT - 0.3) / 0.2, 0, 1);
          pushFrom(f.shin, f.c, IDX.pelvis, v3[0] * F * 0.7, F, v3[2] * F * 0.7);
          // and the hand on that side, if it is on the ground beside him, pushes that shoulder up and over
          const k = side === 1 ? 0 : 1, la = side === 1 ? IDX.larm_l : IDX.larm_r;
          if (hand[k][1] - 0.04 - groundY(hand[k][0], hand[k][2]) < 0.05 && limp[la] < 0.5 && Math.hypot(hand[k][0] - shoulder[k][0], hand[k][2] - shoulder[k][2]) < 0.5) {
            const Fh = MASS * G * 0.4 * (0.4 + 0.6 * coord) * clamp((c.rollT - 0.3) / 0.2, 0, 1);
            pushFrom(la, hand[k], IDX.chest, v3[0] * Fh * 0.5, Fh, v3[2] * Fh * 0.5);
          }
        }
        c.rollT += dt;
        if (c.rollT > 1.3) { c.rollSide = -c.rollSide; c.rollT = -0.2; }                                   // a breath, then the other side                                      // not going over this way: try the other
        c.chT = cp[1]; c.hT = pp[1]; c.upStage = 1; c.stageT = 0;
        return;
      }

      // ---- face down: push up onto hands and knees, bring his feet under him one at a time, and stand from the crouch
      // His hands come in beside his shoulders with the elbows bent, and the arms straighten as his chest comes up.
      const lifted = clamp((cp[1] - g0 - 0.16) / 0.26, 0, 1);
      for (const side of [1, -1]) {
        setTarget(side === 1 ? IDX.uarm_l : IDX.uarm_r, armQ(0.25 + 1.1 * lifted, -1.05 + 0.85 * lifted, side));
        joints[side === 1 ? IDX.larm_l : IDX.larm_r].SetTargetAngle(-2.2 + 1.9 * lifted);
      }
      setTarget(IDX.chest, quatAxis(0, 1, 0, 0.05));
      setTarget(IDX.head, quatAxis(0, 1, 0, -0.35));
      rot(tmpQ, UP, v3);
      const hdl = Math.hypot(v3[0], v3[2]) || 1, hdx = v3[0] / hdl, hdz = v3[2] / hdl;               // which way his head is
      const lfx = hdz, lfz = -hdx;                                                                    // his left, facing that way
      // A hand, a knee or a foot is pulled to where he wants it by his own body: the pull on it is matched by the
      // opposite pull on his trunk, at the same point.
      const place = (limb, at, tx, ty, tz, part, max, gain = 1) => {
        getV(limb, sv);
        const fx = gain * 700 * (tx - at[0]) - 45 * sv[0], fy = ty === null ? 0 : 900 * (ty - at[1]) - 45 * sv[1], fz = gain * 700 * (tz - at[2]) - 45 * sv[2];
        const l = Math.hypot(fx, fy, fz), k = l > max ? max / l : 1;
        force(limb, fx * k, fy * k, fz * k, at);
        tv.Set(-fx * k, -fy * k, -fz * k); tr.Set(at[0], at[1], at[2]);
        bi.AddForce(ids[part], tv, tr, Jolt.EActivation_Activate);
      };
      [1, -1].forEach((side, k) => place(side === 1 ? IDX.larm_l : IDX.larm_r, hand[k], shoulder[k][0] + hdx * 0.03, null, shoulder[k][2] + hdz * 0.03, IDX.chest, 160));

      // which stage: 1 up onto hands and knees; 2 he rocks his hips back toward his heels; 3 he brings his body upright
      // over his knees. From there he is kneeling, and stands the way he does from any kneel.
      const kmx = (fl.k[0] + fr.k[0]) / 2, kmz = (fl.k[2] + fr.k[2]) / 2;
      const hipsBack = -((pp[0] - kmx) * hdx + (pp[2] - kmz) * hdz);                                  // how far his hips are behind his knees
      getQ(IDX.chest, tmpQ);
      const tiltUp = 1 - 2 * (tmpQ[0] * tmpQ[0] + tmpQ[2] * tmpQ[2]);                                 // 1 when his chest is upright
      // He does not go on until he is properly on hands and knees: both knees down and his chest up, and held for a moment.
      const based = fl.kgap < 0.04 && fr.kgap < 0.04 && pp[1] - g0 > 0.4 && cp[1] - g0 > 0.33;
      c.baseT = based ? c.baseT + dt : 0;
      if (c.upStage === 1 && c.upT > 0.8 && c.baseT > 0.15) { c.upStage = 2; c.stageT = 0; }
      // and if he loses it on the way (a knee comes off the ground, or he drops), he goes back to hands and knees and tries again
      c.lostT = c.upStage >= 2 && (fl.kgap > 0.08 || fr.kgap > 0.08 || pp[1] - g0 < 0.3) ? c.lostT + dt : 0;
      if (c.lostT > 0.25) { c.upStage = 1; c.stageT = 0; c.baseT = 0; c.lostT = 0; c.chT = cp[1]; c.hT = pp[1]; c.rollT = -0.5; }
      if (c.upStage === 2 && (hipsBack > 0.2 || c.stageT > 0.9)) { c.upStage = 3; c.stageT = 0; }
      c.stageT += dt;
      if (c.upStage >= 2 && c.stageT > 3) { events.push({ type: 'gaveout', pos: [pp[0], pp[1], pp[2]] }); return startFall(null, 'gave out'); }

      // legs: knees under his hips, thighs straight down whichever way his hips are tipped, shins flat behind
      for (const f of feet) {
        const fwd = c.upStage === 1 ? 0.12 : 0.55;                                                     // knee ahead of the hip: more so as his hips go back
        rot(conj(pq), [hdx * fwd + lfx * f.side * 0.1, -1, hdz * fwd + lfz * f.side * 0.1], loc);
        const tl = Math.hypot(loc[0], loc[1], loc[2]) || 1;
        thighDir(f, loc[0] / tl, loc[1] / tl, loc[2] / tl);
        joints[f.shin].SetTargetAngle(c.upStage === 1 ? 1.6 : 1.9);
        if (c.upStage === 1) {
          rot(pq, [0, HIP_Y, f.side * HIP_Z * 1.3], hip);
          place(f.shin, f.k, pp[0] + hip[0] + hdx * 0.06, null, pp[2] + hip[2] + hdz * 0.06, IDX.pelvis, 160);
        }
      }

      // his chest on his hands, for as long as they reach the ground
      c.chT = Math.min(g0 + 0.43, c.chT + 0.75 * dt);
      const needC = clamp(0.5 * MASS * G + 5000 * (c.chT - cp[1]) - 700 * cv[1], 0, 0.8 * MASS * G);
      const hs = [];
      [1, -1].forEach((side, k) => {
        const la = side === 1 ? IDX.larm_l : IDX.larm_r;
        if (hand[k][1] - 0.04 - groundY(hand[k][0], hand[k][2]) > 0.05) return;        // hand not on the ground
        if (Math.hypot(hand[k][0] - shoulder[k][0], hand[k][2] - shoulder[k][2]) > 0.3 || limp[la] > 0.5 || limp[side === 1 ? IDX.uarm_l : IDX.uarm_r] > 0.5) return; // out from under him, or an arm that will not take weight
        hs.push([la, hand[k]]);
      });
      // rocking back, his hands push him backward as well as up
      const shove = c.upStage === 2 ? 260 : c.upStage === 3 ? 90 : 0;
      // He does not start to lift on one hand when he has two that work: he gets both under him first.
      const armsOk = [0, 1].filter((k) => limp[k === 0 ? IDX.larm_l : IDX.larm_r] < 0.5 && limp[k === 0 ? IDX.uarm_l : IDX.uarm_r] < 0.5).length;
      const ready = hs.length >= Math.max(1, armsOk) || c.upStage > 1 || cp[1] - g0 > 0.3;
      if (!ready) c.chT = cp[1];
      for (const [la, at] of ready ? hs : []) {
        const Fv = Math.min(needC / hs.length, MASS * G * 0.55 * (0.4 + 0.6 * coord)), Fh = Math.min(shove / hs.length, Fv * 0.55);
        pushFrom(la, at, IDX.chest, -hdx * Fh, Fv, -hdz * Fh);
      }

      // his hips on his knees and the balls of his feet: shared so that what holds him is under him
      // (his hips never go up ahead of his chest: head-down, his knees cannot stay under him)
      c.hT = Math.min(g0 + (c.upStage === 1 ? 0.47 : 0.5), c.hT + 0.6 * dt, Math.max(c.hT - 1.5 * dt, cp[1] + 0.03));
      const needP = clamp(0.6 * MASS * G + 5000 * (c.hT - pp[1]) - 700 * pv[1], 0, 1.0 * MASS * G);
      const sup = [];
      for (const f of feet) {
        const dx = f.c[0] - f.k[0], dz = f.c[2] - f.k[2], d2 = dx * dx + dz * dz || 1;
        const along = clamp(((pp[0] - f.k[0]) * dx + (pp[2] - f.k[2]) * dz) / d2, 0, 0.85);            // 0 over the knee, 1 over the foot
        const kd = Math.hypot(f.k[0] - pp[0], f.k[2] - pp[2]);
        if (f.kgap < 0.05 && kd < 0.56 && (c.upT < 0.6 || kd < 0.42)) sup.push([f, f.k, 1 - along]);
        if (c.upStage >= 2 && f.gap < 0.05 && along > 0.05) sup.push([f, f.c, along]);
      }
      // Nor does he lift his hips on one knee when he has two legs that work: he gets both knees under him first.
      const kneesDown = sup.filter((q) => q[1] === q[0].k).length, legsOk = feet.filter((f) => f.broken < 2).length;
      const legsReady = c.upStage > 1 || kneesDown >= Math.max(1, legsOk) || pp[1] - g0 > 0.34;
      if (!legsReady) c.hT = pp[1];
      let wsum = 0;
      for (const q of sup) wsum += q[2];
      if (wsum > 0 && legsReady) for (const [f, at, wgt] of sup) pushFrom(f.shin, at, IDX.pelvis, 0, Math.min(needP * wgt / wsum, MASS * G * 0.7 * (1 - 0.5 * f.hurt)), 0);

      // From stage 2 on his legs draw his hips back toward his heels and hold them there (his knees are pushed
      // forward against the ground by the same amount). Without this his weight stays in front of his knees and
      // he can only tip onto his face when his hands leave the ground.
      if (c.upStage >= 2) {
        const want = c.upStage === 3 && tiltUp > 0.6 ? 0.15 : 0.27;
        const vb = -(pv[0] * hdx + pv[2] * hdz);
        const F = clamp(1800 * (want - hipsBack) - 220 * vb, -150, 520) * (0.4 + 0.6 * coord);
        const kn = feet.filter((f) => f.kgap < 0.05);
        for (const f of kn) pushPair(IDX.pelvis, f.shin, f.k, -hdx * F / kn.length, 0, -hdz * F / kn.length);
      }

      // stage 3: his back and hips straighten. His knees have to hold the ground against it, so it is no stronger
      // than a man's hips are.
      if (c.upStage === 3) {
        const tt = rightingTorque(IDX.chest, 520 * (0.5 + 0.5 * coord), 70, 0, 0, [0, 0, 0]);
        const tm = Math.hypot(tt[0], tt[2]), lim = 230, k = tm > lim ? lim / tm : 1, tx2 = tt[0] * k, tz2 = tt[2] * k;
        const kn = feet.filter((f) => f.kgap < 0.05);
        if (kn.length) {
          torque(IDX.chest, tx2 * 0.6, 0, tz2 * 0.6); torque(IDX.pelvis, tx2 * 0.4, 0, tz2 * 0.4);
          for (const f of kn) {
            const rx = pp[0] - f.k[0], ry = pp[1] - f.k[1], rz = pp[2] - f.k[2], r2 = rx * rx + ry * ry + rz * rz, sh = 1 / kn.length;
            pushPair(IDX.pelvis, f.shin, f.k, (ry * tz2) / r2 * sh, (rz * tx2 - rx * tz2) / r2 * sh, (-ry * tx2) / r2 * sh);
          }
        }
      }

      // upright on his knees: from here it is an ordinary kneel, and he gets a foot under him and stands
      if (c.upStage === 3 && tiltUp > 0.8 && c.stageT > 0.3) {
        c.hx = hdx; c.hz = hdz;
        rot(pq, [-1, 0, 0], v3);
        const l = Math.hypot(v3[0], v3[2]);
        if (l > 0.5) { c.hx = v3[0] / l; c.hz = v3[2] / l; }
        S.mode = 'kneel'; c.gettingUp = true; c.kneelT = 0; c.kneelMax = 4; c.hT = pp[1];
        for (const f of feet) { f.swing = false; f.kneeDown = true; f.planted = [f.p[0], f.p[2]]; }
      }
    }

    // On the ground: either struggling or gone.
    function grounded(dt) {
      const c = ctl, S = state, t = S.clock;
      c.support = Math.max(0, c.support - dt / 0.14);
      const awake = S.alive && !S.ko;
      if (!awake) c.fight = 0;
      // Going down, he is still working: it wanes over a couple of seconds, and faster once he has landed.
      const fight = S.mode === 'fall' ? c.fight * clamp(1 - (c.fallT - 1.3) / 1.2, 0, 1) * (c.settle > 0.1 ? 0.5 : 1) : 0;
      const base = awake ? 0.1 + 0.32 * S.strength : 0;
      for (let i = 1; i < n; i++) {
        const z = PARTS[i].zone, want = Math.max(base, fight * (z === 'arm' ? 0.85 : z === 'thigh' || z === 'shin' ? 0.75 : 0.7));
        tone[i] += clamp(want - tone[i], -(S.alive ? 3 : 1.1) * dt, 2 * dt);
      }
      if (fight > 0.12) fightFall(fight, dt);
      else if (awake) {
        // legs work weakly against the ground, out of step with each other
        for (const f of feet) {
          const ph = t * (1.1 + 0.5 * S.strength) + c.phase[f.side === 1 ? 0 : 1];
          setTarget(f.thigh, quatAxis(0, 1, 0, 0.35 + 0.4 * Math.sin(ph)));
          joints[f.shin].SetTargetAngle(0.7 + 0.6 * Math.sin(ph + 1.3));
        }
        upperBody(0, dt);
      }
      if (S.mode === 'fall') {
        c.fallT = (c.fallT || 0) + dt;
        // lying on something, wherever that is: the floor, a step, or hung up on the roof frame
        const low = pp[1] - groundY(pp[0], pp[2]) < 0.45 || state.restTimer > 0.7 || c.fallT > 4;
        c.settle = low && Math.hypot(pv[0], pv[1], pv[2]) < (c.fallT > 4 ? 1.2 : 0.6) ? c.settle + dt : 0;
        if (c.settle > 0.35) {
          S.mode = 'down'; S.downAt = S.time; c.settle = 0; c.fallT = 0;
          events.push({ type: 'down', pos: [cp[0], cp[1], cp[2]], onFeet: S.onFeet });
          // Will he try to get up? Only if he is awake, has the strength, has not already failed twice, and is on
          // level ground with room around him (not on the stairs, not hung on a frame).
          const g0 = groundY(pp[0], pp[2]);
          const level2 = [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].every(([dx, dz]) => Math.abs(groundY(pp[0] + dx, pp[2] + dz) - g0) < 0.05) && pp[1] - g0 < 0.5;
          // Strength here is what his blood allows; if he is only dazed he lies there until his head clears.
          const able = clamp((S.blood - 10) / 70, 0, 1) * (1 - 0.3 * Math.min(1, S.stun));
          if (awake && able > 0.42 && c.riseTries < 2 && level2 && canStand()) c.riseAt = S.time + 0.9 + 1.6 * rand() + 2.5 * Math.max(0, S.stun - 0.25);
          else { c.riseAt = 0; S.spent = true; }
        }
      } else if (S.mode === 'down' && c.riseAt > 0 && S.time > c.riseAt) {
        c.riseAt = 0;
        if (!awake || S.strength < 0.36 || !canStand()) { S.spent = true; return; }
        // Which way is he lying? On his back he sits up facing his feet; on his front he pushes up facing his head.
        getQ(IDX.chest, tmpQ);
        const faceUp = rot(tmpQ, [-1, 0, 0], v3)[1] > 0;
        const hd = getP(IDX.head, tmpP), dx = hd[0] - pp[0], dz = hd[2] - pp[2], l = Math.hypot(dx, dz) || 1, sgn = faceUp ? -1 : 1;
        c.hx = sgn * dx / l; c.hz = sgn * dz / l;
        S.mode = 'rise'; c.riseT = 0; c.riseTries++; c.support = 1; c.offT = 0; c.buckle = 0; c.kneelT = 0;
        c.riseFrom = Math.max(0.12, pp[1] - groundY(pp[0], pp[2])); c.hT = pp[1];
        c.upT = 0; c.rollT = 0; c.chT = cp[1]; c.gettingUp = false; c.upStage = 1; c.stageT = 0; c.baseT = 0; c.lostT = 0; c.prone = false; c.flops = 0; c.rollSide = rand() < 0.5 ? 1 : -1;
        // The weaker he is, the likelier it gives out partway. A bad leg makes it worse.
        c.riseFail = rand() < clamp((0.75 - S.strength) * 1.6 + 0.35 * c.legWound, 0, 0.9) ? 0.9 + rand() * 1.2 : 9;
        for (const f of feet) { footPoint(f); f.swing = false; f.planted = [f.p[0], f.p[2]]; }
        c.lastCom[0] = pp[0]; c.lastCom[1] = pp[2];
        events.push({ type: 'rise', pos: [pp[0], pp[1], pp[2]] });
      }
    }

    function pre(dt) {
      events.length = 0;
      while (pending.length) events.push(pending.shift());
      const S = state, c = ctl;
      S.clock += dt;
      if (S.touched) S.time += dt;

      // vitals
      let rate = 0;
      if (S.alive) {
        for (const wd of wounds) { const d = Math.min(wd.rate * dt, wd.left); wd.left -= d; S.blood -= d; if (wd.left > 0) rate += wd.rate; }
        S.blood = Math.max(0, S.blood);
        if (S.blood <= 0) die('Bled out');
      }
      S.bleed = rate;
      S.stun = Math.max(0, S.stun - 0.2 * dt);
      if (!S.alive || S.ko) S.spent = true;
      S.strength = S.alive && !S.ko ? clamp((S.blood - 10) / 70, 0, 1) * (1 - 0.75 * Math.min(1, S.stun)) : 0;
      c.flinch -= dt; c.lookDown -= dt;
      if (c.clutch && S.clock > c.clutchEnd) c.clutch = null;

      getP(IDX.pelvis, pp); getV(IDX.pelvis, pv); getQ(IDX.pelvis, pq); getP(IDX.chest, cp); getV(IDX.chest, cv);
      if (S.mode === 'balance' || S.mode === 'kneel' || S.mode === 'rise') {
        for (let i = 1; i < n; i++) {
          const leg = PARTS[i].zone === 'thigh' || PARTS[i].zone === 'shin';
          const want = leg ? 0.95 : 0.35 + 0.65 * S.strength;
          tone[i] += clamp(want - tone[i], -3 * dt, 3 * dt);
        }
        if (S.mode === 'rise' && c.riseT < 1.9) getUp(dt); else balance(dt);
      } else grounded(dt);
      applyTone();

    }
    // after the world has moved: what landed on what
    function post(dt) {
      const S = state, c = ctl;

      // landings
      let moving = 0;
      for (let i = 0; i < n; i++) {
        getV(i, sv);
        const dvx = sv[0] - vPrev[i * 3], dvy = sv[1] - vPrev[i * 3 + 1] + G * dt, dvz = sv[2] - vPrev[i * 3 + 2];
        vPrev[i * 3] = sv[0]; vPrev[i * 3 + 1] = sv[1]; vPrev[i * 3 + 2] = sv[2];
        const dv = Math.hypot(dvx, dvy, dvz);
        moving = Math.max(moving, Math.hypot(sv[0], sv[1], sv[2]));
        cooldown[i] -= dt;
        const onGround = S.mode === 'fall' || S.mode === 'down';
        // (for a while after a hit, a part only counts as landing if it is actually down at the ground)
        const landed = cooldown[i] <= 0 || cooldown[i] < 0.33 && (getP(i, tmpP), tmpP[1] - groundY(tmpP[0], tmpP[2]) < PARTS[i].r + PARTS[i].hh + 0.1);
        const p = PARTS[i], leg = p.zone === 'thigh' || p.zone === 'shin';
        // on his feet, a part that changes speed this sharply was run into: by the ball, or by somebody else
        const crash = !onGround && cooldown[i] <= 0 && dv > (leg ? 3.8 : 2.1);
        if (crash || S.touched && onGround && dv > 2.2 && landed) {
          cooldown[i] = 0.18;
          if (crash) { S.touched = true; S.crashes++; S.rest = ''; c.flinch = 0.2; S.stun = Math.min(1.6, S.stun + dv * (p.zone === 'chest' || p.zone === 'gut' ? 0.05 : 0.02)); }
          const dmg = dv * (p.zone === 'head' ? 5 : p.zone === 'chest' || p.zone === 'gut' ? 1.6 : 0.8);
          S.damage += dmg; S.impacts++;
          const at = pos(i);
          events.push({ type: 'impact', part: i, zone: p.zone, pos: at, dv, dmg, crash });
          // where on the part it landed: opposite the way the ground pushed it
          getQ(i, tmpQ);
          rot(conj(tmpQ), [-dvx / dv, -dvy / dv, -dvz / dv], v3);
          for (const [bone, share] of bonesAt(i, v3)) load(bone, dv * share, at, crash ? 'crash' : 'fall');
          if (p.zone === 'head') load('neck', dv * 0.9, at, crash ? 'crash' : 'fall');
          if (p.zone === 'head') { S.stun = Math.min(1.6, S.stun + dv * 0.09); if (S.stun > 1.15) knockOut(); }
          // a blow this hard splits the skin: it bleeds, though not like a bullet hole
          if (dv > 5 && wounds.length < 5 && !wounds.some((w) => w.blunt && w.part === i)) wounds.push({ part: i, zone: p.zone, at: [v3[0] * p.r, v3[1] * p.hh, v3[2] * p.r], arterial: false, blunt: true, rate: Math.min(3, 0.8 + (dv - 5) * 0.35), left: Math.min(22, 4 + (dv - 5) * 2.5) });
        }
      }
      if (!S.touched) return;
      S.lowest = Math.min(S.lowest, pp[1]);
      S.drop = Math.max(0, level.start[1] + 0.93 - S.lowest - 0.85); // beyond simply ending up on the floor

      // On his feet, "at rest" means his body has stopped and no foot is in the air; arms still swinging
      // back to his sides do not hold the take open. On the ground, everything has to stop.
      const core = Math.max(Math.hypot(vPrev[0], vPrev[1], vPrev[2]), Math.hypot(vPrev[3], vPrev[4], vPrev[5]));
      // Shuffling his feet back together afterwards is tidying up, not part of the action, so it does not count as moving.
      const stepping = feet.some((f) => f.swing && !f.tidy), tidying = feet.some((f) => f.swing && f.tidy);
      const still = S.mode === 'balance' ? !stepping && core < (tidying ? 0.35 : 0.2) : moving < 0.15; // limbs are ignored while he is on his feet
      S.restTimer = still ? S.restTimer + dt : 0;
      const settled = S.restTimer > 1.1;
      // An unhurt man standing still has nothing left to do, so that wait is short; a dazed one gets longer.
      const standWait = S.stun > 0.05 ? 2.6 : 1.5;
      // How close the take is to being called, 0..1, so the screen can show a countdown instead of looking stuck.
      let wrap = 0;
      if (!S.alive) wrap = Math.min(S.restTimer / 1.1, (S.time - S.diedAt) / 1.6);
      else if (S.bleed > 0.01) wrap = 0;
      else if (S.mode === 'balance') wrap = S.restTimer / standWait;
      else if (S.mode === 'rise' || S.mode === 'down' && !S.spent) wrap = 0;                // he may yet get up
      else wrap = Math.max(S.restTimer / 1.1, S.mode === 'down' ? (S.time - S.downAt) / 3.5 : 0);
      S.wrap = clamp(wrap, 0, 1);
      {
        let end = '';
        if (!S.alive && settled && S.time - S.diedAt > 1.6) end = S.outcome;
        else if (S.alive && S.bleed <= 0.01 && (S.mode === 'fall' && settled || S.mode === 'down' && S.spent && (settled || S.time - S.downAt > 3.5) || S.mode === 'balance' && S.restTimer > standWait || S.ko && settled)) end = S.ko ? 'Out cold' : S.mode === 'balance' ? 'Still standing' : 'Down, alive';
        else if (S.time > 80) end = 'Time';
        if (end && !S.rest) events.push({ type: 'rest', outcome: end });
        S.rest = end;   // '' while anything may still happen to him
      }
    }

    reset();
    const me = {
      index, state, wounds, feet, ctl, events, hit, pos, pre, post,
      get present() { return present; },
      // put him on the lane at a spot, or take him off it altogether
      place(x, z) { start[0] = x; start[1] = groundY(x, z); start[2] = z; if (!present) { rag.AddToPhysicsSystem(Jolt.EActivation_Activate); present = true; } reset(); },
      remove() { if (present) { rag.RemoveFromPhysicsSystem(); present = false; } },
      asleep() { return !bi.IsActive(ids[0]) && !bi.IsActive(ids[1]); },
      transform(i, out) { // writes [x,y,z, qx,qy,qz,qw]
        getP(i, out);
        const q = bi.GetRotation(ids[i]);
        out[3] = q.GetX(); out[4] = q.GetY(); out[5] = q.GetZ(); out[6] = q.GetW();
        return out;
      },
      _debug: { joints, tone, impulse },
    };
    dummies.push(me);
    return me;
  }

  // ---- things to throw --------------------------------------------------------
  const balls = [];
  function addBall(r, mass) {
    const bs = new Jolt.BodyCreationSettings(new Jolt.SphereShape(r), new Jolt.RVec3(0, -50, 0), ident, Jolt.EMotionType_Dynamic, L_MOVING);
    bs.mFriction = 0.6; bs.mRestitution = 0.12; bs.mLinearDamping = 0.02; bs.mAngularDamping = 0.08;
    bs.mMotionQuality = Jolt.EMotionQuality_LinearCast;
    bs.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia;
    bs.mMassPropertiesOverride.mMass = mass;
    const id = new Jolt.BodyID(bi.CreateBody(bs).GetID().GetIndexAndSequenceNumber());
    let live = false;
    const p = [0, 0, 0], q = [0, 0, 0, 1], v = [0, 0, 0];
    const ball = {
      r, mass,
      get live() { return live; },
      launch(at, vel) {
        if (!live) { bi.AddBody(id, Jolt.EActivation_Activate); live = true; }
        tr.Set(at[0], at[1], at[2]); bi.SetPositionAndRotation(id, tr, ident, Jolt.EActivation_Activate);
        tv.Set(vel[0], vel[1], vel[2]); const w = new Jolt.Vec3(vel[2] / r, 0, -vel[0] / r);    // already rolling
        bi.SetLinearAndAngularVelocity(id, tv, w); Jolt.destroy(w);
      },
      park() { if (live) { bi.RemoveBody(id); live = false; } },
      transform(out) { const a = bi.GetPosition(id); out[0] = a.GetX(); out[1] = a.GetY(); out[2] = a.GetZ(); const b = bi.GetRotation(id); out[3] = b.GetX(); out[4] = b.GetY(); out[5] = b.GetZ(); out[6] = b.GetW(); return out; },
      velocity() { const a = bi.GetLinearVelocity(id); v[0] = a.GetX(); v[1] = a.GetY(); v[2] = a.GetZ(); return v; },
    };
    balls.push(ball);
    return ball;
  }

  // One tick for everybody. Returns what happened, each event marked with whose it was.
  const happened = [];
  function step(dt) {
    happened.length = 0;
    // (a dead man who has stopped moving costs nothing until something wakes him)
    for (const d of dummies) { d.idle = !d.present || !d.state.alive && d.asleep(); if (!d.idle) d.pre(dt); }
    jolt.Step(dt, 1);
    for (const d of dummies) if (!d.idle) { d.post(dt); for (const e of d.events) { e.who = d.index; happened.push(e); } }
    return happened;
  }
  return { dummies, balls, statics, addDummy, addBall, step, groundY, parts: PARTS, totalMass: MASS };
}
