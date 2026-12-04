import './style.css';
import { ChristmasTreeScene } from './scene.js';
import { ChristmasMusicBox } from './audio.js';
import { BlessingDeck } from './blessings.js';

// ========== Elements ==========
const canvas = document.getElementById('scene-canvas');
const countdownContent = document.getElementById('countdown-content');
const musicBtn = document.getElementById('music-btn');
const musicLabel = document.getElementById('music-label');
const themeBtn = document.getElementById('theme-btn');
const themeDot = document.getElementById('theme-dot');
const themeName = document.getElementById('theme-name');
const giftBtn = document.getElementById('gift-btn');
const fireworkBtn = document.getElementById('firework-btn');

const giftModal = document.getElementById('gift-modal');
const modalClose = document.getElementById('modal-close');
const burstLayer = document.getElementById('burst-layer');
const giftBoxStage = document.getElementById('gift-box-stage');
const blessingCardEl = document.getElementById('blessing-card');
const cardNo = document.getElementById('card-no');
const cardEmblem = document.getElementById('card-emblem');
const cardTag = document.getElementById('card-tag');
const cardTitle = document.getElementById('card-title');
const cardText = document.getElementById('card-text');
const copyBtn = document.getElementById('copy-btn');
const redrawBtn = document.getElementById('redraw-btn');
const toastEl = document.getElementById('toast');

// ========== Core Instances ==========
const musicBox = new ChristmasMusicBox();
const deck = new BlessingDeck();
let currentCard = null;
let toastTimer = null;
let openAnimTimer = null;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('is-shown');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove('is-shown');
  }, 2200);
}

// ========== 3D Scene ==========
const treeScene = new ChristmasTreeScene(canvas, {
  onTapFirework: () => {
    musicBox.playFireworkChime();
  },
  onTapGift: () => {
    openBlindBox();
  },
});

// Gentle welcome luminous wave + firework shortly after entering
window.setTimeout(() => {
  treeScene.triggerLightWave();
}, 650);

// ========== Countdown to 2026-12-25 00:00:00 (Local Time) ==========
const CHRISTMAS_2026 = new Date(2026, 11, 25, 0, 0, 0).getTime();

function pad2(n) {
  return String(n).padStart(2, '0');
}

function updateCountdown() {
  const now = Date.now();
  const diff = CHRISTMAS_2026 - now;

  if (diff <= 0) {
    countdownContent.innerHTML =
      '<span class="countdown-celebrate">Merry Christmas · 圣诞快乐</span>';
    return;
  }

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  let digitsEl = document.getElementById('countdown-digits');
  if (!digitsEl) {
    countdownContent.innerHTML =
      '<span class="countdown-label">距 2026 圣诞</span><span class="countdown-digits" id="countdown-digits"></span>';
    digitsEl = document.getElementById('countdown-digits');
  }
  digitsEl.textContent = `${days}天 ${pad2(hours)}:${pad2(mins)}:${pad2(secs)}`;
}

updateCountdown();
window.setInterval(updateCountdown, 1000);

// ========== Music Toggle ==========
musicBtn.addEventListener('click', () => {
  const playing = musicBox.toggle();
  musicBtn.classList.toggle('is-playing', playing);
  musicBtn.setAttribute('aria-pressed', String(playing));
  musicLabel.textContent = playing ? '播放中' : '音乐';
  showToast(playing ? '🎵 八音盒圣诞旋律已开启' : '🔇 音乐已暂停');
});

// ========== Lighting Theme Switch ==========
themeBtn.addEventListener('click', () => {
  const theme = treeScene.cycleTheme();
  themeDot.style.background = theme.dotColor;
  themeDot.style.color = theme.dotColor;
  themeName.textContent = theme.badge;
  musicBox.playThemeWave();
  showToast(`✨ 已点亮「${theme.name}」灯效`);
});

// ========== Firework Salvo Button ==========
fireworkBtn.addEventListener('click', () => {
  treeScene.launchFestiveSalvo();
});

// ========== Blind Box / Blessing Card ==========
function spawnCardBurstParticles() {
  burstLayer.innerHTML = '';
  const colors = ['#ffd166', '#ff4d6d', '#72efdd', '#ffe8a3', '#c77dff', '#ffffff'];
  const count = 28;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'burst-particle';
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
    const dist = 75 + Math.random() * 115;
    const size = 5 + Math.random() * 6;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    p.style.background = colors[i % colors.length];
    p.style.boxShadow = `0 0 10px ${colors[i % colors.length]}`;
    p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
    burstLayer.appendChild(p);
  }
}

function renderCard({ card, index, total }) {
  currentCard = card;
  cardNo.textContent = `No.${String(index).padStart(2, '0')} / ${total}`;
  cardEmblem.textContent = card.icon;
  cardTag.textContent = `✦ ${card.tag} ✦`;
  cardTitle.textContent = card.title;
  cardText.textContent = card.text;
}

function playBlindBoxReveal(durationMs = 760) {
  if (openAnimTimer) clearTimeout(openAnimTimer);

  blessingCardEl.classList.remove('is-visible');
  giftBoxStage.classList.add('is-active');
  musicBox.playGiftSparkle();

  openAnimTimer = window.setTimeout(() => {
    spawnCardBurstParticles();
    const drawn = deck.draw();
    renderCard(drawn);
    giftBoxStage.classList.remove('is-active');
    // Force reflow so card flip animation replays cleanly
    void blessingCardEl.offsetWidth;
    blessingCardEl.classList.add('is-visible');
  }, durationMs);
}

function openBlindBox() {
  giftModal.classList.add('is-open');
  giftModal.setAttribute('aria-hidden', 'false');
  playBlindBoxReveal(780);
}

function closeBlindBox() {
  if (openAnimTimer) clearTimeout(openAnimTimer);
  giftModal.classList.remove('is-open');
  giftModal.setAttribute('aria-hidden', 'true');
  giftBoxStage.classList.remove('is-active');
  blessingCardEl.classList.remove('is-visible');
}

giftBtn.addEventListener('click', openBlindBox);
modalClose.addEventListener('click', closeBlindBox);

giftModal.addEventListener('click', (e) => {
  if (e.target === giftModal) {
    closeBlindBox();
  }
});

redrawBtn.addEventListener('click', () => {
  playBlindBoxReveal(520);
});

copyBtn.addEventListener('click', async () => {
  if (!currentCard) return;
  const shareText = `🎄 圣诞快乐！我拆到一张【${currentCard.tag}】送给你：\n「${currentCard.title}」\n${currentCard.text}\n✨ 2026 Merry Christmas!`;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(shareText);
    } else {
      const ta = document.createElement('textarea');
      ta.value = shareText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showToast('✅ 祝福已复制，快发给朋友吧！');
  } catch {
    showToast('✨ 长按卡片文字即可复制祝福');
  }
});
