(function () {
  const DECK_SIZE = 8;
  const LEVEL_BONUS_RATE = 0.08;
  const UPGRADABLE_EFFECTS = new Set(['DAMAGE', 'HEAL', 'SHIELD', 'PIERCE', 'DRAIN', 'BURN']);

  const dataEl = document.getElementById('deckData');
  if (!dataEl) return;

  const data = JSON.parse(dataEl.textContent);
  const allCards = Array.isArray(data.allCards) ? data.allCards : [];
  const bestTrophies = Number(data.bestTrophies) || 0;
  const unlockedSet = new Set((Array.isArray(data.unlockedIds) ? data.unlockedIds : []).map(Number));
  const chestOnlySet = new Set((Array.isArray(data.chestOnlyIds) ? data.chestOnlyIds : []).map(Number));
  const upgradeCosts = data.upgradeCosts || {};
  const maxCardLevel = Number(data.maxCardLevel) || 5;
  const cardProgress = data.cardProgress || {};
  let currentGold = Number(data.gold) || 0;

  const cardById = new Map(allCards.map((c) => [c.id, c]));

  let selectedIds = Array.isArray(data.selectedIds) ? data.selectedIds.slice(0, DECK_SIZE) : [];
  let activeElement = 'ALL';
  let inspectedCardId = selectedIds[0] || (allCards[0] ? allCards[0].id : null);
  let saving = false;
  let upgrading = false;
  let pendingUpgradeCardId = null;

  const slotsEl = document.getElementById('deckSlots');
  const countEl = document.getElementById('deckCount');
  const avgManaEl = document.getElementById('deckAvgMana');
  const goldEl = document.getElementById('deckGold');
  const poolEl = document.getElementById('cardPool');
  const statusEl = document.getElementById('deckStatus');
  const saveBtn = document.getElementById('saveDeckBtn');
  const cardIdsInput = document.getElementById('deckCardIdsInput');
  const formEl = document.getElementById('deckForm');
  const filterBtns = Array.from(document.querySelectorAll('.sf-filter-btn'));

  const detailsPanel = document.getElementById('cardDetailsPanel');
  const detailsBackdrop = document.getElementById('detailsBackdrop');
  const detailsContent = document.getElementById('detailsContent');
  const closeDetailsBtn = document.getElementById('closeDetailsBtn');

  const modalEl = document.getElementById('upgradeModal');
  const modalCardEl = document.getElementById('upgradeModalCard');
  const modalDetailsEl = document.getElementById('upgradeModalDetails');
  const cancelUpgradeBtn = document.getElementById('cancelUpgradeBtn');
  const confirmUpgradeBtn = document.getElementById('confirmUpgradeBtn');

  const effectsApi = window.SpellForgeArenaEffects;
  const poolScrollbar = window.SpellForgeScrollbar
    ? window.SpellForgeScrollbar.attachScrollbar(poolEl, { variant: 'element', element: activeElement })
    : null;

  function isMobileLayout() {
    return window.matchMedia && window.matchMedia('(max-width: 899px)').matches;
  }

  function isUpgradable(card) {
    return Boolean(card && UPGRADABLE_EFFECTS.has(String(card.effectType || '').toUpperCase()));
  }

  function getProgress(cardId) {
    const entry = cardProgress[cardId];
    return {
      level: entry ? Math.max(1, Math.min(maxCardLevel, Number(entry.level) || 1)) : 1,
      copies: entry ? Math.max(0, Number(entry.copies) || 0) : 0
    };
  }

  function getScaledValue(baseValue, level, effectType) {
    if (!UPGRADABLE_EFFECTS.has(String(effectType || '').toUpperCase()) || level <= 1) {
      return baseValue;
    }
    return Math.round(baseValue * (1 + LEVEL_BONUS_RATE * (level - 1)));
  }

  function getLeveledCard(card) {
    if (!isUpgradable(card)) {
      return { ...card, level: 1 };
    }
    const { level } = getProgress(card.id);
    return {
      ...card,
      level,
      value: getScaledValue(card.value, level, card.effectType)
    };
  }

  function getRulesText(card) {
    if (effectsApi && typeof effectsApi.getCardRulesText === 'function') {
      return effectsApi.getCardRulesText(card);
    }
    return '';
  }

  function buildCard(card, extraClasses) {
    if (effectsApi && typeof effectsApi.buildCardElement === 'function') {
      return effectsApi.buildCardElement(card, extraClasses);
    }
    const el = document.createElement('div');
    el.className = `sf-card ${extraClasses || ''}`.trim();
    el.textContent = card.name;
    return el;
  }

  function setStatus(message, kind) {
    if (!statusEl) return;
    if (!message) {
      statusEl.textContent = '';
      statusEl.className = 'sf-deck-status hidden';
      return;
    }
    statusEl.textContent = message;
    statusEl.className = `sf-deck-status is-${kind || 'info'}`;
  }

  function computeAverageMana() {
    if (selectedIds.length === 0) return '0.0';
    const total = selectedIds.reduce((sum, id) => {
      const card = cardById.get(id);
      return sum + (card ? Number(card.manaCost) || 0 : 0);
    }, 0);
    return (total / selectedIds.length).toFixed(1);
  }

  function setSheetOpen(open) {
    if (!detailsPanel || !detailsBackdrop) return;
    const show = Boolean(open) && isMobileLayout();
    detailsPanel.classList.toggle('is-open', show);
    detailsBackdrop.classList.toggle('hidden', !show);
  }

  function inspectCard(cardId, openSheetOnMobile) {
    if (!cardById.has(cardId)) return;
    inspectedCardId = cardId;
    renderDetails();
    poolEl.querySelectorAll('.sf-pool-item.is-inspected').forEach((el) => el.classList.remove('is-inspected'));
    const activeTile = poolEl.querySelector(`.sf-pool-item[data-card-id="${cardId}"]`);
    if (activeTile) activeTile.classList.add('is-inspected');
    if (openSheetOnMobile) setSheetOpen(true);
  }

  function openUpgradeModal(cardId) {
    const baseCard = cardById.get(cardId);
    if (!baseCard || !isUpgradable(baseCard)) return;
    const prog = getProgress(cardId);
    const nextLevel = prog.level + 1;
    const cost = upgradeCosts[nextLevel];
    if (!cost || prog.level >= maxCardLevel) return;

    const currentVal = getScaledValue(baseCard.value, prog.level, baseCard.effectType);
    const nextVal = getScaledValue(baseCard.value, nextLevel, baseCard.effectType);

    pendingUpgradeCardId = cardId;
    modalCardEl.textContent = `${baseCard.name} (Lv ${prog.level} -> Lv ${nextLevel})`;
    modalDetailsEl.innerHTML = '';

    const lines = [
      `Value: ${currentVal} -> ${nextVal}`,
      `Cost: ${cost.copies} copies (have ${prog.copies})`,
      `Gold: ${cost.gold}g (have ${currentGold}g)`
    ];
    for (const text of lines) {
      const row = document.createElement('div');
      row.textContent = text;
      modalDetailsEl.appendChild(row);
    }

    confirmUpgradeBtn.disabled = false;
    confirmUpgradeBtn.textContent = 'Confirm';
    modalEl.classList.remove('hidden');
  }

  function closeUpgradeModal() {
    pendingUpgradeCardId = null;
    modalEl.classList.add('hidden');
  }

  async function confirmUpgrade() {
    if (upgrading || pendingUpgradeCardId === null) return;
    const cardId = pendingUpgradeCardId;
    upgrading = true;
    confirmUpgradeBtn.disabled = true;
    confirmUpgradeBtn.textContent = 'Upgrading...';
    setStatus('', 'info');

    try {
      const response = await fetch('/deck/upgrade', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ cardId })
      });
      const result = await response.json().catch(() => ({ ok: false, error: 'Unexpected server response.' }));
      if (!response.ok || !result.ok) {
        closeUpgradeModal();
        setStatus(result.error || 'Could not upgrade card.', 'error');
        return;
      }

      cardProgress[cardId] = {
        level: result.level,
        copies: result.copies
      };
      currentGold = Number(result.gold) || 0;
      if (goldEl) goldEl.textContent = String(currentGold);
      const baseCard = cardById.get(cardId);
      closeUpgradeModal();
      setStatus(`${baseCard ? baseCard.name : 'Card'} upgraded to Lv ${result.level}!`, 'success');
      render();
    } catch (err) {
      closeUpgradeModal();
      setStatus('Network error while upgrading card.', 'error');
    } finally {
      upgrading = false;
      confirmUpgradeBtn.disabled = false;
      confirmUpgradeBtn.textContent = 'Confirm';
    }
  }

  function isOwned(card) {
    if (!card) return false;
    if (card.id >= 1 && card.id <= 8) return true;
    if (unlockedSet.has(card.id)) return true;
    if (chestOnlySet.has(card.id)) return false;
    return card.unlockTrophies <= bestTrophies;
  }

  function getLockedLabel(card) {
    if (card.unlockTrophies > bestTrophies) {
      return `${card.unlockTrophies} Sigils`;
    }
    return 'Found in chests';
  }

  function getLockedDetail(card) {
    if (card.unlockTrophies > bestTrophies) {
      return chestOnlySet.has(card.id)
        ? `Unlocks from chests at ${card.unlockTrophies} best sigils.`
        : `Unlocks at ${card.unlockTrophies} best sigils.`;
    }
    return 'Found in chests.';
  }

  function toggleCard(cardId) {
    const card = cardById.get(cardId);
    if (!card) return;
    if (!isOwned(card)) {
      setStatus(`${card.name}: ${getLockedDetail(card)}`, 'error');
      return;
    }

    const idx = selectedIds.indexOf(cardId);
    if (idx !== -1) {
      selectedIds.splice(idx, 1);
      setStatus('', 'info');
      render();
      return;
    }

    if (selectedIds.length >= DECK_SIZE) {
      setStatus('Deck is full (8/8). Remove a card first.', 'error');
      return;
    }

    selectedIds.push(cardId);
    setStatus('', 'info');
    render();
  }

  function renderDetails() {
    if (!detailsContent) return;
    detailsContent.innerHTML = '';

    const baseCard = inspectedCardId !== null ? cardById.get(inspectedCardId) : null;
    if (!baseCard) {
      const empty = document.createElement('p');
      empty.className = 'sf-details-empty';
      empty.textContent = 'Select a card to inspect its rules, deck status, and upgrades.';
      detailsContent.appendChild(empty);
      return;
    }

    const locked = !isOwned(baseCard);
    const inDeck = selectedIds.includes(baseCard.id);
    const upgradable = isUpgradable(baseCard);
    const prog = getProgress(baseCard.id);
    const card = getLeveledCard(baseCard);

    const previewRow = document.createElement('div');
    previewRow.className = 'sf-details-preview';
    previewRow.appendChild(buildCard(card, `sf-card--details ${locked ? 'is-unplayable' : 'is-playable'}`));

    const info = document.createElement('div');
    info.className = 'sf-details-info';

    const title = document.createElement('h3');
    title.className = 'sf-details-name';
    title.textContent = card.name;
    info.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'sf-details-meta';
    meta.textContent = `${card.element} • ${card.effectType} • ${card.manaCost} Mana`;
    info.appendChild(meta);

    const rules = document.createElement('p');
    rules.className = 'sf-details-rules';
    rules.textContent = getRulesText(card);
    info.appendChild(rules);

    previewRow.appendChild(info);
    detailsContent.appendChild(previewRow);

    const actions = document.createElement('div');
    actions.className = 'sf-details-actions';

    if (locked) {
      const lockMsg = document.createElement('div');
      lockMsg.className = 'sf-details-lock-note';
      lockMsg.textContent = getLockedDetail(baseCard);
      actions.appendChild(lockMsg);
    } else {
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.id = 'detailsToggleBtn';
      toggleBtn.className = inDeck ? 'sf-btn sf-btn-ghost sf-details-btn' : 'sf-btn sf-btn-secondary sf-details-btn';
      toggleBtn.textContent = inDeck ? 'Remove from Deck' : 'Add to Deck';
      toggleBtn.disabled = !inDeck && selectedIds.length >= DECK_SIZE;
      toggleBtn.addEventListener('click', () => toggleCard(baseCard.id));
      actions.appendChild(toggleBtn);

      const upgBox = document.createElement('div');
      upgBox.className = 'sf-details-upgrade';

      if (!upgradable) {
        const uNote = document.createElement('div');
        uNote.className = 'sf-upg-meta';
        uNote.textContent = 'Utility card • Cannot be upgraded';
        upgBox.appendChild(uNote);
      } else if (prog.level >= maxCardLevel) {
        const uNote = document.createElement('div');
        uNote.className = 'sf-upg-meta is-max';
        uNote.textContent = `Level ${prog.level} • MAX LEVEL`;
        upgBox.appendChild(uNote);
      } else {
        const nextCost = upgradeCosts[prog.level + 1];
        const nextVal = getScaledValue(baseCard.value, prog.level + 1, baseCard.effectType);
        const canAfford = Boolean(nextCost && prog.copies >= nextCost.copies && currentGold >= nextCost.gold);

        const statsLine = document.createElement('div');
        statsLine.className = 'sf-upg-meta';
        statsLine.textContent = `Lv ${prog.level} → ${prog.level + 1} (${card.value} → ${nextVal})`;
        upgBox.appendChild(statsLine);

        const costLine = document.createElement('div');
        costLine.className = 'sf-upg-next';
        costLine.textContent = `${prog.copies}/${nextCost.copies} copies • ${nextCost.gold}g`;
        upgBox.appendChild(costLine);

        const upgBtn = document.createElement('button');
        upgBtn.type = 'button';
        upgBtn.className = 'sf-upg-btn sf-details-upg-btn';
        upgBtn.dataset.upgradeId = String(baseCard.id);
        upgBtn.disabled = !canAfford || upgrading;
        upgBtn.textContent = `Upgrade to Lv ${prog.level + 1}`;
        upgBtn.addEventListener('click', () => openUpgradeModal(baseCard.id));
        upgBox.appendChild(upgBtn);
      }
      actions.appendChild(upgBox);
    }

    detailsContent.appendChild(actions);

    const earn = document.createElement('p');
    earn.className = 'sf-details-earn';
    earn.textContent = 'Earn 50g + 4 copies per ranked win, and more from reward chests.';
    detailsContent.appendChild(earn);
  }

  function renderSlots() {
    slotsEl.innerHTML = '';
    for (let i = 0; i < DECK_SIZE; i++) {
      const id = selectedIds[i];
      const slot = document.createElement('div');
      slot.className = id ? 'sf-deck-slot is-filled' : 'sf-deck-slot is-empty';

      if (id && cardById.has(id)) {
        const leveled = getLeveledCard(cardById.get(id));
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sf-deck-slot-btn';
        btn.setAttribute('aria-label', `Inspect ${leveled.name} level ${leveled.level}`);
        btn.appendChild(buildCard(leveled, 'sf-card--deck-slot is-playable'));
        btn.addEventListener('click', () => inspectCard(leveled.id, true));
        slot.appendChild(btn);
      } else {
        const label = document.createElement('span');
        label.className = 'sf-deck-slot-num';
        label.textContent = String(i + 1);
        slot.appendChild(label);
      }

      slotsEl.appendChild(slot);
    }

    countEl.textContent = `${selectedIds.length}/${DECK_SIZE}`;
    avgManaEl.textContent = computeAverageMana();
    if (goldEl) goldEl.textContent = String(currentGold);
    cardIdsInput.value = selectedIds.join(',');
    saveBtn.disabled = saving || selectedIds.length !== DECK_SIZE;
  }

  function renderPool() {
    poolEl.innerHTML = '';
    const selectedSet = new Set(selectedIds);
    const filtered = activeElement === 'ALL'
      ? allCards
      : allCards.filter((card) => card.element === activeElement);

    for (const baseCard of filtered) {
      const locked = !isOwned(baseCard);
      const selected = selectedSet.has(baseCard.id);
      const card = getLeveledCard(baseCard);

      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'sf-pool-card-btn';
      if (selected) tile.classList.add('is-in-deck');
      if (locked) tile.classList.add('is-locked');
      if (inspectedCardId === baseCard.id) tile.classList.add('is-inspected');
      tile.dataset.cardId = String(card.id);
      tile.dataset.element = card.element;
      tile.setAttribute('aria-label', locked
        ? `${card.name}, locked, ${getLockedLabel(baseCard)}`
        : `${card.name}, level ${card.level}${selected ? ', in deck' : ''}`);

      const cardClasses = [
        'sf-card--pool',
        locked ? 'is-unplayable' : 'is-playable',
        selected ? 'is-selected' : ''
      ].filter(Boolean).join(' ');
      tile.appendChild(buildCard(card, cardClasses));

      if (locked) {
        const lockChip = document.createElement('span');
        lockChip.className = 'sf-pool-chip is-lock';
        lockChip.textContent = getLockedLabel(baseCard);
        tile.appendChild(lockChip);
      } else if (selected) {
        const deckChip = document.createElement('span');
        deckChip.className = 'sf-pool-chip is-deck';
        deckChip.textContent = 'In Deck';
        tile.appendChild(deckChip);
      }

      tile.addEventListener('click', () => inspectCard(card.id, true));
      poolEl.appendChild(tile);
    }

    if (poolScrollbar) {
      poolScrollbar.setElement(activeElement);
    }
  }

  function render() {
    renderSlots();
    renderPool();
    renderDetails();
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeElement = btn.dataset.element || 'ALL';
      filterBtns.forEach((other) => {
        const active = other === btn;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      poolEl.scrollTop = 0;
      renderPool();
    });
  });

  if (closeDetailsBtn) closeDetailsBtn.addEventListener('click', () => setSheetOpen(false));
  if (detailsBackdrop) detailsBackdrop.addEventListener('click', () => setSheetOpen(false));
  cancelUpgradeBtn.addEventListener('click', closeUpgradeModal);
  confirmUpgradeBtn.addEventListener('click', confirmUpgrade);
  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) closeUpgradeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!modalEl.classList.contains('hidden')) closeUpgradeModal();
      else setSheetOpen(false);
    }
  });
  window.addEventListener('resize', () => {
    if (!isMobileLayout()) setSheetOpen(false);
  });

  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (saving) return;
    if (selectedIds.length !== DECK_SIZE) {
      setStatus(`Select ${DECK_SIZE} cards before saving.`, 'error');
      return;
    }

    saving = true;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    setStatus('', 'info');

    try {
      const response = await fetch('/deck', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ cardIds: selectedIds })
      });
      const result = await response.json().catch(() => ({ ok: false, error: 'Unexpected server response.' }));
      if (!response.ok || !result.ok) {
        setStatus(result.error || 'Could not save deck.', 'error');
        return;
      }
      if (typeof result.avgMana === 'number') {
        avgManaEl.textContent = result.avgMana.toFixed(1);
      }
      setStatus('Deck saved!', 'success');
    } catch (err) {
      setStatus('Network error while saving deck.', 'error');
    } finally {
      saving = false;
      saveBtn.textContent = 'Save Deck';
      saveBtn.disabled = selectedIds.length !== DECK_SIZE;
    }
  });

  render();
})();
