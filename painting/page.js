// ── squidzombie.com — the living painting: the page around it ───────
// The label beside the picture, the four controls, the about panel, and
// the fading of all of it when nobody is touching anything.

(() => {
'use strict';
const P = window.Painting;
const $ = (id) => document.getElementById(id);
if (!P || !P.ok) return;

const credit = $('credit'), toastEl = $('toast'), about = $('about');
const mic = $('b-mic'), canvas = $('painting');

// ── the label ────────────────────────────────────────────────────────
const el = (tag, text, attrs = {}) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
};
const titleLink = (s) => (s.u ? el('a', s.t, { href: s.u, target: '_blank', rel: 'noopener' }) : el('a', s.t));
const byline = (s) => [[s.a, s.d].filter(Boolean).join(', '), s.i, s.l].filter(Boolean).join(' · ');

function label({ scene, from, blend }) {
  credit.textContent = '';
  const top = el('span', '', { class: 'line' });
  if (from) {
    // two pictures share the canvas: both are named
    top.append(titleLink(from), el('span', blend === 'cross' ? ' in the colours of ' : ' giving way to ', { class: 'join' }), titleLink(scene));
    credit.append(top, el('span', `${from.a || ''} · ${scene.a || ''}`.replace(/^ · | · $/g, ''), { class: 'line' }));
  } else {
    top.append(titleLink(scene));
    credit.append(top, el('span', byline(scene), { class: 'line' }));
  }
  credit.classList.remove('swap'); void credit.offsetWidth; credit.classList.add('swap');
  canvas.setAttribute('aria-label', `A painting that keeps repainting itself. On the easel: ${scene.t}${scene.a ? ', ' + scene.a : ''}.`);
  for (const li of document.querySelectorAll('#works li')) li.classList.toggle('now', li.dataset.i === String(P.scene().index));
}
P.on('scene', label);
label(P.scene());

// ── fading away when idle ────────────────────────────────────────────
let idleTimer = 0;
function wake(ms = 3500) {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    // not while a control has the keyboard, the pointer rests on one, or the panel is open
    if (about.open || document.querySelector('.deck :focus-visible, .home:focus-visible, .deck:hover, .home:hover')) return wake();
    document.body.classList.add('idle');
  }, ms);
}
for (const ev of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(ev, () => wake(), { passive: true });
wake(6500);

let toastTimer = 0;
function toast(text, ms = 3200) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

// ── microphone ───────────────────────────────────────────────────────
function showMic(on) {
  mic.setAttribute('aria-pressed', String(on));
  $('mic-label').textContent = on ? 'Turn the microphone off' : 'Turn the microphone on';
  if (!on) mic.style.removeProperty('--level');
}
(function ring() {                       // the ring round the button swells with what it hears
  requestAnimationFrame(ring);
  if (P.sound.on) mic.style.setProperty('--level', P.sound.peek().level);
})();
P.onSoundEnd = () => showMic(false);

async function toggleMic() {
  if (P.sound.on) { P.sound.stop(); showMic(false); toast('Microphone off.'); return; }
  try {
    await P.sound.start();
    showMic(true);
    toast(P.sound.test ? `Listening to test sound (${P.sound.test}), not the microphone.` : 'Listening. Talk, clap, or play something.');
  } catch (e) {
    showMic(false);
    const blocked = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
    toast(blocked ? 'Microphone blocked. The painting carries on without it.' : 'No microphone found. The painting carries on without it.', 4500);
  }
}

// ── next, full screen, save ──────────────────────────────────────────
function next() {
  if (!P.next()) toast('The next painting is on its way.');
}

const root = document.documentElement;
const canFull = root.requestFullscreen || root.webkitRequestFullscreen;
if (!canFull) $('b-full').hidden = true;        // iPhones can't; "Add to Home Screen" is their full screen
function fullscreen() {
  if (!canFull) return;
  if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else { const r = canFull.call(root); if (r && r.catch) r.catch(() => {}); }
}

async function save() {
  const blob = await P.snapshot();
  if (!blob) { toast('Couldn’t save a snapshot.'); return; }
  const slug = (P.scene().scene.t || 'painting').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  const a = el('a', '', { href: URL.createObjectURL(blob), download: `living-painting-${slug}.jpg` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  toast('Snapshot saved.');
}

// ── the about panel ──────────────────────────────────────────────────
function openAbout() {
  const list = $('works');
  if (!list.children.length) {
    const places = [...new Set(P.scenes.map((s) => s.i).filter(Boolean))];
    $('works-intro').textContent = `There are ${P.scenes.length}, all in the public domain` +
      (places.length ? `, from ${places.length > 1 ? places.slice(0, -1).join(', ') + ' and ' + places[places.length - 1] : places[0]}` : '') +
      '. In this order they make a journey, and then begin again.';
    P.scenes.forEach((s, i) => {
      const li = el('li'); li.dataset.i = String(i);
      li.append(titleLink(s), document.createTextNode(byline(s) ? ' ' + byline(s) : ''));
      list.append(li);
    });
  }
  for (const li of list.children) li.classList.toggle('now', li.dataset.i === String(P.scene().index));
  about.showModal();
  const now = list.querySelector('.now');
  if (now) now.scrollIntoView({ block: 'nearest' });
  about.scrollTop = 0;
}
about.addEventListener('click', (e) => { if (e.target === about) about.close(); });   // a click on the backdrop
about.addEventListener('close', () => wake());

mic.addEventListener('click', toggleMic);
$('b-next').addEventListener('click', next);
$('b-full').addEventListener('click', fullscreen);
$('b-save').addEventListener('click', save);
$('b-info').addEventListener('click', openAbout);

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || about.open) return;
  const k = e.key.toLowerCase();
  if (k === 'm') toggleMic();
  else if (k === 'n' || k === 'arrowright') next();
  else if (k === 'f') fullscreen();
  else if (k === 's') save();
  else if (k === '?' || k === 'i') openAbout();
});

if (P.sound.test) toggleMic();           // ?sound=… : start the synthesised sound straight away
})();
