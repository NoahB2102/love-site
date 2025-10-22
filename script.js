// ===== Utilities (null-sicher) =====
const $ = (id) => document.getElementById(id);
const on = (el, ev, fn, opts) => { if (el) el.addEventListener(ev, fn, opts); };

// ===== Elements =====
const audio = $('player');
const startBtn = $('startBtn');
const muteBtn  = $('muteBtn');
const loveMeter = $('loveMeter');
const loveValue = $('loveValue');
const moreBtn   = $('moreBtn');
const shuffleBtn = $('shuffleBtn');
const shareBtn  = $('shareBtn');
const resetBtn  = $('resetBtn');
const spawnHeartsBtn = $('spawnHearts');

const nickInput = $('nickInput');
const nickSave  = $('nickSave');
const whoSpan   = $('who');

const letter = $('letter');
const closeLetter = $('closeLetter');
const okLetter = $('okLetter');
const holdBtn = $('holdBtn');

const reasonsUL = $('reasons');
const heartCountEl = $('heartCount');

// ===== Lyrics Sync =====
const lyricsView = document.getElementById('lyricsView');
let lyrics = [];   // [{t: Sekunden, text: '...'}]
let lastActive = -1;

async function loadLRC(url){
  try{
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const raw = await res.text();
    lyrics = parseLRC(raw);
    renderLyrics(lyrics);
  }catch(e){
    console.warn('Lyrics konnten nicht geladen werden:', e.message);
  }
}

function parseLRC(text){
  const lines = text.split(/\r?\n/);
  const out = [];
  const re = /^\[(\d{2}):(\d{2})(?:\.(\d{1,2}))?\]\s*(.*)$/;
  for (const line of lines){
    const m = line.match(re);
    if (!m) continue;
    const mm = parseInt(m[1],10);
    const ss = parseInt(m[2],10);
    const cs = m[3] ? parseInt(m[3].padEnd(2,'0'),10) : 0; // Hundertstel → 2 Stellen
    const t  = mm*60 + ss + cs/100;
    out.push({ t, text: m[4] || '' });
  }
  return out.sort((a,b)=>a.t - b.t);
}

function renderLyrics(arr){
  if (!lyricsView) return;
  lyricsView.innerHTML = '';
  for (let i=0;i<arr.length;i++){
    const div = document.createElement('div');
    div.className = 'lyric-line';
    div.dataset.t = String(arr[i].t);
    div.textContent = arr[i].text || ' ';
    lyricsView.appendChild(div);
  }
  lastActive = -1;
}

function syncLyrics(current){
  if (!lyrics.length || !lyricsView) return;
  // finde letzte Zeile, deren t <= current
  let idx = -1;
  for (let i=0;i<lyrics.length;i++){
    if (lyrics[i].t <= current) idx = i; else break;
  }
  if (idx < 0 || idx === lastActive) return;

  // Klassen updaten
  const nodes = lyricsView.querySelectorAll('.lyric-line');
  nodes.forEach(n => n.classList.remove('active'));
  const node = nodes[idx];
  if (node){
    node.classList.add('active','enter');
    setTimeout(()=>node.classList.remove('enter'), 260);
    // in Sicht scrollen
    node.scrollIntoView({ block:'center', behavior:'smooth' });
  }
  lastActive = idx;
}

// beim Zeitupdate synchronisieren
if (audio){
  audio.addEventListener('timeupdate', () => syncLyrics(audio.currentTime));
  audio.addEventListener('seeked', () => { lastActive = -1; syncLyrics(audio.currentTime); });
}

// LRC laden (beim Start)
loadLRC('lyrics.lrc');

// ===== Data =====
let compliments = [
  'Deine Augen sind mein Lieblingsort.',
  'Du bringst Ruhe in meinen Kopf und Feuer in mein Herz.',
  'Mit dir fühlt sich selbst Regen nach Sonne an.',
  'Du bist mein sicherer Hafen.',
  'Ich liebe, wie du lachst – es steckt an.',
  'Jede Sekunde mit dir ist ein Upgrade fürs Leben.',
  'Du machst mich zu einer besseren Version von mir.',
  'Du bist das Beste, was mir passiert ist.',
  'Mit dir fühlt sich „Zuhause“ überall an.'
];

// ===== Local state =====
let heartCount = Number(localStorage.getItem('heartCount') || 0);
if (heartCountEl) heartCountEl.textContent = heartCount;

const savedNick = localStorage.getItem('nick');
if (savedNick && whoSpan && nickInput) {
  whoSpan.textContent = savedNick;
  nickInput.value = savedNick;
}

// ===== Name speichern =====
on(nickSave, 'click', () => {
  const v = (nickInput?.value || '').trim();
  if (!v) return;
  localStorage.setItem('nick', v);
  if (whoSpan) whoSpan.textContent = v;
});

// ===== Audio / Start =====
(async () => {
  try { if (audio) { audio.muted = true; await audio.play(); } }
  catch(e) { /* ok – startet nach Button */ }
})();

on(startBtn, 'click', async () => {
  try {
    if (!audio) return alert('Kein Audio-Element gefunden.');
    await audio.play();      // sicher starten
    audio.muted = false;     // dann entmuten
    confettiBurst();
    startBtn.textContent = 'Läuft ❤️';
    startBtn.disabled = true;
  } catch(e) {
    console.error('Audio-Play-Fehler:', e, audio?.error);
    alert('Konnte die Musik nicht starten. Prüfe ./assets/song.mp3 und klicke erneut.');
  }
});

on(muteBtn, 'click', () => {
  if (!audio) return;
  const newMuted = !(audio.muted || audio.volume === 0);
  audio.muted = newMuted;
  muteBtn.setAttribute('aria-pressed', String(newMuted));
  muteBtn.textContent = newMuted ? '🔇 Ton an' : '🔈 Ton aus';
});

// ===== Compliments =====
on(moreBtn, 'click', () => {
  if (!reasonsUL) return;
  const idx = Math.floor(Math.random() * compliments.length);
  const li = document.createElement('li');
  li.textContent = compliments[idx];
  reasonsUL.appendChild(li);
  heartRise();
});

on(shuffleBtn, 'click', () => {
  if (!reasonsUL) return;
  compliments = compliments.sort(() => Math.random() - .5);
  reasonsUL.querySelectorAll('li').forEach(li => li.remove());
  compliments.slice(0,3).forEach(t => {
    const li = document.createElement('li');
    li.textContent = t;
    reasonsUL.appendChild(li);
  });
  confettiBurst();
});

// ===== Love Meter =====
on(loveMeter, 'input', e => {
  if (loveValue) loveValue.textContent = e.target.value + '%';
});

// ===== Share / Reset =====
on(shareBtn, 'click', async () => {
  const data = { title: 'Für dich ❤️', text: 'Eine kleine Überraschung nur für dich.', url: location.href };
  if (navigator.share) { try { await navigator.share(data); } catch(e){} }
  else { await navigator.clipboard.writeText(location.href); alert('Link kopiert!'); }
});

on(resetBtn, 'click', () => {
  localStorage.removeItem('nick');
  localStorage.removeItem('heartCount');
  if (whoSpan) whoSpan.textContent = 'du';
  if (nickInput) nickInput.value = '';
  heartCount = 0; if (heartCountEl) heartCountEl.textContent = '0';
});

// ===== Letter (Dialog) – robust, inkl. Fallback =====
const dialogSupported = !!(letter && typeof letter.showModal === 'function');

function openLetter(){
  if (!letter) return;
  if (dialogSupported) letter.showModal();
  else letter.setAttribute('open', ''); // non-modal fallback
}
function closeLetterFn(){
  if (!letter) return;
  if (dialogSupported) letter.close();
  else letter.removeAttribute('open');
}

// Hold-to-open (2s) + Click-Fallback
let holdTimer = null;
const startHold = () => { holdTimer = setTimeout(openLetter, 2000); if (holdBtn) holdBtn.textContent = '...halten...'; };
const endHold = () => { clearTimeout(holdTimer); if (holdBtn) holdBtn.textContent = 'Halte 2 Sekunden für einen Brief 💌'; };

on(holdBtn, 'mousedown', startHold);
on(holdBtn, 'touchstart', startHold, {passive:true});
['mouseup','mouseleave','touchend','touchcancel'].forEach(evt => on(holdBtn, evt, endHold));

// zusätzlicher Fallback: normaler Klick öffnet auch
on(holdBtn, 'click', () => openLetter());

on(closeLetter, 'click', closeLetterFn);
on(okLetter, 'click', closeLetterFn);

// ===== Hearts / Canvas =====
const canvas = $('bg');
const ctx = canvas ? canvas.getContext('2d') : null;
let w = 0, h = 0;
let hearts = [];

function resize() {
  if (!canvas) return;
  w = canvas.width = window.innerWidth;
  h = canvas.height = window.innerHeight;
}
on(window, 'resize', resize);
resize();

// Ein Heart-Objekt mit Position, Größe, Rotation, Speed, Wobble
function makeHeart() {
  const base = 14 + Math.random()*26;   // Grundgröße
  return {
    x: Math.random()*w,
    y: h + 30,
    size: base,
    speed: 0.6 + Math.random()*1.2,
    alpha: 0.75 + Math.random()*0.25,
    rot: Math.random()*Math.PI*2,
    rotSpeed: (Math.random()*0.6 - 0.3) * 0.01,
    wobble: Math.random()*Math.PI*2,
    wobbleAmp: 2 + Math.random()*5
  };
}

// Bezier-Herzpfad (0,0) = Mitte unten; s = Größe
function heartPath(ctx, s){
  const k = s;
  ctx.beginPath();
  // Start unten
  ctx.moveTo(0, 0.25*k);
  // Linke Hälfte
  ctx.bezierCurveTo(-0.55*k, 0.25*k, -k, -0.2*k, -k, -0.55*k);
  ctx.bezierCurveTo(-k, -0.95*k, -0.7*k, -1.2*k, -0.35*k, -1.25*k);
  ctx.bezierCurveTo(-0.05*k, -1.3*k, 0, -1.05*k, 0, -0.95*k);
  // Rechte Hälfte (spiegeln)
  ctx.bezierCurveTo(0, -1.05*k, 0.05*k, -1.3*k, 0.35*k, -1.25*k);
  ctx.bezierCurveTo(0.7*k, -1.2*k, k, -0.95*k, k, -0.55*k);
  ctx.bezierCurveTo(k, -0.2*k, 0.55*k, 0.25*k, 0, 0.25*k);
  ctx.closePath();
}

function drawHeart(hObj){
  if (!ctx) return;
  const {x,y,size,alpha,rot,wobble,wobbleAmp} = hObj;

  ctx.save();
  ctx.translate(x, y + Math.sin(wobble)*wobbleAmp);
  ctx.rotate(rot);

  // weiches Pink-Gradient
  const grad = ctx.createRadialGradient(0, -0.6*size, size*0.2, 0, 0, size*1.2);
  grad.addColorStop(0, 'rgba(255,160,200,0.95)');
  grad.addColorStop(0.4, 'rgba(255,120,180,0.95)');
  grad.addColorStop(1, 'rgba(255,95,162,0.85)');

  ctx.globalAlpha = alpha;
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(255,95,162,0.5)';
  ctx.shadowBlur = 12;

  heartPath(ctx, size);
  ctx.fill();
  ctx.restore();
}

function loop(){
  if (ctx) {
    ctx.clearRect(0,0,w,h);
    // stetig neue Herzen
    if (hearts.length < 90 && Math.random()<0.65) hearts.push(makeHeart());

    hearts.forEach(hObj => {
      hObj.y -= hObj.speed;
      hObj.rot += hObj.rotSpeed;
      hObj.wobble += 0.04;            // leichtes Wippen
      drawHeart(hObj);
    });
    hearts = hearts.filter(hObj => hObj.y > -80);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Explosions-/Regen-Spawner
function heartRise(){ hearts.push(makeHeart()); }
function confettiBurst(){ for (let i=0;i<50;i++) setTimeout(()=>hearts.push(makeHeart()), i*12); }

// globaler Herzregen-Button
on(spawnHeartsBtn, 'click', () => { confettiBurst(); confettiBurst(); });

// Tap anywhere → spark + heart + counter
on(document, 'pointerdown', (e) => {
  makeSpark(e.clientX, e.clientY);
  heartRise();
  heartCount++; if (heartCountEl) heartCountEl.textContent = heartCount;
  localStorage.setItem('heartCount', String(heartCount));
});

// Sparkle feedback
function makeSpark(x,y){
  const el = document.createElement('div');
  el.className = 'spark';
  el.style.left = x+'px';
  el.style.top = y+'px';
  document.body.appendChild(el);
  setTimeout(()=>el.remove(), 600);
}
