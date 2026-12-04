// Selma, a slow movement journal.
// Which moves are done today, in one go or spread through the day.
// Everything is stored in this browser (localStorage); there is no server.

'use strict';

const STORE_KEY = 'selma-move.v1';
const BACKUP_KEY = 'selma-move.backup'; // the day the last backup was saved

// In routine order. 'close' keeps its old key so saved ticks stay put.
const GROUPS = [
  { key: 'strength', title: 'Strength', sub: 'the no-sweat workout' },
  { key: 'shadow', title: 'Shadowboxing', sub: 'two punches at a time' },
  { key: 'stretch', title: 'Stretch', sub: 'ten seconds or more' },
  { key: 'close', title: 'Stillness', sub: 'sit, breathe, rise' },
];

const PUNCH_PAIRS = [
  ['shadow', 'Jab and cross', 'Lead hand straight out, then the rear hand', false],
  ['shadow', 'Hooks', 'Lead hook, then rear hook', false],
  ['shadow', 'Uppercuts', 'Lead uppercut, then rear uppercut', false],
];

// The routine as it stood in December 2026 (see morning-movement/routine.md).
const STARTING_MOVES = [
  ['strength', 'Squats', 'Sit the hips back and down, then stand', false],
  ['strength', 'Wall pushups', 'Hands on the wall, lower the chest toward it, push away', false],
  ['strength', 'Wall angels', 'Back to the wall, slide the arms up and down it', false],
  ['strength', 'Heel raises', 'Rise onto the balls of the feet, lower slowly', false],
  ['strength', 'Side lunges', 'Step wide, sink into one knee, keep the other leg straight', true],
  ['strength', 'Chair dips', 'Hands on the edge of a chair behind you, lower and press up', false],
  ['strength', 'Supermans', 'Face down, lift the arms and legs off the floor', false],
  ['strength', 'Plank', 'A straight line from head to heels', false],
  ['strength', 'Standing side leg lifts', 'Stand tall, lift a straight leg out to the side', true],
  ['strength', 'Single-leg running balance', 'Running arms, back leg lifted as high as it goes', true],
  ['strength', 'Crunches', 'On the back, curl the shoulders toward the knees', false],
  ['strength', 'Russian twists', 'Seated and leaning back, rotate side to side', false],
  ['strength', 'Alternating heel touches', 'Knees bent, reach a hand to each heel in turn', false],
  ...PUNCH_PAIRS,
  ['stretch', 'Sky reach', 'Stand tall, both arms overhead', false],
  ['stretch', 'Deep squat', 'All the way down ("ass to grass") and hold', false],
  ['stretch', 'Hamstring stretch', 'Fold toward straight legs, standing or seated', false],
  ['stretch', "Runner's stretch", 'Lunge with the back leg long', true],
  ['stretch', 'Butterfly', 'Soles of the feet together, knees falling open', false],
  ['stretch', 'Cat-cow', 'On all fours, round the spine, then arch it', false],
  ['stretch', "Child's pose", 'Sit back on the heels, arms reaching forward', false],
  ['stretch', 'Downward dog', 'Hips high, an upside-down V', false],
  ['stretch', 'Cobra', 'On the belly, press the chest up', false],
  ['stretch', 'Quad stretch', 'Pull a heel toward the seat', true],
  ['stretch', 'Neck stretch', 'Ear toward the shoulder, gently', true],
  ['stretch', 'Spinal twist', 'Rotate through the spine, seated or lying', true],
  ['stretch', 'Hip flexor stretch', 'Kneeling lunge, hips pressed forward', true],
  ['stretch', 'Pigeon', 'Front shin across, back leg long', true],
  ['stretch', 'Arm crossover', 'Pull one arm across the chest', true],
  ['close', 'Breathe, meditate, give thanks', 'On the cushion, deep breaths and gratitude', false],
  ['close', 'Rise', 'Stand up from the floor, slowly and on purpose (from Built to Move)', false],
];

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const newId = () => Math.random().toString(36).slice(2, 10);

// ---- Storage ----

const toMove = ([group, name, about, sides]) => ({ id: newId(), group, name, about, sides });

function blankState() {
  return {
    version: 3,
    moves: STARTING_MOVES.map(toMove),
    done: {}, // { 'YYYY-MM-DD': { moveId: time it was ticked, in ms } }
    rides: {}, // { 'YYYY-MM-DD': time it was marked, in ms }: saddle days, the bike ride home
  };
}

// Version 2 (December 2026): the six punches split into three pairs in their own
// Shadowboxing group. The old move stays behind the scenes for the days it was done.
function upgrade(s) {
  if ((s.version || 1) < 2) {
    const six = s.moves.find((m) => m.name === 'The six punches' && !m.retired);
    let at = s.moves.length;
    if (six) {
      at = s.moves.indexOf(six);
      if (Object.values(s.done).some((d) => d[six.id])) six.retired = true;
      else s.moves.splice(at, 1);
    }
    if (!s.moves.some((m) => m.group === 'shadow')) s.moves.splice(at, 0, ...PUNCH_PAIRS.map(toMove));
    s.version = 2;
  }
  // Version 3 (December 2026): the deep squat hold counts as a stretch, not strength.
  // Ticks stay with it, so past days show it in its new group.
  if (s.version < 3) {
    const squat = s.moves.find((m) => m.name === 'Deep squat' && m.group === 'strength');
    if (squat) {
      s.moves.splice(s.moves.indexOf(squat), 1);
      squat.group = 'stretch';
      const sky = s.moves.findIndex((m) => m.name === 'Sky reach' && m.group === 'stretch');
      const firstStretch = s.moves.findIndex((m) => m.group === 'stretch');
      const at = sky >= 0 ? sky + 1 : firstStretch >= 0 ? firstStretch : s.moves.length;
      s.moves.splice(at, 0, squat);
    }
    s.version = 3;
  }
  return s;
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && Array.isArray(saved.moves)) return upgrade({ done: {}, rides: {}, ...saved });
  } catch (e) { /* fall through to a fresh start */ }
  return blankState();
}

let state = load();

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { toast('Selma could not save just now. Is the browser storage full?'); }
}
save();

// ---- Days ----

const pad = (n) => String(n).padStart(2, '0');
function dayKey(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function fromKey(key) { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); }
function shiftDay(key, by) { const d = fromKey(key); d.setDate(d.getDate() + by); return dayKey(d); }
const longDate = (key) => fromKey(key).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const shortDate = (key) => fromKey(key).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const clock = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase().replace(' ', ' ');

function dayName(key) {
  const today = dayKey();
  if (key === today) return 'Today';
  if (key === shiftDay(today, -1)) return 'Yesterday';
  return fromKey(key).toLocaleDateString('en-US', { weekday: 'long' });
}

// Only the last seven days are shown: enough to notice a slow week, not a log.
// Older ticks stay saved (and in backups), just out of sight.
const WEEK = 7;
const oldestShown = () => shiftDay(dayKey(), -(WEEK - 1));

let viewing = null; // null follows today, even past midnight; otherwise a day key
const shownDay = () => (viewing && viewing >= oldestShown() ? viewing : dayKey());

// The moves to show for a day: everything current, plus any taken away since
// that were done that day, so the record stays whole.
function movesFor(group, key) {
  const done = state.done[key] || {};
  return state.moves.filter((m) => m.group === group && (!m.retired || done[m.id]));
}

// ---- Today (or any day) ----

const BIKE = '<svg class="bike" viewBox="0 0 32 32" aria-hidden="true"><circle cx="8" cy="20" r="5.5"/><circle cx="24" cy="20" r="5.5"/><path d="M8 20 L13 11 H21 L24 20 M13 11 L16.5 20 L21 11 M11.5 8 H15 M20 8 H23 L21 11"/></svg>';
const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4 L6.6 11.4 L12.5 4.8"/></svg>';

function renderDay() {
  const key = shownDay();
  const today = dayKey();
  const done = state.done[key] || {};
  const isToday = key === today;

  const groups = GROUPS.map((g) => {
    const moves = movesFor(g.key, key);
    if (!moves.length) return '';
    const allDone = moves.every((m) => done[m.id]);
    const anyDone = moves.some((m) => done[m.id]);
    const tool = allDone
      ? `<span class="all-done">All done</span><button class="link small" data-action="untick-all" data-group="${g.key}">Untick all</button>`
      : `<button class="btn small" data-action="tick-all" data-group="${g.key}">${anyDone ? 'Did the rest' : 'Did them all'}</button>`;
    const rows = moves.map((m) => `
      <li><button class="move" data-action="toggle" data-id="${m.id}" aria-pressed="${done[m.id] ? 'true' : 'false'}">
        <span class="box">${CHECK}</span>
        <span class="what">
          <span class="name">${esc(m.name)}${m.sides ? '<span class="sides">both sides</span>' : ''}</span>
          ${m.about ? `<span class="about">${esc(m.about)}</span>` : ''}
        </span>
        ${done[m.id] ? `<span class="at">${clock(done[m.id])}</span>` : ''}
      </button></li>`).join('');
    return `
      <section class="group group-${g.key}">
        <div class="group-head">
          <h3>${g.title} <span>${g.sub}</span></h3>
          <div class="group-tools">${tool}</div>
        </div>
        <ul class="moves">${rows}</ul>
      </section>`;
  }).join('');

  const every = GROUPS.every((g) => movesFor(g.key, key).every((m) => done[m.id]));
  const rode = state.rides[key];
  const saddle = rode
    ? `<div class="saddle on">
        ${BIKE}
        <div class="saddle-text">
          <h3>A saddle day</h3>
          <p>The bike ride home, about 45 minutes. That counts. Anything below is a bonus.</p>
        </div>
        <button class="link small" data-action="unride">Not ${isToday ? 'today' : 'this day'} after all</button>
      </div>`
    : `<button class="saddle" data-action="ride">
        ${BIKE}
        <span class="saddle-text">
          <span class="saddle-title">Saddle</span>
          <span class="saddle-sub">Rode the bike home ${isToday ? 'today' : 'this day'}? Tap to make it a saddle day.</span>
        </span>
      </button>`;

  $('#day').innerHTML = `
    <div class="day-head">
      <button class="btn round" data-action="prev-day" aria-label="The day before" ${key <= oldestShown() ? 'disabled' : ''}>‹</button>
      <div class="day-title">
        <h2>${dayName(key)}</h2>
        <p>${longDate(key)}${isToday ? '' : ` · <button class="link" data-action="go-today">Back to today</button>`}</p>
      </div>
      <button class="btn round" data-action="next-day" aria-label="The day after" ${isToday ? 'disabled' : ''}>›</button>
    </div>
    ${every ? `<p class="nudge">Every move${isToday ? ' today' : ''}. Selma tips her shell to you.</p>` : ''}
    ${saddle}
    <div class="groups${rode ? ' bonus' : ''}">${groups}</div>`;
}

// ---- Past days ----

function renderDays() {
  const today = dayKey();
  const rows = [];
  for (let i = 0; i < WEEK; i++) {
    const key = shiftDay(today, -i);
    const done = state.done[key] || {};
    const any = Object.keys(done).length > 0;
    const rode = !!state.rides[key];
    const sets = GROUPS.map((g) => {
      const moves = movesFor(g.key, key);
      if (!moves.length) return '';
      return `<span class="sqs" title="${g.title}">${moves.map((m) => `<i class="sq${done[m.id] ? ' on' : ''}"></i>`).join('')}</span>`;
    }).join('');
    const label = `${dayName(key) === 'Today' ? 'Today, ' : ''}${longDate(key)}: ${GROUPS.map((g) => {
      const moves = movesFor(g.key, key);
      return `${moves.filter((m) => done[m.id]).length} of ${moves.length} ${g.title.toLowerCase()}`;
    }).join(', ')}${rode ? ', and a saddle day' : ''}`;
    rows.push(`
      <li><button class="past" data-action="open-day" data-day="${key}" aria-label="${esc(label)}">
        <span class="pdate">${i === 0 ? 'Today' : i === 1 ? 'Yesterday' : shortDate(key)}</span>
        ${any ? `<span class="sets">${sets}</span>` : ''}
        ${rode ? `<span class="ride-chip">${BIKE}Saddle</span>` : ''}
        ${any || rode ? '' : `<span class="rest">${i === 0 ? 'Nothing yet' : 'A rest day'}</span>`}
      </button></li>`);
  }
  $('#days').innerHTML = `
    <div class="block-head"><h2>The last seven days</h2></div>
    <p class="quiet-line">One little square for each move, a group at a time: ${GROUPS.map((g) => g.title.toLowerCase()).join(', ')}. A bike for a saddle day. Tap a day to see it or change it.</p>
    <ul class="past-list">${rows.join('')}</ul>`;
}

// ---- My moves ----

function renderMoves() {
  const groups = GROUPS.map((g) => {
    const moves = state.moves.filter((m) => m.group === g.key && !m.retired);
    const rows = moves.map((m, i) => `
      <li>
        <button class="mname" data-action="edit-move" data-id="${m.id}">
          <span class="name">${esc(m.name)}${m.sides ? '<span class="sides">both sides</span>' : ''}</span>
          ${m.about ? `<span class="about">${esc(m.about)}</span>` : ''}
        </button>
        <span class="row-tools">
          <button class="btn round small-round" data-action="move-up" data-id="${m.id}" aria-label="Move ${esc(m.name)} up" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn round small-round" data-action="move-down" data-id="${m.id}" aria-label="Move ${esc(m.name)} down" ${i === moves.length - 1 ? 'disabled' : ''}>↓</button>
        </span>
      </li>`).join('');
    return `
      <section class="block">
        <div class="block-head">
          <h2>${g.title} <span class="sub">${g.sub}</span></h2>
          <button class="btn small" data-action="add-move" data-group="${g.key}">Add a move</button>
        </div>
        ${rows ? `<ul class="edit-list">${rows}</ul>` : '<p class="quiet-line">Nothing here yet.</p>'}
      </section>`;
  }).join('');
  $('#moves').innerHTML = `
    <p class="quiet-line">Change these as the routine changes. Tap a move to rename it, move it to another part or take it away. Days you already did it stay as they were.</p>
    ${groups}`;
}

// ---- Views ----

let view = 'day';
function show(name) {
  view = name;
  for (const v of ['day', 'days', 'moves']) $(`#view-${v}`).hidden = v !== name;
  document.querySelectorAll('.tab').forEach((t) => {
    if (t.dataset.view === name) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  });
  render();
}

function render() {
  if (view === 'day') renderDay();
  else if (view === 'days') renderDays();
  else renderMoves();
  renderBackupStatus();
}

// ---- Ticking ----

function setDone(key, ids, on) {
  const day = { ...(state.done[key] || {}) };
  const now = Date.now();
  for (const id of ids) {
    if (on) day[id] = day[id] || now;
    else delete day[id];
  }
  if (Object.keys(day).length) state.done[key] = day;
  else delete state.done[key];
  save();
}

// ---- Toast, with an undo when there's something to undo ----

let toastTimer;
let undoFn = null;
function toast(message, undo) {
  const el = $('#toast');
  undoFn = undo || null;
  el.innerHTML = `${esc(message)}${undo ? ' <button class="link" data-action="undo">Undo</button>' : ''}`;
  el.classList.add('show');
  el.classList.toggle('has-undo', !!undo);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('show'); undoFn = null; }, undo ? 6000 : 3000);
}

// ---- The move dialog ----

const dialog = $('#move-dialog');
const form = $('#move-form');
$('#move-group').insertAdjacentHTML('beforeend', GROUPS.map((g) =>
  `<label><input type="radio" name="group" value="${g.key}"><span>${g.title}</span></label>`).join(''));

function openMove(id, group) {
  const m = state.moves.find((x) => x.id === id);
  form.reset();
  form.id.value = m ? m.id : '';
  form.name.value = m ? m.name : '';
  form.about.value = m ? m.about || '' : '';
  form.sides.checked = m ? !!m.sides : false;
  form.querySelector(`input[name="group"][value="${m ? m.group : group}"]`).checked = true;
  $('#move-heading').textContent = m ? 'Change this move' : 'Add a move';
  $('#remove-move').hidden = !m;
  dialog.showModal();
  if (!m) form.name.focus();
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = form.name.value.trim();
  if (!name) return;
  const data = { name, about: form.about.value.trim(), sides: form.sides.checked, group: form.group.value };
  const m = state.moves.find((x) => x.id === form.id.value);
  if (m) {
    // Moving to another part puts it at the end of that part.
    if (m.group !== data.group) { state.moves = state.moves.filter((x) => x !== m); state.moves.push(m); }
    Object.assign(m, data);
  } else {
    state.moves.push({ id: newId(), ...data });
  }
  save();
  dialog.close();
  render();
  toast(m ? 'Changed.' : `${name} is part of the routine now.`);
});

function nudgeOrder(id, by) {
  const m = state.moves.find((x) => x.id === id);
  const peers = state.moves.filter((x) => x.group === m.group && !x.retired);
  const other = peers[peers.indexOf(m) + by];
  if (!other) return;
  const a = state.moves.indexOf(m);
  const b = state.moves.indexOf(other);
  [state.moves[a], state.moves[b]] = [state.moves[b], state.moves[a]];
  save();
  render();
  // Keep the focus on the same arrow, so a move can be nudged several places in a row.
  const again = document.querySelector(`[data-action="${by < 0 ? 'move-up' : 'move-down'}"][data-id="${id}"]`);
  if (again && !again.disabled) again.focus();
}

// ---- Clicks ----

document.addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) { if (tab.dataset.view === 'day') viewing = null; show(tab.dataset.view); return; }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, id, group } = el.dataset;
  const key = shownDay();

  if (action === 'toggle') {
    const was = !!(state.done[key] || {})[id];
    setDone(key, [id], !was);
    renderDay();
    const again = document.querySelector(`.move[data-id="${id}"]`);
    if (again) again.focus({ preventScroll: true });
  } else if (action === 'tick-all' || action === 'untick-all') {
    const on = action === 'tick-all';
    const before = { ...(state.done[key] || {}) };
    const ids = movesFor(group, key).map((m) => m.id);
    setDone(key, ids, on);
    renderDay();
    const title = GROUPS.find((g) => g.key === group).title.toLowerCase();
    toast(on ? `All the ${title} moves, done.` : `Unticked all the ${title} moves.`, () => {
      if (Object.keys(before).length) state.done[key] = before; else delete state.done[key];
      save();
      render();
    });
  } else if (action === 'ride') {
    state.rides[key] = Date.now();
    save();
    renderDay();
  } else if (action === 'unride') {
    const was = state.rides[key];
    delete state.rides[key];
    save();
    renderDay();
    toast('No longer a saddle day.', () => { state.rides[key] = was; save(); render(); });
  } else if (action === 'undo') {
    if (undoFn) undoFn();
    undoFn = null;
    $('#toast').classList.remove('show');
  } else if (action === 'prev-day') {
    const prev = shiftDay(key, -1);
    if (prev >= oldestShown()) { viewing = prev; renderDay(); }
  } else if (action === 'next-day') {
    const next = shiftDay(key, 1);
    viewing = next >= dayKey() ? null : next; renderDay();
  } else if (action === 'go-today') {
    viewing = null; renderDay();
  } else if (action === 'open-day') {
    viewing = el.dataset.day === dayKey() ? null : el.dataset.day;
    show('day');
    window.scrollTo(0, 0);
  } else if (action === 'add-move') {
    openMove(null, group);
  } else if (action === 'edit-move') {
    openMove(id);
  } else if (action === 'move-up') {
    nudgeOrder(id, -1);
  } else if (action === 'move-down') {
    nudgeOrder(id, 1);
  } else if (action === 'remove-move') {
    const m = state.moves.find((x) => x.id === form.id.value);
    if (!m) return;
    const everDone = Object.values(state.done).some((d) => d[m.id]);
    // A move done before is kept out of sight, so past days still show it; one never done just goes.
    if (everDone) m.retired = true;
    else state.moves = state.moves.filter((x) => x !== m);
    save();
    dialog.close();
    render();
    toast(`${m.name} is no longer part of the routine.`, () => {
      if (everDone) delete m.retired; else state.moves.push(m);
      save();
      render();
    });
  } else if (action === 'close-dialog') {
    el.closest('dialog').close();
  } else if (action === 'export') {
    exportBackup();
  } else if (action === 'import') {
    $('#import-file').click();
  }
});

// ---- Backup ----

function renderBackupStatus() {
  const last = localStorage.getItem(BACKUP_KEY);
  $('#backup-status').textContent = last ? `Last backup saved ${longDate(last)}.` : 'No backup saved yet.';
}

function exportBackup() {
  const data = { app: 'selma-move', version: 1, saved: new Date().toISOString(), ...state };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `selma-move-backup-${dayKey()}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  localStorage.setItem(BACKUP_KEY, dayKey());
  renderBackupStatus();
  toast('Backup saved.');
}

$('#import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let data;
  try { data = JSON.parse(await file.text()); } catch (err) { return toast('That file could not be read.'); }
  if (!data || data.app !== 'selma-move' || !Array.isArray(data.moves)) return toast('That file is not a Selma movement journal backup.');
  const days = Object.keys(data.done || {}).length;
  if (!confirm(`Replace everything on this device with this backup? It holds ${data.moves.filter((m) => !m.retired).length} moves and ${days} days of ticks. What is here now will be gone.`)) return;
  state = upgrade({ version: data.version, moves: data.moves, done: data.done || {}, rides: data.rides || {} });
  save();
  render();
  toast('Restored from the backup.');
});

// ---- Keeping up with the clock ----

// If the page stays open past midnight, "Today" moves on with it.
let lastSeenDay = dayKey();
function checkDay() {
  if (dayKey() !== lastSeenDay) { lastSeenDay = dayKey(); render(); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
setInterval(checkDay, 60 * 1000);

render();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
