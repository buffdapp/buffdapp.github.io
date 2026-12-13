// Buff'D lift ranking engine, badges and rank reveal.
//
// HOW A RANK IS WORKED OUT
//   1. Best set -> estimated 1RM with Epley: w * (1 + reps/30), reps capped at 12 (EPLEY_REP_CAP).
//   2. Bodyweight (profile or Apple Health) picks the threshold row for the user's sex, interpolated.
//   3. The 1RM is placed on a continuous strength scale L, where the five published levels sit at
//      L = 1 Beginner, 2 Novice, 3 Intermediate, 4 Advanced, 5 Elite. Below Beginner, L = 1RM / Beginner.
//      Above Elite, L keeps climbing at the Advanced->Elite step size.
//   4. L maps to 9 tiers x 3 divisions (TIER_START). Past Elite the user is Apex and earns Gains Points (GP).
//   Comparing the 1RM to bodyweight-row tables is the same as comparing the bodyweight ratio
//   (1RM / bodyweight) to ratio thresholds, but it also captures that heavier lifters lift less per pound.
//
// SOURCES
// [SL] Strength Level, strength standards "By Bodyweight" tables in lb, entire community.
//      https://strengthlevel.com/strength-standards/bench-press/lb
//      https://strengthlevel.com/strength-standards/back-squat
//      https://strengthlevel.com/strength-standards/deadlift/lb
//      https://strengthlevel.com/strength-standards/overhead-press/lb
//      Data window on the source: 7 Mar 2015 to 8 Mar 2026. Transcribed by hand on 2026-12-08.
//      Level meaning per source: Beginner = stronger than 5% of lifters, Novice 25%, Intermediate 50%, Elite 95%.
//      TODO before launch: re-check every number against the live pages (or license the data).
// [SL-compare] Strength Level comparison pages, "entire community" 1RM tables (lb), used to derive
//      secondary lifts as a ratio of a main lift at each level:
//      dumbbell-shoulder-press vs shoulder-press, squat vs strict-curl, bench-press vs bench-pull.
//
// FLAGS
//   SOURCED     numbers copied from [SL].
//   DERIVED     ratio taken from [SL-compare]; the exact exercise may be a close proxy (noted).
//   PLACEHOLDER made-up starting value. Replace with real data before launch.

export const EPLEY_REP_CAP = 12;
export const e1rm = (w, r) => { r = Math.min(Math.max(1, Math.round(r || 1)), EPLEY_REP_CAP); return r === 1 ? w : w * (1 + r / 30); };

// SOURCED [SL]. Rows: [bodyweight lb, Beginner, Novice, Intermediate, Advanced, Elite] (1RM, lb)
const SL = {
  bench: {
    m: [[120,70,102,142,189,240],[140,89,125,170,221,276],[160,108,148,196,250,308],[180,127,169,220,277,339],[200,144,189,243,303,367],[220,161,208,265,327,394],[240,177,227,285,350,419],[260,193,244,305,372,442]],
    f: [[100,27,50,81,119,163],[120,36,61,95,137,183],[140,44,72,108,152,201],[160,52,82,120,166,217],[180,59,91,131,179,232],[200,66,99,141,191,245]] },
  squat: {
    m: [[120,92,136,192,257,327],[140,119,168,229,300,376],[160,145,199,265,340,421],[180,169,228,298,377,462],[200,193,255,329,413,501],[220,216,281,359,446,538],[240,238,307,387,477,572],[260,260,331,414,507,605]],
    f: [[100,50,84,129,183,243],[120,63,100,148,206,269],[140,74,114,165,226,292],[160,85,128,181,244,313],[180,95,140,196,261,332],[200,105,151,209,277,350]] },
  dead: {
    m: [[120,116,168,233,308,389],[140,146,203,274,355,442],[160,174,236,312,398,490],[180,201,268,348,438,535],[200,227,297,382,476,576],[220,252,326,413,512,615],[240,275,352,443,545,652],[260,298,378,472,577,686]],
    f: [[100,67,106,157,218,286],[120,80,123,178,242,313],[140,93,139,196,264,338],[160,105,153,213,283,359],[180,115,166,228,301,379],[200,126,178,242,317,397]] },
  ohp: {
    m: [[120,39,61,89,123,160],[140,51,76,107,144,183],[160,63,90,124,163,206],[180,75,104,140,181,226],[200,86,117,155,199,245],[220,97,130,170,215,263],[240,107,142,183,230,280],[260,117,153,196,245,296]],
    f: [[100,19,34,54,79,107],[120,24,41,63,89,118],[140,29,47,70,98,129],[160,34,53,77,106,138],[180,38,58,84,114,147],[200,42,63,90,121,155]] },
};

// Per-exercise standard. m/f arrays are per level (Beg..Elite) multipliers of the base exercise.
// Dumbbell moves are logged as weight per dumbbell.
const SPEC = {
  'Bench press': { sl: 'bench' },              // SOURCED
  'Back squat': { sl: 'squat' },               // SOURCED
  'Deadlift': { sl: 'dead' },                  // SOURCED
  'Overhead press': { sl: 'ohp' },             // SOURCED
  // DERIVED [SL-compare] dumbbell shoulder press / shoulder press. Female Adv and Elite: PLACEHOLDER (not shown on source page).
  'Dumbbell shoulder press': { from: 'Overhead press', m: [.44,.47,.50,.52,.53], f: [.43,.46,.45,.45,.45], q: 'derived' },
  // DERIVED [SL-compare] strict curl / squat. Proxy: strict curl stands in for barbell curl.
  'Barbell curl': { from: 'Back squat', m: [.37,.38,.39,.40,.41], f: [.28,.38,.46,.52,.56], q: 'derived' },
  // DERIVED [SL-compare] bench pull / bench press. Proxy: bench pull stands in for barbell row.
  'Barbell row': { from: 'Bench press', m: [.80,.84,.88,.91,.93], f: [.63,.64,.64,.64,.65], q: 'derived' },
  // PLACEHOLDER: everything below is a starting guess as a fraction of a base lift.
  'Incline dumbbell press': { from: 'Bench press', k: .36, q: 'placeholder' },
  'Cable fly': { from: 'Bench press', k: .30, q: 'placeholder' },
  'Lateral raise': { from: 'Overhead press', k: .20, q: 'placeholder' },
  'Face pull': { from: 'Bench press', k: .35, q: 'placeholder' },
  'Tricep pushdown': { from: 'Bench press', k: .40, q: 'placeholder' },
  'Skull crusher': { from: 'Bench press', k: .42, q: 'placeholder' },
  'Hammer curl': { from: 'Barbell curl', k: .45, q: 'placeholder' },
  'Preacher curl': { from: 'Barbell curl', k: .80, q: 'placeholder' },
  'Lat pulldown': { from: 'Bench press', k: .85, q: 'placeholder' },
  'Seated cable row': { from: 'Bench press', k: .85, q: 'placeholder' },
  'Shrug': { from: 'Deadlift', k: .75, q: 'placeholder' },
  'Leg press': { from: 'Back squat', k: 1.9, q: 'placeholder' },
  'Bulgarian split squat': { from: 'Back squat', k: .30, q: 'placeholder' },
  'Walking lunge': { from: 'Back squat', k: .25, q: 'placeholder' },
  'Romanian deadlift': { from: 'Deadlift', k: .70, q: 'placeholder' },
  'Hip thrust': { from: 'Back squat', k: 1.10, q: 'placeholder' },
  'Leg curl': { from: 'Back squat', k: .40, q: 'placeholder' },
  'Leg extension': { from: 'Back squat', k: .50, q: 'placeholder' },
  'Calf raise': { from: 'Back squat', k: 1.0, q: 'placeholder' },
  'Cable crunch': { from: 'Back squat', k: .35, q: 'placeholder' },
  // Bodyweight moves: logged weight is ADDED weight; rank uses (bodyweight + added) as the load,
  // thresholds are multiples of bodyweight. PLACEHOLDER. Male pull-up values were sanity-checked
  // against Strength Level's added-weight pull-up table at an assumed ~185 lb bodyweight.
  'Pull-up': { bw: true, m: [.85,1.10,1.40,1.75,2.10], f: [.55,.80,1.10,1.40,1.75], q: 'placeholder' },
  'Dips': { bw: true, m: [.90,1.15,1.45,1.80,2.15], f: [.60,.85,1.10,1.40,1.70], q: 'placeholder' },
  // PLACEHOLDER: added Dec 2026 with the bigger exercise library. Same method as above (fraction of a base lift).
  'Incline bench press': { from: 'Bench press', k: .82, q: 'placeholder' },
  'Decline bench press': { from: 'Bench press', k: .98, q: 'placeholder' },
  'Dumbbell bench press': { from: 'Bench press', k: .40, q: 'placeholder' },
  'Smith machine bench press': { from: 'Bench press', k: .95, q: 'placeholder' },
  'Machine chest press': { from: 'Bench press', k: .90, q: 'placeholder' },
  'Dumbbell fly': { from: 'Bench press', k: .18, q: 'placeholder' },
  'Pec deck': { from: 'Bench press', k: .60, q: 'placeholder' },
  'Arnold press': { from: 'Overhead press', k: .38, q: 'placeholder' },
  'Machine shoulder press': { from: 'Overhead press', k: .90, q: 'placeholder' },
  'Push press': { from: 'Overhead press', k: 1.25, q: 'placeholder' },
  'Landmine press': { from: 'Overhead press', k: .60, q: 'placeholder' },
  'Cable lateral raise': { from: 'Overhead press', k: .12, q: 'placeholder' },
  'Machine lateral raise': { from: 'Overhead press', k: .30, q: 'placeholder' },
  'Front raise': { from: 'Overhead press', k: .20, q: 'placeholder' },
  'Rear delt fly': { from: 'Overhead press', k: .15, q: 'placeholder' },
  'Reverse pec deck': { from: 'Bench press', k: .45, q: 'placeholder' },
  'Upright row': { from: 'Overhead press', k: .75, q: 'placeholder' },
  'Sumo deadlift': { from: 'Deadlift', k: .97, q: 'placeholder' },
  'Trap bar deadlift': { from: 'Deadlift', k: 1.05, q: 'placeholder' },
  'Rack pull': { from: 'Deadlift', k: 1.15, q: 'placeholder' },
  'Pendlay row': { from: 'Barbell row', k: .95, q: 'placeholder' },
  'Dumbbell row': { from: 'Barbell row', k: .45, q: 'placeholder' },
  'Chest-supported row': { from: 'Barbell row', k: .35, q: 'placeholder' },
  'T-bar row': { from: 'Barbell row', k: .90, q: 'placeholder' },
  'Machine row': { from: 'Bench press', k: .85, q: 'placeholder' },
  'Close-grip lat pulldown': { from: 'Bench press', k: .85, q: 'placeholder' },
  'Straight-arm pulldown': { from: 'Bench press', k: .40, q: 'placeholder' },
  'Dumbbell pullover': { from: 'Bench press', k: .35, q: 'placeholder' },
  'Good morning': { from: 'Back squat', k: .45, q: 'placeholder' },
  'Dumbbell shrug': { from: 'Deadlift', k: .30, q: 'placeholder' },
  'EZ bar curl': { from: 'Barbell curl', k: 1.0, q: 'placeholder' },
  'Dumbbell curl': { from: 'Barbell curl', k: .42, q: 'placeholder' },
  'Incline dumbbell curl': { from: 'Barbell curl', k: .35, q: 'placeholder' },
  'Cable curl': { from: 'Barbell curl', k: .80, q: 'placeholder' },
  'Concentration curl': { from: 'Barbell curl', k: .35, q: 'placeholder' },
  'Spider curl': { from: 'Barbell curl', k: .35, q: 'placeholder' },
  'Bayesian curl': { from: 'Barbell curl', k: .30, q: 'placeholder' },
  'Reverse curl': { from: 'Barbell curl', k: .70, q: 'placeholder' },
  'Wrist curl': { from: 'Barbell curl', k: .70, q: 'placeholder' },
  'Reverse wrist curl': { from: 'Barbell curl', k: .40, q: 'placeholder' },
  'Overhead tricep extension': { from: 'Bench press', k: .35, q: 'placeholder' },
  'Close-grip bench press': { from: 'Bench press', k: .88, q: 'placeholder' },
  'Tricep kickback': { from: 'Bench press', k: .10, q: 'placeholder' },
  'Front squat': { from: 'Back squat', k: .82, q: 'placeholder' },
  'Goblet squat': { from: 'Back squat', k: .35, q: 'placeholder' },
  'Hack squat': { from: 'Back squat', k: 1.10, q: 'placeholder' },
  'Smith machine squat': { from: 'Back squat', k: 1.0, q: 'placeholder' },
  'Pendulum squat': { from: 'Back squat', k: .90, q: 'placeholder' },
  'Reverse lunge': { from: 'Back squat', k: .30, q: 'placeholder' },
  'Step-up': { from: 'Back squat', k: .25, q: 'placeholder' },
  'Hip adduction': { from: 'Back squat', k: .80, q: 'placeholder' },
  'Glute bridge': { from: 'Back squat', k: .90, q: 'placeholder' },
  'Cable glute kickback': { from: 'Back squat', k: .15, q: 'placeholder' },
  'Hip abduction': { from: 'Back squat', k: .80, q: 'placeholder' },
  'Seated leg curl': { from: 'Back squat', k: .40, q: 'placeholder' },
  'Seated calf raise': { from: 'Back squat', k: .60, q: 'placeholder' },
  'Power clean': { from: 'Deadlift', k: .55, q: 'placeholder' },
  'Clean and jerk': { from: 'Deadlift', k: .55, q: 'placeholder' },
  'Snatch': { from: 'Deadlift', k: .42, q: 'placeholder' },
  'Chin-up': { bw: true, m: [.90,1.15,1.45,1.80,2.15], f: [.60,.85,1.15,1.45,1.80], q: 'placeholder' },
  'Neutral grip pull-up': { bw: true, m: [.85,1.10,1.40,1.75,2.10], f: [.55,.80,1.10,1.40,1.75], q: 'placeholder' },
  // Unranked (reps only): Push-up, Diamond push-up, Bench dip, Assisted pull-up, Muscle-up, Inverted row,
  // Back extension, Sissy squat, Bodyweight squat, Nordic curl, Kettlebell swing, Farmer's carry, Sit-up, Crunch,
  // Lying leg raise, Ab wheel rollout, Russian twist, Plank.
  'Hanging leg raise': null, // unranked (reps only)
};
export const MAIN = ['Bench press', 'Back squat', 'Deadlift', 'Overhead press'];
export const isRanked = ex => !!SPEC[ex];
export const quality = ex => { const s = SPEC[ex]; return !s ? null : s.sl ? 'sourced' : s.q; };

// PLACEHOLDER age factor: 1.0 from 18 to 39, about -0.8%/yr after 39 (floor 0.7), teens ramp from 0.85 at 14.
// Strength Level publishes age tables; swap this for them before launch.
export const ageFactor = a => { a = +a || 25; if (a < 18) return Math.max(.85, .85 + (a - 14) * .0375); if (a > 39) return Math.max(.7, 1 - (a - 39) * .008); return 1; };

function interp(rows, bw) {
  if (bw <= rows[0][0]) { const r = rows[0]; return r.slice(1).map(v => v * bw / r[0]); } // PLACEHOLDER: proportional below the table
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1];
    if (bw <= b[0]) { const t = (bw - a[0]) / (b[0] - a[0]); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * t); }
  }
  const a = rows[rows.length - 2], b = rows[rows.length - 1], s = (bw - b[0]) / (b[0] - a[0]);
  return b.slice(1).map((v, j) => v + (v - a[j + 1]) * s); // linear extrapolation above the table
}

// Five 1RM thresholds (lb) for this exercise and person, or null if unranked.
export function standards(ex, p) {
  const s = SPEC[ex]; if (!s) return null;
  const sex = p.sex === 'f' ? 'f' : 'm', af = ageFactor(p.age);
  if (s.sl) return { v: interp(SL[s.sl][sex], p.bw).map(x => x * af), bw: false };
  if (s.bw) return { v: s[sex].map(x => x * p.bw * af), bw: true };
  const base = standards(s.from, p); if (!base) return null;
  return { v: base.v.map((x, i) => x * (s.k != null ? s.k : s[sex][i])), bw: false };
}
export function levelFrom(e1, v) {
  if (e1 <= v[0]) return Math.max(0, e1 / v[0]);
  for (let k = 1; k < 5; k++) if (e1 <= v[k]) return k + (e1 - v[k - 1]) / (v[k] - v[k - 1]);
  return 5 + (e1 - v[4]) / (v[4] - v[3]);
}
export function e1At(L, v) {
  if (L <= 1) return L * v[0];
  if (L <= 5) { const k = Math.floor(L); if (k >= 5) return v[4]; return v[k - 1] + (L - k) * (v[k] - v[k - 1]); }
  return v[4] + (L - 5) * (v[4] - v[3]);
}

export const TIERS = [
  { n: 'Sprout',   c: '#74c365', c2: '#2f6b2a', g: '#b6f0a8' },
  { n: 'Stone',    c: '#a9a196', c2: '#5c554c', g: '#e2ddd4' },
  { n: 'Iron',     c: '#a8714f', c2: '#4f2d1c', g: '#f0c3a2' },
  { n: 'Steel',    c: '#b4c6d8', c2: '#4e6377', g: '#eef6ff' },
  { n: 'Cobalt',   c: '#3f7ff2', c2: '#173a8c', g: '#a9c8ff' },
  { n: 'Obsidian', c: '#7353b0', c2: '#1e1236', g: '#cdb6ff' },
  { n: 'Vanguard', c: '#e3364c', c2: '#6e0f1d', g: '#ffb0bb' },
  { n: 'Colossus', c: '#f2b632', c2: '#8a5c04', g: '#ffe7a3' },
  { n: 'Apex',     c: '#ff5fd2', c2: '#4b22e0', g: '#ffc4f1' },
];
// Where each tier starts on the L scale. Published anchors: 1 Beginner, 2 Novice, 3 Intermediate, 4 Advanced, 5 Elite.
const TIER_START = [0, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5];
const APEX_DIV = .5;
const ROMAN = ['III', 'II', 'I'];

export function tierOf(L) {
  let i = 0; for (let k = 0; k < 9; k++) if (L >= TIER_START[k]) i = k;
  const s = TIER_START[i], w = i < 8 ? (TIER_START[i + 1] - s) / 3 : APEX_DIV;
  const d = Math.min(2, Math.floor((L - s) / w));
  const ds = s + d * w, de = ds + w;
  const top = i === 8 && d === 2;
  return { i, name: TIERS[i].n, d, div: ROMAN[d], prog: top ? 1 : Math.min(1, (L - ds) / w), next: top ? null : de,
    nextName: top ? null : d < 2 ? `${TIERS[i].n} ${ROMAN[d + 1]}` : `${TIERS[i + 1].n} III`,
    gp: i === 8 ? Math.max(0, Math.round((L - 5) * 1000)) : 0, L };
}
export const sortKey = t => t.L; // same order as tier, then division, then GP

// Rank for one set. set = {w (added weight for bodyweight moves), r}
export function rankFor(ex, set, p) {
  const st = standards(ex, p); if (!st) return null;
  const load = st.bw ? p.bw + (+set.w || 0) : +set.w || 0;
  const e1 = e1rm(load, set.r), L = levelFrom(e1, st.v), t = tierOf(L);
  const toNext = t.next == null ? 0 : Math.max(0, e1At(t.next, st.v) - e1);
  return { ex, set: { w: +set.w || 0, r: +set.r || 1 }, e1, ratio: e1 / p.bw, L, t, toNext, bw: st.bw, std: st.v, q: quality(ex) };
}

// Overall Buff'D tier: mean L of the main lifts the user has logged.
export function overall(bests, p) {
  const Ls = MAIN.filter(ex => bests[ex]).map(ex => rankFor(ex, bests[ex], p).L);
  if (!Ls.length) return null;
  const L = Ls.reduce((a, b) => a + b, 0) / Ls.length;
  return { L, t: tierOf(L), count: Ls.length };
}
// Weights are stored in lb. The app picks lb or kg for display.
let UN = 'lb';
export function setUnit(u) { UN = u === 'kg' ? 'kg' : 'lb'; }
export const fw = lb => UN === 'kg' ? `${Math.round(lb * .45359237 * 2) / 2} kg` : `${Math.round(lb * 10) / 10} lb`;
export const setText = (r) => r.bw ? `BW${r.set.w ? ' + ' + fw(r.set.w) : ''} x ${r.set.r}` : `${fw(r.set.w)} x ${r.set.r}`;

/* ---------- original hexagon badges ---------- */
let bid = 0;
const hexPts = (r, cx = 100, cy = 100) => Array.from({ length: 6 }, (_, k) => { const a = (Math.PI / 3) * k - Math.PI / 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const pts = a => a.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
const EMB = [
  '<path d="M100 128V102"/><path d="M100 106C84 106 77 94 79 82C94 84 100 93 100 106Z"/><path d="M100 99C113 99 120 89 118 78C106 80 100 88 100 99Z"/>',
  '<path d="M77 114L84 89L101 78L119 87L125 109L107 124L86 123Z"/><path d="M84 89L104 98L119 87M104 98L107 124" fill="none" stroke-width="2.5" class="ln"/>',
  '<rect x="70" y="91" width="9" height="18" rx="2"/><rect x="80" y="86" width="9" height="28" rx="2"/><rect x="89" y="97" width="22" height="6"/><rect x="111" y="86" width="9" height="28" rx="2"/><rect x="121" y="91" width="9" height="18" rx="2"/>',
  '<path fill-rule="evenodd" d="M100 78L119 89V111L100 122L81 111V89ZM100 92A8 8 0 1 0 100.01 92Z"/>',
  '<path d="M100 72L120 95L100 129L80 95Z"/><path d="M80 95H120M100 72L92 95L100 129L108 95Z" fill="none" stroke-width="2" class="ln"/>',
  '<path d="M93 70L118 97L105 131L83 104Z"/><path d="M93 70L99 101L105 131M83 104L99 101L118 97" fill="none" stroke-width="2" class="ln"/>',
  '<path d="M100 72L123 81L121 104C119 118 109 126 100 131C91 126 81 118 79 104L77 81Z"/><path d="M87 95L100 106L113 95" fill="none" stroke-width="5" class="ln"/>',
  '<rect x="77" y="80" width="46" height="7" rx="2"/><rect x="81" y="90" width="9" height="30"/><rect x="95.5" y="90" width="9" height="30"/><rect x="110" y="90" width="9" height="30"/><rect x="76" y="121" width="48" height="7" rx="2"/>',
  '<path d="M72 126L93 94L103 107L112 97L128 126Z"/><path d="M100 70L103 79L112 79L105 84L108 93L100 88L92 93L95 84L88 79L97 79Z"/>',
];
export function badgeSVG(i, o = {}) {
  const T = TIERS[i], id = 'b' + (++bid), size = o.size || 96;
  let s = `<svg class="badge${i === 8 ? ' apex' : ''}" width="${size}" height="${size}" viewBox="0 0 200 200" role="img" aria-label="${T.n}${o.div ? ' ' + o.div : ''} badge"><defs>
  <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.g}"/><stop offset=".35" stop-color="${T.c}"/><stop offset="1" stop-color="${T.c2}"/></linearGradient>
  <linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${T.g}"/><stop offset="1" stop-color="${T.c}"/></linearGradient>
  <radialGradient id="${id}r"><stop offset="0" stop-color="${T.g}" stop-opacity=".9"/><stop offset=".55" stop-color="${T.c}" stop-opacity=".35"/><stop offset="1" stop-color="${T.c}" stop-opacity="0"/></radialGradient></defs>`;
  if (i === 8) s += `<circle class="halo" cx="100" cy="100" r="98" fill="url(#${id}r)"/>`;
  if (i >= 6) { // wings: more feathers per tier
    const n = i === 6 ? 3 : i === 7 ? 4 : 5; let w = '';
    for (let k = 0; k < n; k++) { const y = 72 + k * 13, tipx = 10 + k * 7, tipy = 66 + k * 22;
      w += `<path d="M58 ${y}Q${32 - k * 2} ${y - 10 + k * 3} ${tipx} ${tipy}Q${36 + k * 2} ${y + 14} 60 ${y + 16}Z"/>`; }
    s += `<g fill="url(#${id}w)" stroke="${T.c2}" stroke-width="2.5">${w}<g transform="translate(200 0) scale(-1 1)">${w}</g></g>`;
  } else if (i >= 4) { // fins
    const l = i === 4 ? 22 : 14;
    s += `<g fill="${T.c}" stroke="${T.c2}" stroke-width="2.5"><path d="M50 84L${l} 100L50 116Z"/><path d="M150 84L${200 - l} 100L150 116Z"/></g>`;
  }
  if (i >= 7) s += `<path d="M84 50L90 ${i === 8 ? 14 : 22}L98 42L100 ${i === 8 ? 4 : 16}L102 42L110 ${i === 8 ? 14 : 22}L116 50Z" fill="url(#${id}w)" stroke="${T.c2}" stroke-width="2.5"/>`;
  s += `<polygon points="${pts(hexPts(58))}" fill="url(#${id}g)" stroke="${T.c2}" stroke-width="5" stroke-linejoin="round"/>`;
  s += `<polygon points="${pts([[100, 46], ...hexPts(52).slice(1, 2), [146, 100], [54, 100], ...hexPts(52).slice(5, 6)])}" fill="#fff" opacity=".12"/>`;
  if (i >= 1) s += `<polygon points="${pts(hexPts(49))}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2.5"/>`;
  if (i >= 3) s += `<polygon points="${pts(hexPts(43))}" fill="none" stroke="${T.c2}" stroke-opacity=".55" stroke-width="2"/>`;
  if (i >= 2) s += hexPts(53).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${T.g}" stroke="${T.c2}" stroke-width="1.2"/>`).join('');
  s += `<g fill="#fff" stroke="${T.c2}" stroke-width="2" stroke-linejoin="round" style="--ln:${T.c2}">${EMB[i].replace(/class="ln"/g, `stroke="${T.c2}"`)}</g>`;
  if (o.div) s += `<rect x="72" y="146" width="56" height="26" rx="8" fill="${T.c2}" stroke="${T.g}" stroke-width="2"/><text x="100" y="165.5" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="19" fill="#fff">${o.div}</text>`;
  return s + '</svg>';
}

// Segmented progress bar: one segment per division of the current tier.
export function segBar(t, toNext) {
  const segs = [0, 1, 2].map(k => `<i><b style="width:${k < t.d ? 100 : k === t.d ? Math.round(t.prog * 100) : 0}%;background:${TIERS[t.i].c}"></b></i>`).join('');
  const more = UN === 'kg' ? `${Math.max(1, Math.ceil(toNext * .45359237))} kg` : `${Math.max(1, Math.ceil(toNext))} lb`;
  const label = t.next == null ? 'Top rank' : `${more} more to ${t.nextName}`;
  return `<div class="seg3">${segs}</div><div class="seg3l"><span>${t.name} ${t.div}</span><span>${label}</span></div>`;
}

/* ---------- rank reveal ---------- */
const CSS = `
.seg3{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.seg3 i{display:block;height:8px;border-radius:9px;background:#8883;overflow:hidden}.seg3 b{display:block;height:100%;border-radius:9px}
.seg3l{display:flex;justify-content:space-between;gap:8px;font-size:12px;margin-top:4px;opacity:.85}
.badge.apex .halo{animation:halo 2.4s ease-in-out infinite;transform-origin:100px 100px}
@keyframes halo{50%{opacity:.55;transform:scale(1.06)}}
#rv{position:fixed;inset:0;z-index:20;display:grid;place-items:center;background:radial-gradient(circle at 50% 40%,var(--tc,#333) 0,#0b0a0b 70%);color:#fff;font-family:Archivo,system-ui,sans-serif;perspective:1200px;padding:20px}
#rv[hidden]{display:none}
#rv .cd{width:min(340px,86vw);aspect-ratio:9/14;position:relative;transform-style:preserve-3d;animation:flip 1.1s cubic-bezier(.2,.9,.25,1.15) both}
#rv.up .cd{animation:flip2 1.6s cubic-bezier(.2,.9,.25,1.1) both}
@keyframes flip{0%{transform:rotateY(180deg) scale(.6);opacity:0}25%{opacity:1}100%{transform:rotateY(0) scale(1)}}
@keyframes flip2{0%{transform:rotateY(540deg) scale(.4);opacity:0}20%{opacity:1}100%{transform:rotateY(0) scale(1)}}
#rv .fc,#rv .bk{position:absolute;inset:0;border-radius:26px;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden;border:2px solid #fff3;box-shadow:0 30px 80px #000a}
#rv .fc{background:linear-gradient(170deg,var(--tg),var(--tc) 40%,var(--tc2));display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:22px;gap:4px}
#rv .bk{transform:rotateY(180deg);background:repeating-linear-gradient(45deg,#1b1719 0 14px,#231e21 14px 28px);display:grid;place-items:center;font-family:Anton,Impact,sans-serif;font-size:44px;color:#d7263d}
#rv .kick{font-weight:800;letter-spacing:.02em;font-size:15px;background:#0006;border-radius:99px;padding:5px 14px}
#rv .tn{font-family:Anton,Impact,sans-serif;font-size:clamp(44px,13vw,62px);line-height:1;text-shadow:0 4px 18px #0007}
#rv .lift{font-weight:800;font-size:18px;margin-top:6px}#rv .sub{font-size:13px;opacity:.85}
#rv .rvbar{width:100%;margin-top:12px;text-align:left}
#rv .act{position:absolute;left:0;right:0;bottom:max(18px,env(safe-area-inset-bottom));display:flex;justify-content:center;gap:10px;padding:0 20px;opacity:0;animation:fade .4s 1s forwards}
#rv.up .act{animation-delay:1.5s}
#rv .act button{min-height:46px;border-radius:14px;border:0;padding:0 18px;font-weight:800;font-size:16px;background:#fff;color:#151214}
#rv .act button.ghost{background:#0008;color:#fff;border:1px solid #fff5}
@keyframes fade{to{opacity:1}}
#rv .bdg{animation:pop .7s .5s both}#rv.up .bdg{animation:pop 1s 1s both}
@keyframes pop{0%{transform:scale(.3);opacity:0}70%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}
#rv canvas.cf{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#rv .shr{position:absolute;inset:0;background:#000e;display:grid;place-items:center;padding:20px;gap:10px;align-content:center;text-align:center}
#rv .shr img{max-height:70vh;max-width:86vw;border-radius:16px;box-shadow:0 20px 60px #000}
`;
let queue = [], open = false;
function ensure() {
  if (document.getElementById('rv')) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'rv'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el);
}
export const injectCSS = ensure;
function haptic(big) { // Native haptics inside the iPhone app (Capacitor Haptics plugin), vibration on Android browsers.
  try {
    const H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
    if (H) { H.notification({ type: 'SUCCESS' }); if (big) setTimeout(() => H.impact({ style: 'HEAVY' }), 220); return; }
    navigator.vibrate && navigator.vibrate(big ? [30, 60, 30, 60, 160] : [25, 40, 25]);
  } catch (e) {}
}
// r: rankFor result, prev: previous rankFor result for the same lift (or null), who: display name
export function reveal(r, prev, who) { ensure(); queue.push({ r, prev, who }); if (!open) next(); }
function next() {
  const item = queue.shift(), el = document.getElementById('rv');
  if (!item) { open = false; el.hidden = true; el.innerHTML = ''; document.body.style.overflow = ''; return; }
  open = true; const { r, prev } = item, t = r.t, T = TIERS[t.i];
  const up = !prev || prev.t.i < t.i, divUp = prev && prev.t.i === t.i && prev.t.d < t.d;
  const kick = !prev ? 'Ranked' : up ? 'Tier up' : divUp ? 'Division up' : 'New best';
  el.className = up && prev ? 'up' : ''; el.style.setProperty('--tc', T.c); el.style.setProperty('--tc2', T.c2); el.style.setProperty('--tg', T.g);
  el.innerHTML = `<div class="cd"><div class="bk">BUFF'D</div><div class="fc">
    <span class="kick">${kick}</span>
    <div class="bdg">${badgeSVG(t.i, { size: 170, div: t.div })}</div>
    <div class="tn">${T.n} ${t.div}</div>
    <div class="lift">${r.ex} · ${setText(r)}</div>
    <div class="sub">Est. 1-rep max ${fw(Math.round(r.e1))} · ${r.ratio.toFixed(2)}x bodyweight${prev ? ` · was ${prev.t.name} ${prev.t.div}` : ''}</div>
    <div class="rvbar">${segBar(t, r.toNext)}</div>
    ${r.q === 'placeholder' ? '<div class="sub" style="margin-top:6px">Early standard for this lift, may change.</div>' : ''}
  </div></div>
  <div class="act"><button class="ghost" data-rv="share">Share</button><button data-rv="ok">${queue.length ? 'Next' : 'Nice'}</button></div>`;
  document.body.style.overflow = 'hidden'; el.hidden = false;
  setTimeout(() => haptic(up && prev), up && prev ? 900 : 450);
  if (up && prev && !matchMedia('(prefers-reduced-motion: reduce)').matches) confetti(el, T);
  el.onclick = e => { const b = e.target.closest('[data-rv]'); if (!b) return;
    if (b.dataset.rv === 'ok') next();
    if (b.dataset.rv === 'share') shareSheet(el, item);
    if (b.dataset.rv === 'close') el.querySelector('.shr')?.remove(); };
}
function confetti(el, T) {
  const c = document.createElement('canvas'); c.className = 'cf'; el.appendChild(c);
  const W = c.width = innerWidth * devicePixelRatio, H = c.height = innerHeight * devicePixelRatio, x = c.getContext('2d');
  const cols = [T.c, T.g, '#fff', '#ffcf3f'], P = Array.from({ length: 160 }, () => ({ x: W / 2, y: H * .45, vx: (Math.random() - .5) * 26 * devicePixelRatio, vy: (-Math.random() * 22 - 6) * devicePixelRatio, s: (4 + Math.random() * 7) * devicePixelRatio, r: Math.random() * 6, c: cols[Math.random() * 4 | 0] }));
  let f = 0; const start = 1000;
  setTimeout(function draw() { if (!c.isConnected || f++ > 150) { c.remove(); return; } x.clearRect(0, 0, W, H);
    for (const p of P) { p.vy += .6 * devicePixelRatio; p.x += p.vx; p.y += p.vy; p.vx *= .99; p.r += .2; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }
    requestAnimationFrame(draw); }, start);
}
async function shareSheet(el, item) {
  const s = document.createElement('div'); s.className = 'shr'; s.innerHTML = '<p>Making your card...</p>'; el.appendChild(s);
  try { const url = await shareImage(item.r, item.who);
    s.innerHTML = `<img src="${url}" alt="Rank card"><p style="margin:0">Press and hold the image to save it, then post it to your story.</p><div style="display:flex;gap:10px;justify-content:center"><button data-rv="copy" style="min-height:44px;border-radius:12px;border:0;padding:0 16px;font-weight:800;background:#fff;color:#151214">Copy image</button><button data-rv="close" style="min-height:44px;border-radius:12px;border:1px solid #fff5;background:none;color:#fff;padding:0 16px;font-weight:800">Close</button></div>`;
    s.querySelector('[data-rv=copy]').onclick = async e => { e.stopPropagation(); try { const b = await (await fetch(url)).blob(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); e.target.textContent = 'Copied'; } catch (er) { e.target.textContent = 'Copy blocked, press and hold instead'; } };
  } catch (e) { s.innerHTML = '<p>Could not make the image here.</p><button data-rv="close" style="min-height:44px;border-radius:12px;border:0;padding:0 16px;font-weight:800;background:#fff;color:#151214">Close</button>'; }
}
// 1080x1920 (9:16) story card: TikTok and Instagram Stories size.
export async function shareImage(r, who) {
  const T = TIERS[r.t.i], c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d');
  try { await document.fonts.load('100px Anton'); await document.fonts.load('800 40px Archivo'); } catch (e) {}
  const g = x.createLinearGradient(0, 0, 0, 1920); g.addColorStop(0, '#0d0b0c'); g.addColorStop(.45, T.c2); g.addColorStop(1, '#0d0b0c'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  const rg = x.createRadialGradient(540, 760, 40, 540, 760, 620); rg.addColorStop(0, T.c + 'cc'); rg.addColorStop(1, T.c + '00'); x.fillStyle = rg; x.fillRect(0, 0, 1080, 1920);
  const svg = badgeSVG(r.t.i, { size: 720, div: r.t.div }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  const img = new Image(); img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); await img.decode();
  x.drawImage(img, 180, 380, 720, 720);
  x.textAlign = 'center'; x.fillStyle = '#fff';
  x.font = '64px Anton, Impact, sans-serif'; x.fillStyle = '#d7263d'; x.fillText("BUFF'D", 540, 180);
  x.fillStyle = '#fff'; x.font = '800 44px Archivo, sans-serif'; x.fillText((who || '').toUpperCase() + ' JUST RANKED UP', 540, 280);
  x.font = '170px Anton, Impact, sans-serif'; x.fillText(`${T.n} ${r.t.div}`, 540, 1280);
  x.font = '800 64px Archivo, sans-serif'; x.fillText(`${r.ex}`, 540, 1400);
  x.font = '800 80px Archivo, sans-serif'; x.fillText(setText(r), 540, 1500);
  x.font = '400 42px Archivo, sans-serif'; x.globalAlpha = .85; x.fillText(`Est. 1-rep max ${fw(Math.round(r.e1))} · ${r.ratio.toFixed(2)}x bodyweight`, 540, 1580);
  x.globalAlpha = 1; x.font = '800 40px Archivo, sans-serif'; x.fillText('Get ranked on Buff\'D', 540, 1800);
  return c.toDataURL('image/png');
}
