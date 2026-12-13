// Buff'D body shaping.
//
// Each person is the base anatomy model, scaled to their height, then reshaped region by region
// (head, neck, torso levels, upper arm, forearm, hand, thigh, shin, foot). Every layer (bone,
// muscle, skin) is moved by the same smooth field, so muscles never poke through each other.
//
// How much each region grows comes from published body-measurement data:
//  - Circumferences scale with body volume per height (V/H) with these powers
//    (Heymsfield et al., Nutrition & Metabolism 2008, Table 2, men / women):
//    arm .61/.62, waist .62/.61, hip .42/.49, thigh .50/.54, calf .38/.33.
//  - Neck circumference grows with BMI but less than waist (NHANES and ELSA-Brasil); we use .40.
//  - Skull size does not change with weight; face width (cheeks, jaw) widens a little with BMI
//    (facial anthropometry studies of BMI groups); we use .12.
//  - Chest, shoulder and forearm powers are our estimates (.45, .25, .45); shoulder width is mostly bone.
// Each region is split into lean and fat parts. Lean follows fat-free mass index (FFMI), fat follows
// fat mass index (FMI). For a typical person the two together reproduce the powers above.
// Strength adds size per muscle group (biceps on the front of the upper arm, triceps on the back, and so on).
import * as THREE from 'three';

export const SEG = { torso: 0, neck: 1, head: 2, ua: 3, fa: 4, hand: 5, thigh: 6, shin: 7, foot: 8 };
const TORSO = new Set(['chest_muscles', 'trapezius', 'back_muscles', 'shoulder_muscles', 'abdominal_muscles', 'ribs', 'sternum', 'spine_thoracic', 'spine_lumbar', 'scapula', 'clavicle', 'pelvis']);
const LATERAL = new Set(['chest_muscles', 'back_muscles', 'shoulder_muscles', 'scapula', 'clavicle']);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const base = n => n.replace(/_\d+$/, '').replace(/_[lr]$/, '');

function meshes(root, name) { const a = []; root.traverse(o => { if (o.isMesh && o.name.replace(/_\d+$/, '') === name) a.push(o) }); return a; }
function worldPts(list) { const v = new THREE.Vector3(), out = []; for (const o of list) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); out.push(v.clone()) } } return out; }
function cap(pts, top, h) { let ext = top ? -1e9 : 1e9; for (const p of pts) ext = top ? Math.max(ext, p.y) : Math.min(ext, p.y); const c = new THREE.Vector3(); let n = 0; for (const p of pts) if (top ? p.y > ext - h : p.y < ext + h) { c.add(p); n++ } return c.divideScalar(n || 1); }

// Landmarks and per-vertex region tags. Runs once per base model.
export function rigModel(gl) {
  const root = gl.scene; root.updateMatrixWorld(true);
  const P = n => worldPts(meshes(root, n));
  const hum = P('humerus_l'), fore = P('forearm_l'), fem = P('femur_l'), leg = P('lower_leg_l'), cer = P('spine_cervical'), lum = P('spine_lumbar'), stn = P('sternum');
  const S = cap(hum, 1, .04), E = cap(hum, 0, .03), W = cap(fore, 0, .025), H = cap(fem, 1, .05), K = cap(fem, 0, .03), A = cap(leg, 0, .03);
  const N0 = cap(cer, 0, .012), N1 = cap(cer, 1, .012);
  let hm = null; root.traverse(o => { if (o.name === 'skinhead') hm = o });
  // The head mesh shares one vertex buffer with the body skin, so measure only the vertices its triangles use.
  const hb = new THREE.Box3(), hv = new THREE.Vector3(), hp = hm.geometry.attributes.position, hi = hm.geometry.index.array;
  for (let k = 0; k < hi.length; k++) hb.expandByPoint(hv.fromBufferAttribute(hp, hi[k]).applyMatrix4(hm.matrixWorld));
  const HC = hb.getCenter(new THREE.Vector3());
  const yr = a => { let lo = 1e9, hi = -1e9; for (const p of a) { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y) } return [lo, hi] };
  const [l0, l1] = yr(lum), [s0, s1] = yr(stn);
  // Torso levels, bottom to top: upper thigh, hip, waist (navel), chest, shoulder.
  const TY = [H.y - .1, H.y + .02, (l0 + l1) / 2 + .01, (s0 + s1) / 2, S.y + .02];
  const LM = { S, E, W, H, K, A, N0, N1, HC, TY, chin: hb.min.y, zr: [H.y - .2, N0.y + .02], zc: new Float32Array(16) };
  // Torso centre line (front-to-back middle at each height).
  const bins = Array.from({ length: 16 }, () => [1e9, -1e9]);
  const tag = [];
  root.traverse(o => {
    if (!o.isMesh) return; const nm = base(o.name), g = o.geometry, pos = g.attributes.position, n = pos.count;
    const seg = new Float32Array(n * 3), v = new THREE.Vector3();
    const ua = S.clone().sub(E), lua = ua.length(); ua.divideScalar(-lua);   // shoulder -> elbow
    const fa = W.clone().sub(E), lfa = fa.length(); fa.divideScalar(lfa);
    const th = K.clone().sub(H), lth = th.length(); th.divideScalar(lth);
    const sh = A.clone().sub(K), lsh = sh.length(); sh.divideScalar(lsh);
    const nk = N1.clone().sub(N0), lnk = nk.length(); nk.divideScalar(lnk);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); const ax = Math.abs(v.x), q = new THREE.Vector3(ax, v.y, v.z);
      const along = (o0, d) => q.clone().sub(o0).dot(d);
      let s1 = 0, s2 = 0, w = 0;
      if (nm === 'skinhead') { s1 = SEG.head; s2 = SEG.neck; w = .8 * (1 - ss(LM.chin - .01, LM.chin + .035, v.y)) }
      else if (nm === 'skin' || nm === 'hand' || nm === 'hand_muscles' || nm === 'foot' || nm === 'foot_muscles') {
        if (v.y > LM.chin - .01 && ax < .15) { s1 = SEG.head }
        else if (v.y < A.y + .06 && ax < .25 && v.y < K.y) { s1 = SEG.foot; s2 = SEG.shin; w = ss(A.y - .03, A.y + .02, v.y) }
        else {
          // A hand is beyond the wrist and close to the forearm line. Anything else here is body skin
          // (the female skin mesh has no hands, so its leftover pieces sit on the hips and thighs).
          const d = along(E, fa), perp = q.clone().sub(E).sub(fa.clone().multiplyScalar(d)).length();
          if (d > lfa - .03 && perp < .075) { s1 = SEG.hand; s2 = SEG.fa; w = 1 - ss(lfa - .02, lfa + .04, d) }
          else if (v.y < H.y - .04) { s1 = SEG.thigh; s2 = SEG.torso; w = 1 - ss(-.02, .11, along(H, th)) }
          else { s1 = SEG.torso }
        }
      }
      else if (nm === 'deltoid' || nm === 'rotator_cuff') { s1 = SEG.ua; s2 = SEG.torso; w = 1 - ss(-.02, .11, along(S, ua)) }
      else if (nm === 'upper_arm_muscles' || nm === 'humerus') { const d = along(S, ua); s1 = SEG.ua; if (d < lua / 2) { s2 = SEG.torso; w = 1 - ss(-.02, .06, d) } else { s2 = SEG.fa; w = ss(lua - .04, lua + .04, d) } }
      else if (nm === 'forearm_muscles' || nm === 'forearm') { const d = along(E, fa); s1 = SEG.fa; if (d < lfa / 2) { s2 = SEG.ua; w = 1 - ss(-.03, .05, d) } else { s2 = SEG.hand; w = ss(lfa - .02, lfa + .03, d) } }
      else if (nm === 'neck_muscles' || nm === 'spine_cervical') {
        // Bottom of the neck follows the torso. The top follows the head, both near the skull base and up under the jaw,
        // so a thicker neck meets the jaw smoothly instead of sticking out past it.
        const d = along(N0, nk), wT = 1 - ss(-.02, .045, d), wH = Math.max(ss(lnk - .035, lnk + .02, d), ss(LM.chin - .045, LM.chin + .005, v.y));
        s1 = SEG.neck; if (wT > wH) { s2 = SEG.torso; w = wT } else { s2 = SEG.head; w = wH } }
      else if (nm === 'quadriceps' || nm === 'hamstrings' || nm === 'adductors' || nm === 'femur') { const d = along(H, th); s1 = SEG.thigh; if (d < lth / 2) { s2 = SEG.torso; w = 1 - ss(-.02, .11, d) } else { s2 = SEG.shin; w = ss(lth - .04, lth + .04, d) } }
      else if (nm === 'patella') { s1 = SEG.thigh; s2 = SEG.shin; w = .5 }
      else if (nm === 'calf' || nm === 'shin_muscles' || nm === 'lower_leg') { const d = along(K, sh); s1 = SEG.shin; if (d < lsh / 2) { s2 = SEG.thigh; w = 1 - ss(-.04, .05, d) } else { s2 = SEG.foot; w = ss(lsh - .03, lsh + .03, d) } }
      else if (nm === 'gluteal') { s1 = SEG.torso; s2 = SEG.thigh; w = 1 - ss(H.y - .17, H.y - .05, v.y) }
      else if (nm === 'iliopsoas') { s1 = SEG.torso; s2 = SEG.thigh; w = 1 - ss(H.y - .09, H.y, v.y) }
      else if (TORSO.has(nm)) {
        s1 = SEG.torso;
        if (LATERAL.has(nm) && v.y > S.y - .22) { s2 = SEG.ua; w = ss(-.04, .015, ax - S.x) }
        if (nm === 'trapezius' && v.y > N0.y - .02 && ax < .1) { s2 = SEG.neck; w = ss(N0.y - .01, N0.y + .05, v.y) }
        if (nm !== 'clavicle' && nm !== 'scapula') { const b = Math.round(Math.min(15, Math.max(0, (v.y - LM.zr[0]) / (LM.zr[1] - LM.zr[0]) * 15))); if (ax < .12) { bins[b][0] = Math.min(bins[b][0], v.z); bins[b][1] = Math.max(bins[b][1], v.z) } }
      }
      else { s1 = SEG.torso }
      seg[i * 3] = s1; seg[i * 3 + 1] = s2; seg[i * 3 + 2] = w;
    }
    tag.push([g, seg]);
  });
  // skin and skinhead share one position buffer; give both the same tags (computed on the full buffer).
  for (const [g, seg] of tag) if (!g.attributes.aSeg) g.setAttribute('aSeg', new THREE.BufferAttribute(seg, 3));
  let last = 0; for (let b = 0; b < 16; b++) { if (bins[b][0] < 1e8) last = (bins[b][0] + bins[b][1]) / 2; LM.zc[b] = last }
  for (let b = 15; b >= 0; b--) if (bins[b][0] > 1e8 && b < 15) LM.zc[b] = LM.zc[b + 1];
  const zz = Array.from(LM.zc); for (let b = 1; b < 15; b++) LM.zc[b] = (zz[b - 1] + zz[b] * 2 + zz[b + 1]) / 4; // smooth
  return LM;
}

// Shader chunk. Body space = the base model's own coordinates, before height scaling.
export const GLSL = /* glsl */`
attribute vec3 aSeg;
uniform mat4 uLocal, uLocalInv;
uniform vec3 uJ[9];
uniform float uTy[5]; uniform vec3 uTs[5];
uniform float uZc[16]; uniform vec2 uZr;
uniform vec2 uUA, uFA, uTH, uSH, uNK; uniform vec2 uHD;
uniform float uHand, uArmX, uArmR, uLegX, uChin;
float bZc(float y){ float t=clamp((y-uZr.x)/(uZr.y-uZr.x),0.,1.)*15.; int i=min(int(floor(t)),14); return mix(uZc[i],uZc[i+1],t-float(i)); }
vec3 bTs(float y){ if(y<=uTy[0]) return uTs[0]; for(int i=0;i<4;i++){ if(y<uTy[i+1]){ float t=(y-uTy[i])/(uTy[i+1]-uTy[i]); return mix(uTs[i],uTs[i+1],smoothstep(0.,1.,t)); } } return uTs[4]; }
// tp = how much of the growth is left at the far joint (knees, elbows and wrists grow less than the muscle bellies).
vec3 bLimb(vec3 P, vec3 a, vec3 b, vec2 s, float tp){ vec3 d=b-a; float L=length(d); d/=L; float t=dot(P-a,d); vec3 A=a+d*t; vec3 r=P-A; float k=mix(s.y,s.x,smoothstep(-.012,.012,r.z)); k=1.+(k-1.)*mix(1.,tp,clamp(t/L,0.,1.)); return A+r*k; }
vec3 bArm(vec3 P){ vec3 S=uJ[0]+vec3(uArmX,0.,0.); vec3 r=P+vec3(uArmX,0.,0.)-S; float c=cos(uArmR), s=sin(uArmR); return S+vec3(r.x*c-r.y*s, r.x*s+r.y*c, r.z); }
vec3 bSeg(vec3 P, float sg){
  int g=int(sg+.5);
  if(g==0){ vec3 k=bTs(P.y); float z0=bZc(P.y); float dz=P.z-z0; float kz=mix(k.z,k.y,smoothstep(-.02,.02,dz)); return vec3(P.x*k.x,P.y,z0+dz*kz); }
  if(g==1) return bLimb(P,uJ[6],uJ[7],uNK,1.);
  if(g==2){ vec3 r=P-uJ[8]; float lw=1.-smoothstep(uChin+.02,uJ[8].y+.05,P.y); return uJ[8]+vec3(r.x*mix(1.,uHD.x,mix(.25,1.,lw)),r.y,r.z*mix(1.,uHD.y,lw)); }
  if(g==3) return bArm(bLimb(P,uJ[0],uJ[1],uUA,.75));
  if(g==4) return bArm(bLimb(P,uJ[1],uJ[2],uFA,.4));
  if(g==5) return bArm(uJ[2]+(P-uJ[2])*uHand);
  if(g==6) return bLimb(P,uJ[3],uJ[4],uTH,.45)+vec3(uLegX,0.,0.);
  if(g==7) return bLimb(P,uJ[4],uJ[5],uSH,.35)+vec3(uLegX,0.,0.);
  return P+vec3(uLegX,0.,0.);
}
vec3 bDef(vec3 P){ float sx=P.x<0.?-1.:1.; vec3 Q=vec3(P.x*sx,P.y,P.z); vec3 a=bSeg(Q,aSeg.x); if(aSeg.z>.001) a=mix(a,bSeg(Q,aSeg.y),aSeg.z); a.x*=sx; return a; }
`;
const NORMAL = /* glsl */`
vec3 bP=(uLocal*vec4(position,1.)).xyz; vec3 bD=bDef(bP);
const float bE=.003;
mat3 bJ=mat3(bDef(bP+vec3(bE,0,0))-bD, bDef(bP+vec3(0,bE,0))-bD, bDef(bP+vec3(0,0,bE))-bD)/bE;
vec3 objectNormal=normalize(mat3(uLocalInv)*(transpose(inverse(bJ))*normalize(mat3(uLocal)*normal)));
vec3 bLocal=(uLocalInv*vec4(bD,1.)).xyz;
#ifdef USE_TANGENT
vec3 objectTangent=vec3(tangent.xyz);
#endif
`;
// Adds the body field to a material. U = the person's shared uniforms. mesh = the mesh it goes on.
export function deform(mat, U, mesh, key) {
  const loc = { uLocal: { value: mesh.matrixWorld.clone() }, uLocalInv: { value: mesh.matrixWorld.clone().invert() } };
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(mat, sh, r);
    Object.assign(sh.uniforms, U, loc);
    sh.vertexShader = GLSL + sh.vertexShader.replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', 'vec3 transformed=bLocal;');
  };
  mat.customProgramCacheKey = () => 'buffd-body-' + key;
  return mat;
}

// Uniforms for one person, built from the model's landmarks.
export function bodyUniforms(LM) {
  const J = [LM.S, LM.E, LM.W, LM.H, LM.K, LM.A, LM.N0, LM.N1, LM.HC].map(v => v.clone());
  return {
    uJ: { value: J }, uTy: { value: LM.TY.slice() }, uTs: { value: Array.from({ length: 5 }, () => new THREE.Vector3(1, 1, 1)) },
    uZc: { value: Array.from(LM.zc) }, uZr: { value: new THREE.Vector2(...LM.zr) }, uChin: { value: LM.chin },
    uUA: { value: new THREE.Vector2(1, 1) }, uFA: { value: new THREE.Vector2(1, 1) }, uTH: { value: new THREE.Vector2(1, 1) }, uSH: { value: new THREE.Vector2(1, 1) }, uNK: { value: new THREE.Vector2(1, 1) }, uHD: { value: new THREE.Vector2(1, 1) },
    uHand: { value: 1 }, uArmX: { value: 0 }, uArmR: { value: 0 }, uLegX: { value: 0 },
  };
}

// Reference body the base mesh stands for: BMI and body fat at which the mesh is "as drawn".
const REF = { m: { bmi: 22.5, bf: 16.3 }, f: { bmi: 21.5, bf: 25.5 } };
// [lean power a, fat power b] per region, solved so a typical person matches the published powers.
// Typical person (Deurenberg body-fat equation, age 22): d ln FFMI / d ln BMI = .61 (men) .57 (women),
// d ln FMI / d ln BMI = 2.53 (men) 2.01 (women). b = (power - a * .61) / 2.53 for men, and so on.
const K = {
  m: { ua: [.40, .145], fa: [.42, .077], th: [.38, .106], shF: [.24, .058], shB: [.40, .058], nk: [.42, .057], face: [0, .047], hand: [.10, .02],
    t: [ // [width, front, back] for each torso level, each [a, b]
      [[.34, .10], [.30, .12], [.36, .08]],   // upper thigh
      [[.30, .094], [.24, .14], [.36, .07]],  // hip (glutes at the back)
      [[.25, .185], [.25, .26], [.25, .09]],  // waist (belly at the front)
      [[.40, .081], [.42, .09], [.40, .05]],  // chest
      [[.30, .03], [.30, .03], [.36, .03]]] }, // shoulder
  f: { ua: [.32, .218], fa: [.36, .122], th: [.30, .184], shF: [.20, .079], shB: [.32, .079], nk: [.36, .097], face: [0, .06], hand: [.08, .02],
    t: [
      [[.28, .17], [.24, .15], [.30, .17]],
      [[.30, .159], [.24, .12], [.34, .17]],
      [[.22, .232], [.22, .27], [.22, .12]],
      [[.32, .12], [.30, .25], [.30, .06]],
      [[.26, .04], [.26, .05], [.30, .04]]] },
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// p: profile. bf: body fat %. lv: muscle level per group (1 to 10). Hm: the base mesh height in metres.
export function bodyTargets(p, bf, lv, Hm) {
  const f = p.sex === 'f' ? 'f' : 'm', R = REF[f], C = K[f], H = (+p.h || (f === 'f' ? 64 : 69)) * .0254;
  const bmi = 703 * p.bw / ((+p.h || (f === 'f' ? 64 : 69)) ** 2);
  const ffmi = bmi * (1 - bf / 100), fmi = Math.max(.6, bmi * bf / 100);
  const hr = Hm / H; // taller at the same BMI means slimmer for their height
  const lq = Math.log(ffmi / (R.bmi * (1 - R.bf / 100)) * hr), fq = Math.log(fmi / (R.bmi * R.bf / 100) * hr);
  // Strength per muscle group, relative to the base mesh (about level 4 of 10).
  const mg = k => Math.log(1 + .04 * (clamp(lv[k] || 4, 1, 10) - 4));
  const s = (ab, ...ks) => clamp(Math.exp(ab[0] * lq + ab[1] * fq + ab[0] * (ks.length ? ks.reduce((a, k) => a + mg(k), 0) / ks.length : 0)), .72, 1.75);
  const T = C.t, lvls = [['quads', 'glutes'], ['glutes'], ['abs'], ['chest', 'lats'], ['delts', 'traps']], fronts = [['quads'], ['abs'], ['abs'], ['chest'], ['delts']], backs = [['hams', 'glutes'], ['glutes'], ['lats'], ['lats', 'traps'], ['traps']];
  // The scanned base model has a slightly rounded belly for a lean man, so the front of the waist and lower belly start a bit flatter.
  const FIX = [1, .9, .8, .96, 1];
  const ts = T.map((L, i) => [s(L[0], ...lvls[i]), s(L[1], ...fronts[i]) * FIX[i], s(L[2], ...backs[i])]);
  const o = {
    ts, ua: [s(C.ua, 'biceps'), s(C.ua, 'triceps')], fa: [s(C.fa, 'forearms'), s(C.fa, 'forearms')], th: [s(C.th, 'quads'), s(C.th, 'hams')],
    sh: [s(C.shF), s(C.shB, 'calves')], nk: [s(C.nk, 'traps'), s(C.nk, 'traps')], hd: [s(C.face), 1 + (s(C.face) - 1) * .7], hand: s(C.hand),
  };
  return o;
}
// Turns targets into joint shifts so arms and legs make room instead of sinking into a wider body.
export function applyTargets(U, LM, o) {
  const v = U;
  v.uTs.value.forEach((x, i) => x.set(...o.ts[i]));
  v.uUA.value.set(...o.ua); v.uFA.value.set(...o.fa); v.uTH.value.set(...o.th); v.uSH.value.set(...o.sh); v.uNK.value.set(...o.nk); v.uHD.value.set(...o.hd); v.uHand.value = o.hand;
  const shoulder = o.ts[4][0], hip = o.ts[1][0], waist = o.ts[2][0];
  v.uArmX.value = LM.S.x * (shoulder - 1) + .04 * (Math.max(...o.ua) - 1);
  // Hands hang beside the hips: tilt the arm out just enough to clear a wider waist and hips.
  const need = Math.max(0, .17 * (Math.max(hip, waist) - 1) + .035 * (Math.max(...o.fa) - 1) - v.uArmX.value);
  v.uArmR.value = Math.atan2(need, LM.S.y - LM.W.y);
  v.uLegX.value = LM.H.x * (o.ts[0][0] - 1) + .02 * (Math.max(...o.th) - 1);
}
export function lerpTargets(a, b, t) {
  const L = (x, y) => Array.isArray(x) ? x.map((v, i) => L(v, y[i])) : typeof x === 'object' ? Object.fromEntries(Object.keys(y).map(k => [k, L(x[k], y[k])])) : x + (y - x) * t;
  return L(a, b);
}

// One-time cleanup for the female model. It was warped from the male model, which left sharp points on the
// outer thigh muscles (most visible beside the hands). Measure the thigh's outline around the femur and pull
// in anything that spikes past its neighbours.
export function smoothThighs(gl, LM) {
  const root = gl.scene; root.updateMatrixWorld(true);
  const fix = ['quadriceps', 'gluteal', 'adductors', 'hamstrings'], edit = ['quadriceps', 'gluteal'], NT = 40, NA = 32;
  const v = new THREE.Vector3(), done = new Set();
  for (const side of [1, -1]) {
    const H = LM.H.clone(), K = LM.K.clone(); H.x *= side; K.x *= side;
    const d = K.clone().sub(H), L = d.length(); d.divideScalar(L);
    const list = []; root.traverse(o => { if (o.isMesh && fix.includes(base(o.name)) && /_[lr](_\d+)?$/.test(o.name) && (side > 0) === /_l(_\d+)?$/.test(o.name)) list.push(o) });
    const env = Array.from({ length: NT }, () => new Float32Array(NA));
    const cell = p => { const t = p.clone().sub(H).dot(d), a = H.clone().add(d.clone().multiplyScalar(t)), r = p.clone().sub(a);
      const ti = Math.floor((t / L + .15) / 1.2 * NT), th = Math.atan2(r.z, r.x * side), ai = ((Math.floor((th + Math.PI) / (2 * Math.PI) * NA) % NA) + NA) % NA;
      return { ti, ai, a, r, len: r.length() } };
    for (const o of list) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const c = cell(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); if (c.ti >= 0 && c.ti < NT) env[c.ti][c.ai] = Math.max(env[c.ti][c.ai], c.len) } }
    // A smooth outline: each cell may be at most a little more than the average of its neighbours.
    const lim = env.map((row, t) => Array.from(row, (x, a) => { let s = 0, n = 0;
      for (let dt = -3; dt <= 3; dt++) for (let da = -2; da <= 2; da++) { if (!dt && !da) continue; const tt = t + dt; if (tt < 0 || tt >= NT) continue; const y = env[tt][(a + da + NA) % NA]; if (y > 0) { s += y; n++ } }
      return n ? Math.min(x, s / n * 1.08) : x }));
    for (const o of list) {
      const g = o.geometry; if (done.has(g) || !edit.includes(base(o.name))) continue; done.add(g);
      const p = g.attributes.position, inv = o.matrixWorld.clone().invert(); let moved = 0;
      for (let i = 0; i < p.count; i++) {
        const w = v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).clone(), c = cell(w);
        if (c.ti < 0 || c.ti >= NT) continue; const m = lim[c.ti][c.ai];
        if (c.len > m && m > 0) { const nl = m + (c.len - m) * .35; const q = c.a.clone().add(c.r.multiplyScalar(nl / c.len)).applyMatrix4(inv);
          // Positions are stored compressed in a fixed range; never move a point outside it.
          if (p.normalized && (Math.abs(q.x) > .999 || Math.abs(q.y) > .999 || Math.abs(q.z) > .999)) continue;
          p.setXYZ(i, q.x, q.y, q.z); moved++ }
      }
      if (moved) { p.needsUpdate = true; g.computeBoundingSphere() }
    }
  }
}
