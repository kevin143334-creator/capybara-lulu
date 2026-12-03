const api = window.petAPI;
const stage = document.getElementById('stage');
const bubble = document.getElementById('bubble');
const bubbleText = document.getElementById('bubble-text');

const STATES = ['idle', 'typing', 'petted', 'eating', 'sleeping', 'happy'];

const PHRASES = {
  idle: ['今天也要慢慢来～', '咕噜咕噜…', '阳光刚刚好 ☀️', '摸摸我嘛 (>‿<)', '噜～'],
  typing: ['噼里啪啦，码字中！', '我陪你一起努力', '键盘敲得飞起～', '别熬夜太久哦'],
  petted: ['嘿嘿，好舒服～', '噜噜噜 ♡', '再摸一下下嘛', '满足ing…'],
  eating: ['柚子好甜！', '啊呜啊呜…', '谢谢投喂～', '再来一瓣？'],
  sleeping: ['Zzz… 别吵…', '梦见大澡堂了…', '呼…呼…'],
  happy: ['开心！', '耶～！', '今天超棒！', '嘿嘿嘿 ♡'],
};

let currentState = 'idle';
let stateTimer = null;
let bubbleTimer = null;
let settings = { bubbles: true, muted: false };
let dragging = false;
let dragCandidate = false;
let dragStart = { x: 0, y: 0 };

function startDrag(event) {
  dragCandidate = true;
  dragging = false;
  dragStart = { x: event.screenX, y: event.screenY };
  api.send('drag-start');
}

let audioCtx = null;

// ---------- 音效 ----------
function tone(freq, duration = 0.09, type = 'sine', volume = 0.09, delay = 0) {
  if (settings.muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const start = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch (err) {
    // 音频不可用时静默降级
  }
}

function playSound(action) {
  switch (action) {
    case 'petted': tone(620, 0.1, 'sine', 0.08); tone(820, 0.1, 'sine', 0.06, 0.09); break;
    case 'eat': tone(300, 0.07, 'triangle', 0.07); tone(260, 0.07, 'triangle', 0.07, 0.13); break;
    case 'happy': [0, 0.09, 0.18, 0.27].forEach((d, i) => tone([523, 659, 784, 1047][i], 0.12, 'sine', 0.07, d)); break;
    case 'sleep': tone(420, 0.22, 'sine', 0.05); tone(320, 0.26, 'sine', 0.045, 0.18); break;
    default: break;
  }
}

// ---------- 气泡 ----------
function showBubble(text) {
  if (!settings.bubbles || !text) return;
  clearTimeout(bubbleTimer);
  bubbleText.textContent = text;
  bubble.classList.remove('hidden');
  requestAnimationFrame(() => bubble.classList.add('show'));
  bubbleTimer = setTimeout(() => {
    bubble.classList.remove('show');
    setTimeout(() => bubble.classList.add('hidden'), 240);
  }, 2600);
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// ---------- 状态 ----------
function setState(next, duration = null) {
  if (!STATES.includes(next)) return;
  clearTimeout(stateTimer);
  currentState = next;
  STATES.forEach((s) => document.body.classList.remove(`state-${s}`));
  document.body.classList.add(`state-${next}`);

  if (duration && duration > 0) {
    stateTimer = setTimeout(() => setState('idle'), duration);
  }
}

function triggerAction(action) {
  switch (action) {
    case 'petted':
      setState('petted', 2600);
      showBubble(pick(PHRASES.petted));
      playSound('petted');
      break;
    case 'eat':
      setState('eating', 3400);
      showBubble(pick(PHRASES.eating));
      playSound('eat');
      break;
    case 'sleep':
      setState('sleeping', 12000);
      showBubble(pick(PHRASES.sleeping));
      playSound('sleep');
      break;
    case 'happy':
      setState('happy', 2200);
      showBubble(pick(PHRASES.happy));
      playSound('happy');
      break;
    case 'typing':
      setState('typing', 3000);
      showBubble(pick(PHRASES.typing));
      break;
    default:
      setState('idle');
  }
}

// ---------- 眨眼 ----------
function scheduleBlink() {
  const delay = 2200 + Math.random() * 3800;
  setTimeout(() => {
    if (currentState === 'idle' || currentState === 'typing') {
      document.body.classList.add('blink');
      setTimeout(() => document.body.classList.remove('blink'), 130);
    }
    scheduleBlink();
  }, delay);
}
scheduleBlink();

// ---------- 拖拽与点击 ----------
stage.addEventListener('mousedown', (event) => {
  if (event.button === 0) startDrag(event);
});

window.addEventListener('mousemove', (event) => {
  if (!dragCandidate) return;
  if (Math.hypot(event.screenX - dragStart.x, event.screenY - dragStart.y) >= 5) dragging = true;
  api.send('drag-move');
});

window.addEventListener('mouseup', () => {
  if (!dragCandidate) return;
  dragCandidate = false;
  api.send('drag-end');
  if (!dragging) triggerAction('petted');
  dragging = false;
});

stage.addEventListener('dblclick', () => triggerAction('happy'));

stage.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  api.send('show-context-menu');
});

// 全局钩子不可用时的兜底：窗口内按键也能触发打字动画
let localTypingTimer = null;
window.addEventListener('keydown', () => {
  if (currentState !== 'typing') setState('typing');
  clearTimeout(localTypingTimer);
  localTypingTimer = setTimeout(() => {
    if (currentState === 'typing') setState('idle');
  }, 1400);
});

// ---------- IPC ----------
api.on('pet-action', (action) => triggerAction(action));

api.on('input-activity', (phase) => {
  if (phase === 'start') {
    if (currentState !== 'typing') {
      setState('typing');
      if (Math.random() < 0.25) showBubble(pick(PHRASES.typing));
    }
  } else if (currentState === 'typing') {
    setState('idle');
  }
});

api.on('settings-changed', (next) => {
  settings = { ...settings, ...next };
  if (!settings.bubbles) {
    bubble.classList.remove('show');
    bubble.classList.add('hidden');
  }
});

api.invoke('get-settings').then((saved) => {
  settings = { ...settings, ...saved };
}).catch(() => {});

// 初次见面打招呼
setTimeout(() => showBubble('嗨，我是水豚噜噜 🐹'), 900);
