(function () {
  const MAX_RECENT = 6;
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

  function buildCardElement(card, extraClasses) {
    const el = document.createElement('div');
    const element = card && card.element ? String(card.element).toUpperCase() : 'AIR';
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
    effectLabel.textContent = (card && card.effectType) || '';

    meta.appendChild(elemLabel);
    meta.appendChild(effectLabel);

    const value = document.createElement('div');
    value.className = 'sf-card-value';
    value.textContent = card && card.value !== undefined ? card.value : '';

    footer.appendChild(meta);
    footer.appendChild(value);

    el.appendChild(mana);
    el.appendChild(name);
    el.appendChild(art);
    el.appendChild(footer);

    return el;
  }

  function createController(refs) {
    const queue = [];
    const recent = [];
    let processing = false;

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

      if (effectType === 'DAMAGE') {
        if (!reduced && typeof document.body.animate === 'function' && ownerMage && targetMage) {
          const startCenter = getCenter(ownerMage);
          const endCenter = getCenter(targetMage);
          const projectile = document.createElement('div');
          projectile.className = 'sf-projectile';
          projectile.style.left = `${startCenter.x}px`;
          projectile.style.top = `${startCenter.y}px`;
          projectile.style.background = `radial-gradient(circle, #ffffff 0%, ${color} 52%, transparent 80%)`;
          projectile.style.boxShadow = `0 0 20px 7px ${color}`;
          refs.vfxLayer.appendChild(projectile);

          const dx = endCenter.x - startCenter.x;
          const dy = endCenter.y - startCenter.y;
          const projAnim = projectile.animate(
            [
              { opacity: 1, transform: 'translate(-50%, -50%) scale(0.75)' },
              { opacity: 1, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.5)` }
            ],
            { duration: 300, easing: 'cubic-bezier(0.32, 0, 0.67, 0)', fill: 'forwards' }
          );

          await projAnim.finished.catch(() => {});
          projectile.remove();
        }
        triggerMageReaction(targetMage, 'is-hit', 420);
        triggerShake(targetPanel);
        spawnFloatingNumber(targetMage || targetPanel, `-${card.value}`, color);
        await delay(reduced ? 220 : 320);
        return;
      }

      if (effectType === 'HEAL') {
        triggerMageReaction(ownerMage, 'is-healing', 680);
        spawnPanelOverlay(ownerPanel, 'sf-heal-glow', 660);
        spawnFloatingNumber(ownerMage || ownerPanel, `+${card.value}`, '#4ade80');
        await delay(reduced ? 220 : 420);
        return;
      }

      if (effectType === 'SHIELD') {
        triggerMageReaction(ownerMage, 'is-shielding', 640);
        spawnPanelOverlay(ownerPanel, 'sf-shield-barrier', 620);
        spawnFloatingNumber(ownerMage || ownerPanel, `+${card.value} Shield`, '#38bdf8');
        await delay(reduced ? 220 : 420);
        return;
      }

      await delay(reduced ? 180 : 300);
    }

    async function runCardPlay(task) {
      const reduced = prefersReducedMotion();
      clearPreview();

      await animateCardFlight(task.card, task.ownerMage || task.ownerPanel, reduced);
      showInShowcase(task.card, task.ownerName);
      await animateEffect(task, reduced);
      pushRecent(task.card, task.ownerName);
      await delay(reduced ? 200 : 280);
      await fadeOutShowcase(reduced);
    }

    async function processQueue() {
      if (processing) return;
      processing = true;

      try {
        while (queue.length > 0) {
          const item = queue.shift();
          if (item.type === 'card') {
            await runCardPlay(item);
          } else if (item.type === 'callback') {
            item.fn();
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

    function enqueueAfterAnimations(fn) {
      if (!processing && queue.length === 0) {
        fn();
        return;
      }
      queue.push({ type: 'callback', fn });
      processQueue();
    }

    renderRecent();

    return {
      buildCardElement,
      enqueueCardPlay,
      enqueueAfterAnimations,
      showPreview,
      clearPreview
    };
  }

  window.SpellForgeArenaEffects = {
    createController,
    buildCardElement
  };
})();
