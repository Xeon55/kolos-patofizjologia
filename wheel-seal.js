const SVG_NS = 'http://www.w3.org/2000/svg';
const WHEEL_CX = 210;
const WHEEL_CY = 210;
const SEAL_CX = 100;
const SEAL_CY = 100;
const SEAL_RADIUS = 70;
const HIT_RADIUS = 28;
const SPIN_DURATION_MS = 3400;
const EXTRA_SPINS = 5;

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

function polarToCartesian(cx, cy, radius, angleDegFromTop) {
  const rad = ((angleDegFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function buildRingSectorPath(cx, cy, innerR, outerR, startDeg, endDeg) {
  const p1 = polarToCartesian(cx, cy, outerR, startDeg);
  const p2 = polarToCartesian(cx, cy, outerR, endDeg);
  const p3 = polarToCartesian(cx, cy, innerR, endDeg);
  const p4 = polarToCartesian(cx, cy, innerR, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function createWheelSeal({
  wheelSvg,
  rotorGroupId,
  needleEl,
  sealPadEl,
  sectors,
  audioHaptics,
  onNodeConnect,
  onSealComplete,
}) {
  let rotorGroup = null;
  let currentAngle = 0;
  let spinRafId = null;
  let needleTickTimer = null;

  let currentStage = null;
  let nodeCoords = [];
  let progressIndex = 0;
  let isLocked = false;
  let isDragging = false;
  let activePointerId = null;
  let handledByPointerDown = false;

  let padSvg = null;
  let activePolyline = null;
  let rubberLine = null;
  let nodeGroups = [];
  let hitButtons = [];
  let sectorLabels = [];

  function renderWheel() {
    wheelSvg.replaceChildren();
    sectorLabels = [];

    // Outer brass bezel ring
    const bezelGroup = createSvgEl('g', { class: 'wheel-bezel' });
    bezelGroup.appendChild(
      createSvgEl('circle', {
        cx: WHEEL_CX,
        cy: WHEEL_CY,
        r: 200,
        fill: '#EFE8DA',
        stroke: '#B08938',
        'stroke-width': 3,
      }),
    );
    bezelGroup.appendChild(
      createSvgEl('circle', {
        cx: WHEEL_CX,
        cy: WHEEL_CY,
        r: 192,
        fill: 'none',
        stroke: 'rgba(29, 27, 24, 0.25)',
        'stroke-width': 1,
      }),
    );

    // 60 engraved tick marks around bezel (every 6 deg)
    for (let i = 0; i < 60; i += 1) {
      const deg = i * 6;
      const isMajor = i % 5 === 0;
      const pOuter = polarToCartesian(WHEEL_CX, WHEEL_CY, 199, deg);
      const pInner = polarToCartesian(WHEEL_CX, WHEEL_CY, isMajor ? 192.5 : 195, deg);
      bezelGroup.appendChild(
        createSvgEl('line', {
          x1: pInner.x.toFixed(2),
          y1: pInner.y.toFixed(2),
          x2: pOuter.x.toFixed(2),
          y2: pOuter.y.toFixed(2),
          stroke: isMajor ? '#1D1B18' : 'rgba(29, 27, 24, 0.45)',
          'stroke-width': isMajor ? 1.5 : 0.9,
          'stroke-linecap': 'round',
        }),
      );
    }
    wheelSvg.appendChild(bezelGroup);

    // Rotating rotor group
    rotorGroup = createSvgEl('g', { id: rotorGroupId });

    const count = sectors.length;
    const stepDeg = 360 / count;

    sectors.forEach((sector, idx) => {
      const centerDeg = idx * stepDeg;
      const startDeg = centerDeg - stepDeg / 2;
      const endDeg = centerDeg + stepDeg / 2;

      const sectorGroup = createSvgEl('g', { 'data-sector-id': sector.id });

      const fill = idx % 2 === 0 ? '#FBF8F1' : '#EFE8DA';
      sectorGroup.appendChild(
        createSvgEl('path', {
          d: buildRingSectorPath(WHEEL_CX, WHEEL_CY, 108, 192, startDeg, endDeg),
          fill,
          stroke: 'rgba(29, 27, 24, 0.25)',
          'stroke-width': 1,
        }),
      );

      if (sector.isTarget) {
        // Subtle emerald/brass accent arc & jewel dot on target sectors
        const accentOuter = polarToCartesian(WHEEL_CX, WHEEL_CY, 189, startDeg + 3);
        const accentOuterEnd = polarToCartesian(WHEEL_CX, WHEEL_CY, 189, endDeg - 3);
        sectorGroup.appendChild(
          createSvgEl('path', {
            d: `M ${accentOuter.x.toFixed(2)} ${accentOuter.y.toFixed(2)} A 189 189 0 0 1 ${accentOuterEnd.x.toFixed(2)} ${accentOuterEnd.y.toFixed(2)}`,
            fill: 'none',
            stroke: 'rgba(31, 111, 84, 0.55)',
            'stroke-width': 2.2,
            'stroke-linecap': 'round',
          }),
        );

        const dotPos = polarToCartesian(WHEEL_CX, WHEEL_CY, 178, centerDeg);
        sectorGroup.appendChild(
          createSvgEl('circle', {
            cx: dotPos.x.toFixed(2),
            cy: dotPos.y.toFixed(2),
            r: 3.4,
            fill: '#1F6F54',
            stroke: '#B08938',
            'stroke-width': 1.2,
          }),
        );
      }

      // Tangential label placed cleanly inside sector; orientation stays upright dynamically
      const labelPos = polarToCartesian(WHEEL_CX, WHEEL_CY, 148, centerDeg);
      const xStr = labelPos.x.toFixed(2);
      const yStr = labelPos.y.toFixed(2);

      const labelEl = createSvgEl('text', {
        x: xStr,
        y: yStr,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        fill: sector.isTarget ? '#1F6F54' : '#1D1B18',
        'font-family': "Georgia, 'Times New Roman', serif",
        'font-size': sector.shortLabel.length > 10 ? 11 : 12.5,
        'font-weight': sector.isTarget ? 700 : 600,
      });
      labelEl.textContent = sector.shortLabel;
      sectorGroup.appendChild(labelEl);
      sectorLabels.push({ el: labelEl, centerDeg, x: xStr, y: yStr, flipped: null });

      rotorGroup.appendChild(sectorGroup);
    });

    // Inner brass gear ring (r=108 to r=98)
    rotorGroup.appendChild(
      createSvgEl('circle', {
        cx: WHEEL_CX,
        cy: WHEEL_CY,
        r: 108,
        fill: 'none',
        stroke: '#B08938',
        'stroke-width': 2,
      }),
    );
    rotorGroup.appendChild(
      createSvgEl('circle', {
        cx: WHEEL_CX,
        cy: WHEEL_CY,
        r: 103,
        fill: 'none',
        stroke: '#EFE8DA',
        'stroke-width': 8,
      }),
    );
    rotorGroup.appendChild(
      createSvgEl('circle', {
        cx: WHEEL_CX,
        cy: WHEEL_CY,
        r: 98,
        fill: '#FBF8F1',
        stroke: 'rgba(29, 27, 24, 0.3)',
        'stroke-width': 1.2,
      }),
    );

    // Gear teeth notches around r=98..108
    const teethCount = 32;
    for (let i = 0; i < teethCount; i += 1) {
      const deg = (i * 360) / teethCount;
      const p1 = polarToCartesian(WHEEL_CX, WHEEL_CY, 99, deg);
      const p2 = polarToCartesian(WHEEL_CX, WHEEL_CY, 107, deg);
      rotorGroup.appendChild(
        createSvgEl('line', {
          x1: p1.x.toFixed(2),
          y1: p1.y.toFixed(2),
          x2: p2.x.toFixed(2),
          y2: p2.y.toFixed(2),
          stroke: '#B08938',
          'stroke-width': 2.2,
          'stroke-linecap': 'butt',
        }),
      );
    }

    wheelSvg.appendChild(rotorGroup);
    applyRotorTransform(currentAngle, false);
  }

  function updateLabelOrientations(angleDeg) {
    for (const item of sectorLabels) {
      const screenDeg = (((item.centerDeg + angleDeg) % 360) + 360) % 360;
      const shouldFlip = screenDeg > 90 && screenDeg < 270;
      if (item.flipped !== shouldFlip) {
        item.flipped = shouldFlip;
        const rot = shouldFlip ? item.centerDeg + 180 : item.centerDeg;
        item.el.setAttribute('transform', `rotate(${rot} ${item.x} ${item.y})`);
      }
    }
  }

  function applyRotorTransform(angleDeg, useWindTransition) {
    if (!rotorGroup) return;
    rotorGroup.style.transition = useWindTransition
      ? 'transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1)'
      : 'none';
    rotorGroup.style.transform = `rotate(${angleDeg}deg)`;
    updateLabelOrientations(angleDeg);
  }

  function triggerNeedleTick() {
    if (!needleEl) return;
    needleEl.classList.remove('is-ticking');
    // Force reflow so rapid consecutive ticks retrigger cleanly
    void needleEl.offsetWidth;
    needleEl.classList.add('is-ticking');
    if (needleTickTimer) clearTimeout(needleTickTimer);
    needleTickTimer = setTimeout(() => {
      needleEl.classList.remove('is-ticking');
    }, 55);
  }

  function toSvgCoords(clientX, clientY) {
    const rect = padSvg.getBoundingClientRect();
    const scaleX = 200 / (rect.width || 1);
    const scaleY = 200 / (rect.height || 1);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  function updateNodeVisuals() {
    const expectedNext =
      progressIndex < currentStage.expectedSequence.length
        ? currentStage.expectedSequence[progressIndex]
        : -1;

    const visitedSet = new Set(currentStage.expectedSequence.slice(0, progressIndex));
    const lastVisited =
      progressIndex > 0 ? currentStage.expectedSequence[progressIndex - 1] : -1;

    nodeGroups.forEach((group, idx) => {
      group.classList.toggle('is-visited', visitedSet.has(idx) && idx !== lastVisited);
      group.classList.toggle('is-active', idx === lastVisited);
      group.classList.toggle('is-next', !isLocked && idx === expectedNext);
    });
  }

  function updateActivePolyline() {
    const points = currentStage.expectedSequence
      .slice(0, progressIndex)
      .map((nodeIdx) => {
        const pt = nodeCoords[nodeIdx];
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');
    activePolyline.setAttribute('points', points);
  }

  function showRubberBand(toX, toY) {
    if (!isDragging || progressIndex === 0 || isLocked) {
      rubberLine.setAttribute('visibility', 'hidden');
      return;
    }
    const lastIdx = currentStage.expectedSequence[progressIndex - 1];
    const fromPt = nodeCoords[lastIdx];
    rubberLine.setAttribute('x1', fromPt.x.toFixed(1));
    rubberLine.setAttribute('y1', fromPt.y.toFixed(1));
    rubberLine.setAttribute('x2', toX.toFixed(1));
    rubberLine.setAttribute('y2', toY.toFixed(1));
    rubberLine.setAttribute('visibility', 'visible');
  }

  function hideRubberBand() {
    rubberLine?.setAttribute('visibility', 'hidden');
  }

  function flashNodeError(nodeIdx) {
    const group = nodeGroups[nodeIdx];
    if (!group) return;
    group.classList.add('is-error');
    setTimeout(() => {
      group.classList.remove('is-error');
    }, 280);
  }

  function advanceStep(nodeIdx) {
    if (isLocked || !currentStage) return false;
    const expectedIdx = currentStage.expectedSequence[progressIndex];
    if (nodeIdx !== expectedIdx) return false;

    progressIndex += 1;
    updateActivePolyline();
    updateNodeVisuals();

    // Wind wheel backward by -10 deg per step
    currentAngle -= 10;
    applyRotorTransform(currentAngle, true);
    audioHaptics?.playRatchetTick?.(progressIndex - 1);
    onNodeConnect?.(progressIndex, currentStage.expectedSequence.length);

    if (progressIndex >= currentStage.expectedSequence.length) {
      completeSeal();
    }
    return true;
  }

  function completeSeal() {
    isLocked = true;
    isDragging = false;
    activePointerId = null;
    hideRubberBand();
    updateNodeVisuals();
    hitButtons.forEach((btn) => {
      btn.disabled = true;
    });

    audioHaptics?.playSealComplete?.();

    const targetIndex = sectors.findIndex((s) => s.id === currentStage.targetSectorId);
    const safeTargetIndex = targetIndex >= 0 ? targetIndex : 0;

    // Sector i is centered at i * 45deg clockwise from 12 o'clock.
    // Rotating rotor by theta puts sector i at (i * 45 + theta) mod 360.
    // We want i * 45 + theta === 0 (mod 360).
    const stepDeg = 360 / sectors.length;
    const desiredMod = (360 - ((safeTargetIndex * stepDeg) % 360)) % 360;
    const currentMod = ((currentAngle % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;

    const startAngle = currentAngle;
    const targetAngle = startAngle + EXTRA_SPINS * 360 + deltaMod;

    if (prefersReducedMotion()) {
      currentAngle = targetAngle;
      applyRotorTransform(currentAngle, false);
      onSealComplete?.(currentStage);
      return;
    }

    const startTime = performance.now();
    let lastSectorBucket = Math.floor((startAngle + stepDeg / 2) / stepDeg);

    if (spinRafId) cancelAnimationFrame(spinRafId);

    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / SPIN_DURATION_MS);
      const eased = 1 - Math.pow(1 - t, 4);
      currentAngle = startAngle + (targetAngle - startAngle) * eased;
      applyRotorTransform(currentAngle, false);

      const bucket = Math.floor((currentAngle + stepDeg / 2) / stepDeg);
      if (bucket !== lastSectorBucket) {
        lastSectorBucket = bucket;
        triggerNeedleTick();
        audioHaptics?.playSectorClick?.();
      }

      if (t < 1) {
        spinRafId = requestAnimationFrame(step);
      } else {
        spinRafId = null;
        currentAngle = targetAngle;
        applyRotorTransform(currentAngle, false);
        onSealComplete?.(currentStage);
      }
    };

    spinRafId = requestAnimationFrame(step);
  }

  function handlePointerDown(e) {
    if (isLocked || !currentStage) return;
    const { x, y } = toSvgCoords(e.clientX, e.clientY);
    const expectedIdx = currentStage.expectedSequence[progressIndex];
    const targetPt = nodeCoords[expectedIdx];
    const dist = Math.hypot(x - targetPt.x, y - targetPt.y);

    if (dist <= HIT_RADIUS) {
      e.preventDefault();
      isDragging = true;
      activePointerId = e.pointerId;
      handledByPointerDown = true;
      try {
        sealPadEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      advanceStep(expectedIdx);
      if (!isLocked) {
        showRubberBand(x, y);
      }
    }
  }

  function handlePointerMove(e) {
    if (!isDragging || isLocked || e.pointerId !== activePointerId) return;
    const { x, y } = toSvgCoords(e.clientX, e.clientY);
    showRubberBand(x, y);

    const expectedIdx = currentStage.expectedSequence[progressIndex];
    const targetPt = nodeCoords[expectedIdx];
    const dist = Math.hypot(x - targetPt.x, y - targetPt.y);

    if (dist <= HIT_RADIUS) {
      advanceStep(expectedIdx);
      if (!isLocked) {
        showRubberBand(x, y);
      }
    }
  }

  function handlePointerUpOrCancel(e) {
    if (e.pointerId !== activePointerId) return;
    isDragging = false;
    activePointerId = null;
    hideRubberBand();
    try {
      if (sealPadEl.hasPointerCapture(e.pointerId)) {
        sealPadEl.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  }

  function renderSealPad(stage) {
    sealPadEl.replaceChildren();
    nodeGroups = [];
    hitButtons = [];

    nodeCoords = stage.nodes.map((node) => {
      const rad = (node.angle * Math.PI) / 180;
      return {
        ...node,
        x: SEAL_CX + SEAL_RADIUS * Math.cos(rad),
        y: SEAL_CY + SEAL_RADIUS * Math.sin(rad),
      };
    });

    padSvg = createSvgEl('svg', {
      viewBox: '0 0 200 200',
      'aria-hidden': 'true',
    });

    // Faint engraved guide polygon/star outline
    const guidePoints = stage.expectedSequence
      .map((idx) => `${nodeCoords[idx].x.toFixed(1)},${nodeCoords[idx].y.toFixed(1)}`)
      .join(' ');
    padSvg.appendChild(
      createSvgEl('polyline', {
        points: guidePoints,
        fill: 'none',
        stroke: 'rgba(29, 27, 24, 0.22)',
        'stroke-width': 1.4,
        'stroke-dasharray': '4 4',
        'stroke-linejoin': 'round',
      }),
    );

    // Active ink-and-brass polyline
    activePolyline = createSvgEl('polyline', {
      points: '',
      fill: 'none',
      stroke: '#B08938',
      'stroke-width': 3.5,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    padSvg.appendChild(activePolyline);

    // Live rubber-band line while dragging
    rubberLine = createSvgEl('line', {
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 0,
      stroke: '#1F6F54',
      'stroke-width': 2.4,
      'stroke-dasharray': '4 3',
      'stroke-linecap': 'round',
      visibility: 'hidden',
    });
    padSvg.appendChild(rubberLine);

    // Numbered vertex circles
    nodeCoords.forEach((node) => {
      const g = createSvgEl('g', {
        class: 'seal-node',
        'data-node-index': node.index,
      });

      g.appendChild(
        createSvgEl('circle', {
          class: 'seal-node-circle',
          cx: node.x.toFixed(1),
          cy: node.y.toFixed(1),
          r: 16,
        }),
      );

      const text = createSvgEl('text', {
        class: 'seal-node-label',
        x: node.x.toFixed(1),
        y: node.y.toFixed(1),
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      });
      text.textContent = node.label;
      g.appendChild(text);

      padSvg.appendChild(g);
      nodeGroups.push(g);
    });

    sealPadEl.appendChild(padSvg);

    // Accessible hit buttons for sequential tap/click/Enter
    nodeCoords.forEach((node) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seal-node-hit';
      btn.dataset.nodeIndex = String(node.index);
      btn.setAttribute('aria-label', `Вузол ${node.label}`);
      btn.style.left = `${(node.x / 200) * 100}%`;
      btn.style.top = `${(node.y / 200) * 100}%`;

      btn.addEventListener('click', () => {
        if (handledByPointerDown) {
          handledByPointerDown = false;
          return;
        }
        if (isLocked) return;
        const ok = advanceStep(node.index);
        if (!ok) {
          flashNodeError(node.index);
        }
      });

      sealPadEl.appendChild(btn);
      hitButtons.push(btn);
    });
  }

  sealPadEl.addEventListener('pointerdown', handlePointerDown);
  sealPadEl.addEventListener('pointermove', handlePointerMove);
  sealPadEl.addEventListener('pointerup', handlePointerUpOrCancel);
  sealPadEl.addEventListener('pointercancel', handlePointerUpOrCancel);

  renderWheel();

  return {
    loadStage(stage) {
      if (spinRafId) {
        cancelAnimationFrame(spinRafId);
        spinRafId = null;
      }
      currentStage = stage;
      progressIndex = 0;
      isLocked = false;
      isDragging = false;
      activePointerId = null;
      handledByPointerDown = false;
      renderSealPad(stage);
      updateNodeVisuals();
    },

    destroy() {
      if (spinRafId) cancelAnimationFrame(spinRafId);
      if (needleTickTimer) clearTimeout(needleTickTimer);
      sealPadEl.removeEventListener('pointerdown', handlePointerDown);
      sealPadEl.removeEventListener('pointermove', handlePointerMove);
      sealPadEl.removeEventListener('pointerup', handlePointerUpOrCancel);
      sealPadEl.removeEventListener('pointercancel', handlePointerUpOrCancel);
    },
  };
}
