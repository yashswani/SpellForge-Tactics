(function () {
  const DECK_SIZE = 8;
  const LEVEL_BONUS_RATE = 0.08;
  const UPGRADABLE_EFFECTS = new Set(['DAMAGE', 'HEAL', 'SHIELD', 'PIERCE', 'DRAIN', 'BURN']);

  const dataEl = document.getElementById('deckData');
  if (!dataEl) return;

  const data = JSON.parse(dataEl.textContent);
  const allCards = Array.isArray(data.allCards) ? data.allCards : [];
  const bestTrophies = Number(data.bestTrophies) || 0;
  const upgradeCosts = data.upgradeCosts || {};
  const maxCardLevel = Number(data.maxCardLevel) || 5;
  const cardProgress = data.cardProgress || {};
  let currentGold = Number(data.gold) || 0;

  const cardById = new Map(allCards.map((c) => [c.id, c]));

  let selectedIds = Array.isArray(data.selectedIds) ? data.selectedIds.slice(0, DECK_SIZE) : [];
  let activeElement = 'ALL';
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

  const modalEl = document.getElementById('upgradeModal');
  const modalCardEl = document.getElementById('upgradeModalCard');
  const modalDetailsEl = document.getElementById('upgradeModalDetails');
  const cancelUpgradeBtn = document.getElementById('cancelUpgradeBtn');
  const confirmUpgradeBtn = document.getElementById('confirmUpgradeBtn');

  const effectsApi = window.SpellForgeArenaEffects;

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

  function toggleCard(cardId) {
    const card = cardById.get(cardId);
    if (!card) return;
    if (card.unlockTrophies > bestTrophies) {
      setStatus(`${card.name} unlocks at ${card.unlockTrophies} best trophies.`, 'error');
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
      setStatus('Deck is full (8 / 8). Tap a selected card to remove it first.', 'error');
      return;
    }

    selectedIds.push(cardId);
    setStatus('', 'info');
    render();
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
        btn.setAttribute('aria-label', `Remove ${leveled.name} level ${leveled.level} from deck`);
        btn.appendChild(buildCard(leveled, 'sf-card--deck-slot is-playable'));
        btn.addEventListener('click', () => toggleCard(leveled.id));
        slot.appendChild(btn);
      } else {
        const label = document.createElement('span');
        label.className = 'sf-deck-slot-num';
        label.textContent = String(i + 1);
        slot.appendChild(label);
      }

      slotsEl.appendChild(slot);
    }

    countEl.textContent = `${selectedIds.length} / ${DECK_SIZE}`;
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
      const locked = baseCard.unlockTrophies > bestTrophies;
      const selected = selectedSet.has(baseCard.id);
      const upgradable = isUpgradable(baseCard);
      const prog = getProgress(baseCard.id);
      const card = getLeveledCard(baseCard);

      const tile = document.createElement('div');
      tile.className = 'sf-pool-item';
      if (selected) tile.classList.add('is-selected');
      if (locked) tile.classList.add('is-locked');
      tile.dataset.cardId = String(card.id);
      tile.dataset.element = card.element;

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'sf-pool-select-btn';
      selectBtn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      selectBtn.setAttribute(
        'aria-label',
        locked
          ? `${card.name}, locked, requires ${card.unlockTrophies} best trophies`
          : `${card.name}, level ${card.level}, ${card.manaCost} mana, ${getRulesText(card)}${selected ? ', selected' : ''}`
      );

      const cardClasses = [
        'sf-card--pool',
        locked ? 'is-unplayable' : 'is-playable',
        selected ? 'is-selected' : ''
      ].filter(Boolean).join(' ');
      selectBtn.appendChild(buildCard(card, cardClasses));

      const rules = document.createElement('div');
      rules.className = 'sf-pool-rules';
      rules.textContent = getRulesText(card);
      selectBtn.appendChild(rules);

      if (locked) {
        const lockTag = document.createElement('div');
        lockTag.className = 'sf-pool-lock';
        lockTag.textContent = `${card.unlockTrophies} Trophies`;
        selectBtn.appendChild(lockTag);
      } else if (selected) {
        const badge = document.createElement('div');
        badge.className = 'sf-pool-selected-tag';
        badge.textContent = 'In Deck';
        selectBtn.appendChild(badge);
      }

      selectBtn.addEventListener('click', () => toggleCard(card.id));
      tile.appendChild(selectBtn);

      if (!locked) {
        const upgBox = document.createElement('div');
        upgBox.className = 'sf-pool-upgrade';

        if (!upgradable) {
          const note = document.createElement('div');
          note.className = 'sf-upg-meta';
          note.textContent = 'Utility (No upgrade)';
          upgBox.appendChild(note);
        } else if (prog.level >= maxCardLevel) {
          const note = document.createElement('div');
          note.className = 'sf-upg-meta is-max';
          note.textContent = `Lv ${prog.level} • MAX`;
          upgBox.appendChild(note);
        } else {
          const nextCost = upgradeCosts[prog.level + 1];
          const nextVal = getScaledValue(baseCard.value, prog.level + 1, baseCard.effectType);
          const canAfford = Boolean(nextCost && prog.copies >= nextCost.copies && currentGold >= nextCost.gold);

          const meta = document.createElement('div');
          meta.className = 'sf-upg-meta';
          meta.textContent = `Lv ${prog.level} • ${prog.copies}/${nextCost.copies} copies`;
          upgBox.appendChild(meta);

          const nextLine = document.createElement('div');
          nextLine.className = 'sf-upg-next';
          nextLine.textContent = `Next: ${card.value}→${nextVal} • ${nextCost.gold}g`;
          upgBox.appendChild(nextLine);

          const upgBtn = document.createElement('button');
          upgBtn.type = 'button';
          upgBtn.className = 'sf-upg-btn';
          upgBtn.dataset.upgradeId = String(card.id);
          upgBtn.disabled = !canAfford || upgrading;
          upgBtn.textContent = canAfford ? `Upgrade Lv ${prog.level + 1}` : 'Upgrade';
          upgBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openUpgradeModal(card.id);
          });
          upgBox.appendChild(upgBtn);
        }

        tile.appendChild(upgBox);
      }

      poolEl.appendChild(tile);
    }
  }

  function render() {
    renderSlots();
    renderPool();
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeElement = btn.dataset.element || 'ALL';
      filterBtns.forEach((other) => {
        const active = other === btn;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderPool();
    });
  });

  cancelUpgradeBtn.addEventListener('click', closeUpgradeModal);
  confirmUpgradeBtn.addEventListener('click', confirmUpgrade);
  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) closeUpgradeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalEl.classList.contains('hidden')) {
      closeUpgradeModal();
    }
  });

  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (saving) return;
    if (selectedIds.length !== DECK_SIZE) {
      setStatus(`Select exactly ${DECK_SIZE} cards before saving.`, 'error');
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
