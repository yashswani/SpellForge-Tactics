(function () {
  const MAX_RECENT = 6;
  const MAX_LOG = 50;
  const ELEMENT_COLORS = (window.SpellForgeCardArt && window.SpellForgeCardArt.ELEMENT_COLORS) || {
    FIRE: '#ff5722',
    WATER: '#00d2ff',
    EARTH: '#4ade80',
    AIR: '#c084fc'
  };

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function getEffectIconSvg(effectType) {
    if (effectType === 'DAMAGE') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z" fill="#fb7185"/></svg>';
    }
    if (effectType === 'HEAL') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="#4ade80"/></svg>';
    }
    if (effectType === 'SHIELD') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 3.5v6c0 5-3.4 9.2-8 10.5-4.6-1.3-8-5.5-8-10.5v-6L12 2z" fill="#38bdf8"/></svg>';
    }
    if (effectType === 'PIERCE') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21L14 10l-3-3 10-4-4 10-3-3L3 21z" fill="#f97316"/></svg>';
    }
    if (effectType === 'DRAIN') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5C8 8 5.5 11.4 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 11.4 16 8 12 2.5z" fill="#e11d48"/><path d="M12 9.5a3.5 3.5 0 0 1 3.5 3.5" stroke="#86efac" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
    }
    if (effectType === 'BURN') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c3.5 4.2 6.5 7.4 6.5 11.5a6.5 6.5 0 0 1-13 0c0-2.6 1.2-5 3.1-7.2.2 1.6.9 2.7 1.9 3.2.2-2.6.8-5.2 1.5-7.5z" fill="#ff5722"/><path d="M12 12c1.4 1.6 2.5 2.8 2.5 4.4a2.5 2.5 0 0 1-5 0c0-1.6 1.1-2.8 2.5-4.4z" fill="#fde047"/></svg>';
    }
    if (effectType === 'DRAW') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="10" height="14" rx="2" fill="#94a3b8" transform="rotate(-8 9 13)"/><rect x="9" y="4" width="11" height="15" rx="2" fill="#e2e8f0" stroke="#64748b" stroke-width="1.2"/></svg>';
    }
    if (effectType === 'MANA') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,2 20,12 12,22 4,12" fill="#38bdf8" stroke="#dbeafe" stroke-width="1.5"/></svg>';
    }
    return '';
  }

  function getCardRulesText(card) {
    if (!card) return '';
    const v = card.value;
    switch (String(card.effectType || '').toUpperCase()) {
      case 'DAMAGE':
        return `Deal ${v} damage (blocked by shield)`;
      case 'HEAL':
        return `Restore ${v} HP`;
      case 'SHIELD':
        return `Gain ${v} shield`;
      case 'PIERCE':
        return `Deal ${v} damage ignoring shield`;
      case 'DRAIN':
        return `Deal ${v} damage; heal HP removed`;
      case 'BURN':
        return `Burn target for ${v}/turn (3 turns)`;
      case 'DRAW':
        return `Draw ${v} ${v === 1 ? 'card' : 'cards'} (max 5 in hand)`;
      case 'MANA':
        return `Gain ${v} mana this turn (max 1/turn)`;
      default:
        return '';
    }
  }

  function buildCardElement(card, extraClasses) {
    const el = document.createElement('div');
    const element = card && card.element ? String(card.element).toUpperCase() : 'AIR';
    const effectType = card && card.effectType ? String(card.effectType).toUpperCase() : '';
    el.className = `sf-card ${extraClasses || ''}`.trim();
    el.dataset.element = element;

    const mana = document.createElement('div');
    mana.className = 'sf-card-mana';
    const manaNum = document.createElement('span');
    manaNum.textContent = card && card.manaCost !== undefined ? card.manaCost : '';
    mana.appendChild(manaNum);

    const name = document.createElement('div');
    name.className = 'sf-card-name';
    name.textContent = (card && card.name) || 'Spell';

    const art = document.createElement('div');
    art.className = 'sf-card-art';
    art.innerHTML = window.SpellForgeCardArt
      ? window.SpellForgeCardArt.getCardArtSvg(card)
      : '';

    const footer = document.createElement('div');
    footer.className = 'sf-card-footer';

    const meta = document.createElement('div');
    meta.className = 'sf-card-meta';

    const elemLabel = document.createElement('span');
    elemLabel.className = 'sf-card-element';
    elemLabel.textContent = element;

    const effectLabel = document.createElement('span');
    effectLabel.className = 'sf-card-effect';
    effectLabel.textContent = effectType;

    meta.appendChild(elemLabel);
    meta.appendChild(effectLabel);

    const valueRow = document.createElement('div');
    valueRow.className = 'sf-card-value-row';

    const icon = document.createElement('span');
    icon.className = 'sf-card-effect-icon';
    icon.innerHTML = getEffectIconSvg(effectType);

    const value = document.createElement('div');
    value.className = 'sf-card-value';
    value.textContent = card && card.value !== undefined ? card.value : '';

    valueRow.appendChild(icon);
    valueRow.appendChild(value);

    footer.appendChild(meta);
    footer.appendChild(valueRow);

    el.appendChild(mana);
    if (card && Number.isInteger(card.level) && card.level >= 1) {
      const levelBadge = document.createElement('div');
      levelBadge.className = card.level > 1 ? 'sf-card-level is-upgraded' : 'sf-card-level';
      levelBadge.textContent = `L${card.level}`;
      el.appendChild(levelBadge);
    }
    el.appendChild(name);
    el.appendChild(art);
    el.appendChild(footer);

    return el;
  }

  function createController(refs) {
    const queue = [];
    const recent = [];
    const logEntries = [];
    let processing = false;

    function renderLog() {
      const list = refs.battleLog;
      if (!list) return;
      list.innerHTML = '';

      if (logEntries.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'sf-history-empty';
        empty.textContent = 'Battle events will appear here.';
        list.appendChild(empty);
        return;
      }

      for (const entry of logEntries) {
        const row = document.createElement('div');
        row.className = `sf-log-entry is-${entry.kind}`;
        row.textContent = entry.text;
        list.appendChild(row);
      }
    }

    function addLogEntry(text, kind = 'info') {
      if (!text) return;
      logEntries.unshift({ text: String(text), kind });
      if (logEntries.length > MAX_LOG) {
        logEntries.length = MAX_LOG;
      }
      renderLog();
    }

    function getCenter(el) {
      const rect = el.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      };
    }

    function renderRecent() {
      const strip = refs.recentPlayed;
      strip.innerHTML = '';

      if (refs.historyCount) {
        refs.historyCount.textContent = String(recent.length);
      }

      if (recent.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'sf-history-empty';
        empty.style.gridColumn = '1 / -1';
        empty.textContent = 'No cards played yet.';
        strip.appendChild(empty);
        return;
      }

      for (const entry of recent) {
        const wrapper = document.createElement('div');
        wrapper.className = 'sf-recent-item';
        wrapper.appendChild(buildCardElement(entry.card, 'sf-card--mini'));

        const caption = document.createElement('div');
        caption.className = 'sf-recent-caption';
        caption.textContent = entry.ownerName;
        caption.title = `${entry.ownerName}: ${entry.card.name}`;
        wrapper.appendChild(caption);

        strip.appendChild(wrapper);
      }
    }

    function pushRecent(card, ownerName) {
      recent.unshift({ card, ownerName });
      if (recent.length > MAX_RECENT) {
        recent.length = MAX_RECENT;
      }
      renderRecent();
    }

    function showInShowcase(card, ownerName) {
      if (refs.revealOverlay) {
        refs.revealOverlay.classList.remove('is-fading');
      }
      refs.revealLabel.textContent = `${ownerName} played`;
      refs.revealSlot.innerHTML = '';
      const showcaseCard = buildCardElement(card, 'sf-card--showcase');
      refs.revealSlot.appendChild(showcaseCard);
      return showcaseCard;
    }

    async function fadeOutShowcase(reduced) {
      if (!refs.revealOverlay) {
        refs.revealLabel.textContent = '';
        refs.revealSlot.innerHTML = '';
        return;
      }

      if (!reduced) {
        refs.revealOverlay.classList.add('is-fading');
        await delay(260);
      }

      refs.revealLabel.textContent = '';
      refs.revealSlot.innerHTML = '';
      refs.revealOverlay.classList.remove('is-fading');
    }

    function showPreview(card, hintText) {
      if (!refs.previewOverlay) return;
      refs.previewOverlay.innerHTML = '';
      refs.previewOverlay.appendChild(buildCardElement(card, 'sf-card--showcase'));
      const rulesText = getCardRulesText(card);
      if (rulesText) {
        const rules = document.createElement('div');
        rules.className = 'sf-preview-rules';
        rules.textContent = rulesText;
        refs.previewOverlay.appendChild(rules);
      }
      if (hintText) {
        const hint = document.createElement('div');
        hint.className = 'sf-preview-hint';
        hint.textContent = hintText;
        refs.previewOverlay.appendChild(hint);
      }
    }

    function clearPreview() {
      if (!refs.previewOverlay) return;
      refs.previewOverlay.innerHTML = '';
    }

    function spawnFloatingNumber(anchorEl, text, color) {
      const center = getCenter(anchorEl);
      const floater = document.createElement('div');
      floater.className = 'sf-float-num';
      floater.textContent = text;
      floater.style.color = color;
      floater.style.left = `${center.x}px`;
      floater.style.top = `${center.y}px`;
      refs.vfxLayer.appendChild(floater);

      if (prefersReducedMotion() || typeof floater.animate !== 'function') {
        setTimeout(() => floater.remove(), 450);
        return;
      }

      const anim = floater.animate(
        [
          { opacity: 0, transform: 'translate(-50%, -35%) scale(0.75)' },
          { opacity: 1, transform: 'translate(-50%, -85%) scale(1.15)', offset: 0.25 },
          { opacity: 0, transform: 'translate(-50%, -175%) scale(1)' }
        ],
        { duration: 780, easing: 'ease-out', fill: 'forwards' }
      );
      anim.onfinish = () => floater.remove();
    }

    function triggerMageReaction(mageEl, className, durationMs) {
      if (!mageEl || prefersReducedMotion()) return;
      mageEl.classList.remove(className);
      void mageEl.offsetWidth;
      mageEl.classList.add(className);
      setTimeout(() => mageEl.classList.remove(className), durationMs);
    }

    function triggerShake(panel) {
      if (!panel || prefersReducedMotion()) return;
      panel.classList.remove('sf-shake');
      void panel.offsetWidth;
      panel.classList.add('sf-shake');
      setTimeout(() => panel.classList.remove('sf-shake'), 420);
    }

    function spawnPanelOverlay(panel, className, durationMs) {
      if (!panel || prefersReducedMotion()) return;
      const overlay = document.createElement('div');
      overlay.className = `sf-panel-effect ${className}`;
      panel.appendChild(overlay);
      setTimeout(() => overlay.remove(), durationMs);
    }

    async function animateCardFlight(card, ownerAnchor, reduced) {
      if (reduced || typeof document.body.animate !== 'function') {
        return;
      }

      const targetRect = (refs.revealOverlay || refs.revealSlot).getBoundingClientRect();
      const targetX = targetRect.left + targetRect.width / 2;
      const targetY = targetRect.top + targetRect.height / 2;
      const startCenter = getCenter(ownerAnchor);

      const flyer = buildCardElement(card, 'sf-card--showcase sf-card--flying');
      flyer.style.left = `${startCenter.x}px`;
      flyer.style.top = `${startCenter.y}px`;
      flyer.style.transform = 'translate(-50%, -50%) scale(0.55)';
      refs.vfxLayer.appendChild(flyer);

      const dx = targetX - startCenter.x;
      const dy = targetY - startCenter.y;
      const anim = flyer.animate(
        [
          { opacity: 0.85, transform: 'translate(-50%, -50%) scale(0.52) rotate(-6deg)' },
          { opacity: 1, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.02) rotate(0deg)` }
        ],
        { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
      );

      await anim.finished.catch(() => {});
      flyer.remove();
    }

    async function animateEffect(task, reduced) {
      const { card, isMine, ownerMage, targetMage, ownerPanel, targetPanel } = task;
      const effectType = card && card.effectType;
      const color = ELEMENT_COLORS[card && card.element] || '#a855f7';

      triggerMageReaction(ownerMage, isMine ? 'is-casting-right' : 'is-casting-left', 360);

      let impacted = false;
      const onImpact = () => {
        if (impacted) return;
        impacted = true;

        if (effectType === 'DAMAGE') {
          triggerMageReaction(targetMage, 'is-hit', 420);
          triggerShake(targetPanel);
          spawnFloatingNumber(targetMage || targetPanel, `-${card.value}`, color);
        } else if (effectType === 'PIERCE') {
          triggerMageReaction(targetMage, 'is-hit', 420);
          triggerShake(targetPanel);
          spawnFloatingNumber(targetMage || targetPanel, `-${card.value} Pierce`, '#f97316');
        } else if (effectType === 'DRAIN') {
          triggerMageReaction(targetMage, 'is-hit', 420);
          triggerShake(targetPanel);
          spawnFloatingNumber(targetMage || targetPanel, `-${card.value}`, color);
          triggerMageReaction(ownerMage, 'is-healing', 680);
          spawnPanelOverlay(ownerPanel, 'sf-heal-glow', 660);
        } else if (effectType === 'BURN') {
          triggerMageReaction(targetMage, 'is-hit', 360);
          spawnFloatingNumber(targetMage || targetPanel, `Burn ${card.value}/t`, '#ff5722');
        } else if (effectType === 'DRAW') {
          const cardWord = card.value === 1 ? 'Card' : 'Cards';
          spawnFloatingNumber(ownerMage || ownerPanel, `+${card.value} ${cardWord}`, '#e2e8f0');
        } else if (effectType === 'MANA') {
          spawnFloatingNumber(ownerMage || ownerPanel, `+${card.value} Mana`, '#38bdf8');
        } else if (effectType === 'HEAL') {
          triggerMageReaction(ownerMage, 'is-healing', 680);
          spawnPanelOverlay(ownerPanel, 'sf-heal-glow', 660);
          spawnFloatingNumber(ownerMage || ownerPanel, `+${card.value}`, '#4ade80');
        } else if (effectType === 'SHIELD') {
          triggerMageReaction(ownerMage, 'is-shielding', 640);
          spawnPanelOverlay(ownerPanel, 'sf-shield-barrier', 620);
          spawnFloatingNumber(ownerMage || ownerPanel, `+${card.value} Shield`, '#38bdf8');
        }
      };

      if (window.SpellForgeSpellEffects && typeof window.SpellForgeSpellEffects.playSpellEffect === 'function') {
        await window.SpellForgeSpellEffects.playSpellEffect({
          card,
          isMine,
          ownerMage: ownerMage || ownerPanel,
          targetMage: targetMage || targetPanel,
          battlefield: refs.battlefield,
          vfxLayer: refs.vfxLayer,
          onImpact,
          reduced
        });
      } else {
        onImpact();
        await delay(reduced ? 220 : 520);
      }

      if (!impacted) {
        onImpact();
      }
    }

    async function runCardPlay(task) {
      const reduced = prefersReducedMotion();
      clearPreview();

      await animateCardFlight(task.card, task.ownerMage || task.ownerPanel, reduced);
      showInShowcase(task.card, task.ownerName);
      await animateEffect(task, reduced);
      pushRecent(task.card, task.ownerName);
      await delay(reduced ? 180 : 120);
      await fadeOutShowcase(reduced);
    }

    async function runBurnTick(task) {
      const reduced = prefersReducedMotion();
      const targetEl = task.targetMage || task.targetPanel;
      triggerMageReaction(task.targetMage, 'is-hit', 420);
      triggerShake(task.targetPanel);
      if (targetEl) {
        spawnFloatingNumber(targetEl, `-${task.damage} Burn`, '#ff5722');
      }
      if (window.SpellForgeSpellEffects && typeof window.SpellForgeSpellEffects.playBurnTick === 'function') {
        await window.SpellForgeSpellEffects.playBurnTick({
          targetMage: targetEl,
          vfxLayer: refs.vfxLayer,
          reduced
        });
      } else {
        await delay(reduced ? 220 : 480);
      }
    }

    async function processQueue() {
      if (processing) return;
      processing = true;

      try {
        while (queue.length > 0) {
          const item = queue.shift();
          try {
            if (item.type === 'card') {
              await runCardPlay(item);
            } else if (item.type === 'burn') {
              await runBurnTick(item);
            } else if (item.type === 'callback') {
              await item.fn();
            }
          } catch (err) {
            console.error('Animation queue error:', err);
          }
        }
      } finally {
        processing = false;
      }
    }

    function enqueueCardPlay(task) {
      queue.push({
        type: 'card',
        card: task.card,
        ownerName: task.ownerName,
        isMine: Boolean(task.isMine),
        ownerMage: task.ownerMage,
        targetMage: task.targetMage,
        ownerPanel: task.ownerPanel,
        targetPanel: task.targetPanel
      });
      processQueue();
    }

    function enqueueBurnTick(task) {
      queue.push({
        type: 'burn',
        targetMage: task.targetMage,
        targetPanel: task.targetPanel,
        damage: task.damage
      });
      processQueue();
    }

    function enqueueAfterAnimations(fn) {
      queue.push({ type: 'callback', fn });
      processQueue();
    }

    renderRecent();
    renderLog();

    return {
      buildCardElement,
      enqueueCardPlay,
      enqueueBurnTick,
      playBurnTick: runBurnTick,
      enqueueAfterAnimations,
      addLogEntry,
      showPreview,
      clearPreview
    };
  }

  window.SpellForgeArenaEffects = {
    createController,
    buildCardElement,
    getCardRulesText
  };
})();
