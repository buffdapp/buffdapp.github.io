// Mr. Buff: the Buff'D guide character and the first-run tutorial.
// The character is an original drawing made from SVG shapes, so it scales sharply at any size.

let uid = 0;
const SKIN = '#f6b52a', LINE = '#3d0a10', RED = '#d7263d', YEL = '#ffcf3f';

// One arm: shoulder -> elbow -> hand, with a biceps bulge and a fist.
function arm(sh, el, hd, g, opt = {}) {
  const [sx, sy] = sh, [ex, ey] = el, [hx, hy] = hd;
  let dx = ex - sx, dy = ey - sy; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
  let nx = -dy, ny = dx; // normal to the upper arm
  if (Math.abs(ny) > .3) { if (ny > 0) { nx = -nx; ny = -ny; } } // flexed arms: bulge points up
  else if (Math.sign(nx) !== Math.sign(sx - 150)) { nx = -nx; ny = -ny; } // hanging arms: bulge points out
  const bx = sx + (ex - sx) * .55 + nx * 11, by = sy + (ey - sy) * .55 + ny * 11;
  let s = `<g class="${opt.cls || ''}">`;
  s += `<path d="M${sx} ${sy}L${ex} ${ey}" stroke="${LINE}" stroke-width="52" stroke-linecap="round"/>`;
  s += `<path d="M${ex} ${ey}L${hx} ${hy}" stroke="${LINE}" stroke-width="44" stroke-linecap="round"/>`;
  s += `<path d="M${sx} ${sy}L${ex} ${ey}" stroke="url(#${g})" stroke-width="41" stroke-linecap="round"/>`;
  s += `<path d="M${ex} ${ey}L${hx} ${hy}" stroke="url(#${g})" stroke-width="33" stroke-linecap="round"/>`;
  s += `<circle cx="${bx}" cy="${by}" r="25" fill="url(#${g})" stroke="${LINE}" stroke-width="5"/>`;
  s += `<ellipse cx="${bx - 6}" cy="${by - 8}" rx="9" ry="6" fill="#fff3b8" opacity=".75"/>`;
  s += `<path d="M${(sx + ex) / 2 - nx * 6} ${(sy + ey) / 2 - ny * 6}L${ex - nx * 4} ${ey - ny * 4}" stroke="#a65d00" stroke-width="3" stroke-linecap="round" opacity=".5"/>`;
  if (opt.point) { const fx = hx - ex, fy = hy - ey, fl = Math.hypot(fx, fy); s += `<path d="M${hx} ${hy}L${hx + fx / fl * 30} ${hy + fy / fl * 30}" stroke="${LINE}" stroke-width="15" stroke-linecap="round"/><path d="M${hx} ${hy}L${hx + fx / fl * 30} ${hy + fy / fl * 30}" stroke="${SKIN}" stroke-width="8" stroke-linecap="round"/>`; }
  if (opt.thumb) s += `<rect x="${hx - 7}" y="${hy - 42}" width="14" height="30" rx="7" fill="${SKIN}" stroke="${LINE}" stroke-width="4.5"/>`;
  s += `<circle cx="${hx}" cy="${hy}" r="19" fill="${SKIN}" stroke="${LINE}" stroke-width="5"/>`;
  s += `<path d="M${hx - 9} ${hy - 4}h18M${hx - 9} ${hy + 4}h18" stroke="#a65d00" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>`;
  return s + '</g>';
}

const POSES = {
  flex:   { L: [[24, 150], [36, 78]], R: [[276, 150], [264, 78]] },
  wave:   { L: [[58, 244], [70, 310]], R: [[268, 118], [290, 46]], wave: true },
  point:  { L: [[44, 238], [104, 282]], R: [[268, 116], [296, 60]], point: true },
  thumbs: { L: [[44, 238], [104, 282]], R: [[262, 236], [232, 190]], thumb: true },
};

export function mrBuff(pose = 'wave', size = 150) {
  const id = 'mb' + (++uid), P = POSES[pose] || POSES.wave;
  const L = arm([80, 166], P.L[0], P.L[1], id + 'g'), R = arm([220, 166], P.R[0], P.R[1], id + 'g', { point: P.point, thumb: P.thumb, cls: P.wave ? 'mbwave' : '' });
  return `<svg class="mb" width="${size}" height="${size * 1.15}" viewBox="-14 0 332 380" role="img" aria-label="Mr. Buff, ${pose}">
  <defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd85a"/><stop offset="1" stop-color="#e99d16"/></linearGradient></defs>
  <rect x="98" y="314" width="104" height="66" rx="8" fill="#1b1517" stroke="${LINE}" stroke-width="5"/>
  <rect x="98" y="312" width="104" height="14" rx="5" fill="${YEL}" stroke="${LINE}" stroke-width="4"/>
  <path d="M130 116 C114 130,96 140,78 150 L222 150 C204 140,186 130,170 116 Z" fill="url(#${id}g)" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M78 150 C100 140,200 140,222 150 C242 178,230 232,202 292 L198 316 L102 316 L98 292 C70 232,58 178,78 150 Z" fill="url(#${id}g)" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M86 188 C100 214,124 216,132 198 M214 188 C200 214,176 216,168 198" fill="none" stroke="#a65d00" stroke-width="4" stroke-linecap="round" opacity=".7"/>
  <path d="M112 146 L128 146 C132 176,140 192,150 194 C160 192,168 176,172 146 L188 146 C192 200,206 240,200 294 L100 294 C94 240,108 200,112 146 Z" fill="${RED}" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M106 292 L194 292" stroke="#9d1426" stroke-width="5"/>
  <text x="150" y="252" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="34" fill="${YEL}" letter-spacing="1">B'D</text>
  <circle cx="80" cy="166" r="31" fill="url(#${id}g)" stroke="${LINE}" stroke-width="5"/><circle cx="220" cy="166" r="31" fill="url(#${id}g)" stroke="${LINE}" stroke-width="5"/>
  <ellipse cx="74" cy="156" rx="12" ry="8" fill="#fff3b8" opacity=".7"/><ellipse cx="214" cy="156" rx="12" ry="8" fill="#fff3b8" opacity=".7"/>
  <rect x="132" y="104" width="36" height="30" fill="url(#${id}g)" stroke="${LINE}" stroke-width="5"/>
  <circle cx="106" cy="84" r="10" fill="${SKIN}" stroke="${LINE}" stroke-width="4.5"/><circle cx="194" cy="84" r="10" fill="${SKIN}" stroke="${LINE}" stroke-width="4.5"/>
  <ellipse cx="150" cy="80" rx="44" ry="48" fill="url(#${id}g)" stroke="${LINE}" stroke-width="5"/>
  <path d="M108 60 C110 30,190 30,192 60 Z" fill="#2a1712"/>
  <rect x="105" y="52" width="90" height="17" rx="7" fill="${RED}" stroke="${LINE}" stroke-width="4.5"/><rect x="108" y="58" width="84" height="4" fill="${YEL}"/>
  <path d="M193 60 L220 72 L216 52 Z" fill="${RED}" stroke="${LINE}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M121 74 L141 70 M159 70 L179 74" stroke="${LINE}" stroke-width="6" stroke-linecap="round"/>
  <ellipse cx="132" cy="86" rx="8" ry="9" fill="#fff" stroke="${LINE}" stroke-width="3"/><ellipse cx="168" cy="86" rx="8" ry="9" fill="#fff" stroke="${LINE}" stroke-width="3"/>
  <circle cx="134" cy="88" r="4.5" fill="${LINE}"/><circle cx="170" cy="88" r="4.5" fill="${LINE}"/>
  <path d="M147 92 C146 98,150 101,154 99" fill="none" stroke="#a65d00" stroke-width="3" stroke-linecap="round"/>
  <path d="M128 104 C138 120,162 120,172 104 Z" fill="${LINE}"/><path d="M132 105 L168 105 L166 110 L134 110 Z" fill="#fff"/>
  <path d="M138 121 C146 125,154 125,162 121" fill="none" stroke="#a65d00" stroke-width="3" stroke-linecap="round" opacity=".7"/>
  ${L}${R}
</svg>`;
}

/* ---------- tutorial ---------- */
const CSS = `
#tut{position:fixed;inset:0;z-index:30;font-family:Archivo,system-ui,sans-serif}
#tut .dim{position:absolute;inset:0;background:#000a}
#tut .spot{position:absolute;border-radius:16px;box-shadow:0 0 0 9999px #000a,0 0 0 3px #ffcf3f;transition:all .35s ease;pointer-events:none;animation:spot 1.6s ease-in-out infinite}
@keyframes spot{50%{box-shadow:0 0 0 9999px #000a,0 0 0 7px #ffcf3f88}}
#tut .skip{position:absolute;top:calc(12px + env(safe-area-inset-top));left:12px;text-align:left;color:#fff}
#tut .skip button{min-height:40px;border-radius:99px;border:1px solid #fff6;background:#0008;color:#fff;font-weight:800;font-size:14px;padding:0 14px}
#tut .skip small{display:block;font-size:12px;opacity:.8;margin-top:4px}
#tut .box{position:absolute;left:10px;right:10px;bottom:calc(74px + env(safe-area-inset-bottom));max-width:460px;margin:0 auto;display:grid;grid-template-columns:118px minmax(0,1fr);align-items:end;gap:4px}
#tut.big .box{top:50%;bottom:auto;transform:translateY(-50%);grid-template-columns:1fr;justify-items:center}
#tut .mb{display:block;animation:mbin .5s cubic-bezier(.3,1.5,.5,1) both}
#tut .mbwave{transform-origin:220px 166px;transform-box:view-box;animation:wv .9s ease-in-out infinite alternate}
@keyframes mbin{from{transform:translateY(40px) scale(.7);opacity:0}}
@keyframes wv{from{transform:rotate(-9deg)}to{transform:rotate(7deg)}}
#tut .bub{position:relative;background:#fff;color:#151214;border-radius:18px;padding:14px 14px 12px;box-shadow:0 10px 30px #0006;font-size:16px;line-height:1.45;margin-bottom:26px}
#tut .bub::before{content:"";position:absolute;left:-10px;bottom:26px;border:10px solid transparent;border-right-color:#fff;border-left:0}
#tut.big .bub{margin:6px 0 0;max-width:340px;text-align:center}
#tut.big .bub::before{left:50%;top:-10px;bottom:auto;margin-left:-10px;border:10px solid transparent;border-bottom-color:#fff;border-top:0}
#tut .bub b.nm{display:block;color:#d7263d;font-family:Anton,Impact,sans-serif;font-weight:400;font-size:18px;letter-spacing:.02em;margin-bottom:2px}
#tut .ctl{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px}
#tut.big .ctl{justify-content:center;flex-direction:column}
#tut .dots{display:flex;gap:5px}#tut .dots i{width:7px;height:7px;border-radius:9px;background:#ddd}#tut .dots i.on{background:#d7263d;width:16px}
#tut .nx{min-height:42px;border-radius:12px;border:0;background:#d7263d;color:#fff;font-weight:800;font-size:15px;padding:0 18px}
#tut .ex{display:flex;justify-content:center;margin-top:8px}
@media (prefers-reduced-motion:reduce){#tut *{animation:none!important;transition:none!important}}
`;
let steps = [], at = 0, hooks = {};
// hooks: { show(tab), done(), badge() } supplied by the app
export function initTutorial(h) { hooks = h; if (!document.getElementById('tutcss')) { const s = document.createElement('style'); s.id = 'tutcss'; s.textContent = CSS; document.head.appendChild(s); } }

const INTRO = [
  { big: 1, pose: 'wave', line: "Yo! I'm Mr. Buff. Welcome to Buff'D. Give me 30 seconds and I'll show you how this works.", next: "Let's go" },
  { pose: 'point', line: "First, tell me about you. Height, weight and age keep your ranks fair. Then add your best lifts if you know them. New to lifting? Just skip that part.", next: 'Got it', pause: 1 },
];
const TOUR = [
  { tab: 'me', target: '#t-me .stage', pose: 'point', line: "That's you. Spin it with your finger. Every time you beat your best on a lift, the muscles you worked get bigger." },
  { tab: 'me', target: '#t-me .stage .ov.tl', pad: 8, pose: 'flex', line: "This is your rank, from Sprout all the way up to Apex. Tap any muscle to see its own rank." },
  { tab: 'me', target: '#t-me .tog', pad: 6, pose: 'point', line: "Flip to Sore to see what's still recovering. I'll even pick the best day to train." },
  { tab: 'me', target: '#t-me .startc', pad: 4, pose: 'point', line: 'Hit this to start your next workout. Check off your sets as you go.' },
  { tab: 'me', pose: 'thumbs', badge: 1, line: 'Beat your best and you get a rank card. Screenshot it and flex on the group chat.' },
  { tab: 'log', target: '#tabs [data-t=log]', pose: 'point', line: "Your split lives in Train. Got one in your Notes app? Tap Manage splits and paste it in. I'll set it up for you." },
  { tab: 'prog', target: '#tabs [data-t=prog]', pose: 'point', line: 'Progress shows your body then vs now, a chart for every lift, and all your ranks.' },
  { tab: 'me', target: '#gear', pad: 6, pose: 'point', line: 'Settings are up here: kg or lb, your stats and backups. Your stuff saves on this phone, so back it up now and then.' },
  { tab: 'me', pose: 'flex', line: "That's it. Now go lift something heavy. I'm watching.", next: "Let's go" },
];
// mode: 'intro' (first open, before setup), 'tour' (after setup), 'replay' (welcome then tour)
export function startTutorial(mode) {
  steps = mode === 'intro' ? INTRO : mode === 'replay' ? [{ ...INTRO[0], next: 'Next' }, ...TOUR] : TOUR;
  at = 0; draw();
}
function close() { const el = document.getElementById('tut'); if (el) el.remove(); window.removeEventListener('resize', place); }
function draw() {
  const st = steps[at]; if (!st) { close(); hooks.done && hooks.done('done'); return; }
  if (st.tab && hooks.show) hooks.show(st.tab);
  let el = document.getElementById('tut');
  if (!el) { el = document.createElement('div'); el.id = 'tut'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Tutorial'); document.body.appendChild(el); window.addEventListener('resize', place); }
  el.className = st.big ? 'big' : '';
  const total = steps.length;
  el.innerHTML = `<div class="dim"></div><div class="spot" hidden></div>
  <div class="skip"><button data-tut="skip">Skip tutorial</button><small>Used Buff'D before? Skip it.</small></div>
  <div class="box"><div>${mrBuff(st.pose, st.big ? 190 : 118)}</div>
  <div class="bub"><b class="nm">Mr. Buff</b>${st.line}${st.badge && hooks.badge ? `<div class="ex">${hooks.badge()}</div>` : ''}
  <div class="ctl"><div class="dots">${Array.from({ length: total }, (_, k) => `<i class="${k === at ? 'on' : ''}"></i>`).join('')}</div><button class="nx" data-tut="next">${st.next || 'Next'}</button></div></div></div>`;
  el.onclick = e => { const b = e.target.closest('[data-tut]'); if (!b) return;
    if (b.dataset.tut === 'skip') { close(); hooks.done && hooks.done('done'); return; }
    if (st.pause) { close(); hooks.done && hooks.done('pending'); return; }
    at++; draw(); };
  setTimeout(place, 60); setTimeout(place, 400);
}
function place() {
  const st = steps[at], el = document.getElementById('tut'); if (!el || !st) return;
  const spot = el.querySelector('.spot'), dim = el.querySelector('.dim'), t = st.target && document.querySelector(st.target);
  if (!t) { spot.hidden = true; dim.hidden = false; return; }
  t.scrollIntoView({ block: 'nearest' });
  const r = t.getBoundingClientRect(), p = st.pad ?? 4;
  Object.assign(spot.style, { left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + p * 2 + 'px', height: r.height + p * 2 + 'px' });
  spot.hidden = false; dim.hidden = true;
}
