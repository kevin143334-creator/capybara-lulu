const api = window.petAPI;
const DEFAULTS = {
  scale: 1,
  opacity: 1,
  bubbles: true,
  muted: false,
  alwaysOnTop: true,
  clickThrough: false,
  autoLaunch: false,
};

const $ = (id) => document.getElementById(id);
const fields = ['bubbles', 'alwaysOnTop', 'clickThrough', 'autoLaunch'];

function render(s) {
  $('scale').value = Math.round(s.scale * 100);
  $('scale-val').textContent = `${Math.round(s.scale * 100)}%`;
  $('opacity').value = Math.round(s.opacity * 100);
  $('opacity-val').textContent = `${Math.round(s.opacity * 100)}%`;
  $('bubbles').checked = !!s.bubbles;
  $('sound').checked = !s.muted;
  $('alwaysOnTop').checked = !!s.alwaysOnTop;
  $('clickThrough').checked = !!s.clickThrough;
  $('autoLaunch').checked = !!s.autoLaunch;
}

function push(patch) {
  api.invoke('update-settings', patch).then((s) => render(s));
}

api.invoke('get-settings').then(render).catch(() => render(DEFAULTS));
api.on('settings-changed', (s) => render(s));

$('scale').addEventListener('input', (e) => {
  $('scale-val').textContent = `${e.target.value}%`;
  push({ scale: Number(e.target.value) / 100 });
});
$('opacity').addEventListener('input', (e) => {
  $('opacity-val').textContent = `${e.target.value}%`;
  push({ opacity: Number(e.target.value) / 100 });
});

fields.forEach((key) => {
  $(key).addEventListener('change', (e) => push({ [key]: e.target.checked }));
});
$('sound').addEventListener('change', (e) => push({ muted: !e.target.checked }));

document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => api.send('pet-action', btn.dataset.action));
});

$('reset').addEventListener('click', () => push(DEFAULTS));
$('close').addEventListener('click', () => window.close());
