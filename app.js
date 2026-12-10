import { BONUS_URL, WHEEL_SECTORS, STAGES } from './data.js';
import { createAudioHaptics } from './audio-haptics.js?v=4';
import { createWheelSeal } from './wheel-seal.js?v=2';

const audioHaptics = createAudioHaptics();

const screens = {
  start: document.getElementById('screen-start'),
  wheel: document.getElementById('screen-wheel'),
  finale: document.getElementById('screen-finale'),
};

const hudLuckValue = document.getElementById('hud-luck-value');
const btnSound = document.getElementById('btn-sound');
const btnStart = document.getElementById('btn-start');

const stageStepLabel = document.getElementById('stage-step-label');
const stageLuckBadge = document.getElementById('stage-luck-badge');
const stageInstruction = document.getElementById('stage-instruction');
const stageSegments = Array.from(document.querySelectorAll('.stage-seg'));

const wheelSvg = document.getElementById('mech-wheel');
const needleEl = document.getElementById('wheel-needle');
const sealPadEl = document.getElementById('seal-pad');

const questionModal = document.getElementById('question-modal');
const qStamp = document.getElementById('q-stamp');
const qLuckGain = document.getElementById('q-luck-gain');
const qTopic = document.getElementById('q-topic');
const qText = document.getElementById('q-text');
const btnNextStage = document.getElementById('btn-next-stage');

const finaleLuck = document.getElementById('finale-luck');
const finaleList = document.getElementById('finale-list');
const btnBonus = document.getElementById('btn-bonus');

let currentStageIndex = 0;
let currentLuck = 100;
let luckRafId = null;

function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => {
    if (!el) return;
    el.classList.toggle('is-active', key === name);
  });
}

function animateLuck(targetLuck) {
  if (luckRafId) cancelAnimationFrame(luckRafId);
  const startLuck = currentLuck;
  currentLuck = targetLuck;

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced || startLuck === targetLuck) {
    hudLuckValue.textContent = `${targetLuck}%`;
    return;
  }

  const duration = 680;
  const startTime = performance.now();

  const tick = (now) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = Math.round(startLuck + (targetLuck - startLuck) * eased);
    hudLuckValue.textContent = `${val}%`;
    if (t < 1) {
      luckRafId = requestAnimationFrame(tick);
    } else {
      luckRafId = null;
      hudLuckValue.textContent = `${targetLuck}%`;
    }
  };

  luckRafId = requestAnimationFrame(tick);
}

function updateStageSegments(activeIdx, markCurrentDone = false) {
  stageSegments.forEach((seg, idx) => {
    const isDone = idx < activeIdx || (markCurrentDone && idx === activeIdx);
    const isCurrent = !markCurrentDone && idx === activeIdx;
    seg.classList.toggle('is-done', isDone);
    seg.classList.toggle('is-current', isCurrent);
  });
}

function populateFinale() {
  finaleLuck.textContent = `${currentLuck}%`;
  btnBonus.href = BONUS_URL;
  finaleList.replaceChildren();

  STAGES.forEach((stage) => {
    const li = document.createElement('li');
    li.className = 'finale-item';

    const head = document.createElement('div');
    head.className = 'finale-item-head';

    const topic = document.createElement('span');
    topic.className = 'finale-item-topic';
    topic.textContent = stage.topic;

    const stamp = document.createElement('span');
    stamp.className = 'finale-item-stamp';
    stamp.textContent = stage.stamp;

    head.append(topic, stamp);

    const question = document.createElement('p');
    question.className = 'finale-item-question';
    question.textContent = stage.question;

    li.append(head, question);
    finaleList.appendChild(li);
  });
}

function triggerImpact(el) {
  if (!el) return;
  el.classList.remove('is-impact');
  void el.offsetWidth;
  el.classList.add('is-impact');
  const cleanup = () => el.classList.remove('is-impact');
  el.addEventListener('animationend', cleanup, { once: true });
  window.setTimeout(cleanup, 350);
}

const wheelSeal = createWheelSeal({
  wheelSvg,
  rotorGroupId: 'wheel-rotor',
  needleEl,
  sealPadEl,
  sectors: WHEEL_SECTORS,
  audioHaptics,
  onSealComplete(stage) {
    audioHaptics.playQuestionLand();
    triggerImpact(screens.wheel);
    updateStageSegments(currentStageIndex, true);
    animateLuck(currentLuck + stage.luckGain);

    qStamp.textContent = stage.stamp;
    qLuckGain.textContent = `+${stage.luckGain}% УДАЧІ`;
    qTopic.textContent = stage.topic;
    qText.textContent = stage.question;

    const isLast = currentStageIndex >= STAGES.length - 1;
    btnNextStage.textContent = isLast ? 'ЗАВЕРШИТИ КОДУВАННЯ →' : 'НАСТУПНА ПЕЧАТКА →';

    questionModal.hidden = false;
  },
});

function loadStage(index) {
  currentStageIndex = index;
  const stage = STAGES[index];

  stageStepLabel.textContent = stage.stepLabel;
  stageLuckBadge.textContent = `+${stage.luckGain}%`;
  stageInstruction.textContent = stage.instruction;
  updateStageSegments(index, false);

  questionModal.hidden = true;
  wheelSeal.loadStage(stage);
}

btnSound.addEventListener('click', () => {
  const muted = audioHaptics.toggleMute();
  btnSound.setAttribute('aria-pressed', String(muted));
  btnSound.textContent = muted ? '🔇' : '🔊';
});

btnStart.addEventListener('click', () => {
  audioHaptics.unlock();
  audioHaptics.playTap();
  showScreen('wheel');
  loadStage(0);
});

btnNextStage.addEventListener('click', () => {
  audioHaptics.playTap();
  questionModal.hidden = true;
  if (currentStageIndex + 1 < STAGES.length) {
    loadStage(currentStageIndex + 1);
  } else {
    populateFinale();
    showScreen('finale');
    triggerImpact(screens.finale);
    audioHaptics.playFinale();
  }
});
