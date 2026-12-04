import './style.css';
import { createChristmasTreeScene } from './scene.js';
import { createMusicBox } from './audio.js';
import { createBlessingDeck } from './blessings.js';

const $ = (id) => document.getElementById(id);

const countdownContent = $('countdown-content');
const musicBtn = $('music-btn');
const musicLabel = $('music-label');
const themeDot = $('theme-dot');
const themeName = $('theme-name');
const giftModal = $('gift-modal');
const burstLayer = $('burst-layer');
const giftBoxStage = $('gift-box-stage');
const blessingCard = $('blessing-card');
const toastEl = $('toast');

const musicBox = createMusicBox();
const deck = createBlessingDeck();
let currentCard = null;
let toastTimer = null;
let openTimer = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-shown'), 2200);
}

const treeScene = createChristmasTreeScene($('scene-canvas'), {
  onTapFirework: () => musicBox.playFireworkChime(),
  onTapGift: () => openBlindBox(),
});

setTimeout(() => treeScene.triggerLightWave(), 600);
setTimeout(() => musicBox.prewarm(), 1100);

// Countdown to 2026-12-25 00:00:00
const CHRISTMAS_2026 = new Date(2026, 11, 25, 0, 0, 0).getTime();
const pad2 = (n) => String(n).padStart(2, '0');

function updateCountdown() {
  const diff = CHRISTMAS_2026 - Date.now();
  if (diff <= 0) {
    countdownContent.innerHTML = '<span class="countdown-celebrate">Merry Christmas · 圣诞快乐</span>';
    return;
  }
  const s = (diff / 1000) | 0;
  let el = $('countdown-digits');
  if (!el) {
    countdownContent.innerHTML = '<span class="countdown-label">距 2026 圣诞</span><span class="countdown-digits" id="countdown-digits"></span>';
    el = $('countdown-digits');
  }
  el.textContent = `${(s / 86400) | 0}天 ${pad2(((s % 86400) / 3600) | 0)}:${pad2(((s % 3600) / 60) | 0)}:${pad2(s % 60)}`;
}
updateCountdown();
setInterval(updateCountdown, 1000);

// Music toggle (sync AudioContext.resume + double-click guard)
let musicBusy = false;
musicBtn.addEventListener('click', async () => {
  if (musicBusy) return;
  musicBusy = true;
  try {
    const playing = await musicBox.toggle();
    musicBtn.classList.toggle('is-playing', playing);
    musicBtn.setAttribute('aria-pressed', String(playing));
    musicLabel.textContent = playing ? '播放中' : '音乐';
    showToast(playing ? '🎵 八音盒圣诞旋律已开启' : '🔇 音乐已暂停');
  } finally {
    musicBusy = false;
  }
});

// Theme switch
$('theme-btn').addEventListener('click', () => {
  const t = treeScene.cycleTheme();
  themeDot.style.background = themeDot.style.color = t.dotColor;
  themeName.textContent = t.badge;
  musicBox.playThemeWave();
  showToast(`✨ 已点亮「${t.name}」灯效`);
});

// Firework salvo
$('firework-btn').addEventListener('click', () => treeScene.launchFestiveSalvo());

// Blind box modal
function spawnBurst() {
  burstLayer.innerHTML = '';
  const cols = ['#ffd166', '#ff4d6d', '#72efdd', '#ffe8a3', '#c77dff', '#fff'];
  for (let i = 0; i < 26; i++) {
    const p = document.createElement('span');
    p.className = 'burst-particle';
    const a = (Math.PI * 2 * i) / 26 + (Math.random() - 0.5) * 0.25;
    const d = 75 + Math.random() * 115;
    const sz = 5 + Math.random() * 6;
    const c = cols[i % 6];
    p.style.cssText = `width:${sz}px;height:${sz}px;background:${c};box-shadow:0 0 10px ${c};--tx:${Math.cos(a) * d}px;--ty:${Math.sin(a) * d}px`;
    burstLayer.appendChild(p);
  }
}

function revealCard(ms = 740) {
  clearTimeout(openTimer);
  blessingCard.classList.remove('is-visible');
  giftBoxStage.classList.add('is-active');
  musicBox.playGiftSparkle();

  openTimer = setTimeout(() => {
    spawnBurst();
    const { card, index, total } = deck.draw();
    currentCard = card;
    $('card-no').textContent = `No.${pad2(index)} / ${total}`;
    $('card-emblem').textContent = card.icon;
    $('card-tag').textContent = `✦ ${card.tag} ✦`;
    $('card-title').textContent = card.title;
    $('card-text').textContent = card.text;
    giftBoxStage.classList.remove('is-active');
    void blessingCard.offsetWidth;
    blessingCard.classList.add('is-visible');
  }, ms);
}

function openBlindBox() {
  giftModal.classList.add('is-open');
  giftModal.setAttribute('aria-hidden', 'false');
  revealCard(760);
}

function closeBlindBox() {
  clearTimeout(openTimer);
  giftModal.classList.remove('is-open');
  giftModal.setAttribute('aria-hidden', 'true');
  giftBoxStage.classList.remove('is-active');
  blessingCard.classList.remove('is-visible');
}

$('gift-btn').addEventListener('click', openBlindBox);
$('modal-close').addEventListener('click', closeBlindBox);
giftModal.addEventListener('click', (e) => e.target === giftModal && closeBlindBox());
$('redraw-btn').addEventListener('click', () => revealCard(500));

$('copy-btn').addEventListener('click', async () => {
  if (!currentCard) return;
  const txt = `🎄 圣诞快乐！我拆到一张【${currentCard.tag}】送给你：\n「${currentCard.title}」\n${currentCard.text}\n✨ 2026 Merry Christmas!`;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(txt);
    } else {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast('✅ 祝福已复制，快发给朋友吧！');
  } catch {
    showToast('✨ 长按卡片文字即可复制祝福');
  }
});

window.__christmasApp = {
  getAudioStatus: () => musicBox.getStatus(),
  getSceneStats: () => treeScene.getStats(),
};
