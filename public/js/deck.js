(function () {
  const DECK_SIZE = 8;
  const LEVEL_BONUS_RATE = 0.08;
  const UPGRADABLE_EFFECTS = new Set(['DAMAGE', 'HEAL', 'SHIELD', 'PIERCE', 'DRAIN', 'BURN']);
  const ELEMENTS = ['FIRE', 'WATER', 'EARTH', 'AIR'];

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

  let savedIds = Array.isArray(data.selectedIds) ? data.selectedIds.slice(0, DECK_SIZE) : [];
  let selectedIds = savedIds.slice();
  let activeElement = 'ALL';
  let searchQuery = '';
  let sortMode = 'DEFAULT';
  let onlyOwned = false;
  let onlyUpgradable = false;
  let inspectedCardId = null;
  let pendingSwapCardId = null;
  let pendingLeaveHref = null;
  let saving = false;
  let upgrading = false;
  let pendingUpgradeCardId = null;

  const slotsEl = document.getElementById('deckSlots');
  const countEl = document.getElementById('deckCount');
  const avgManaEl = document.getElementById('deckAvgMana');
  const goldEl = document.getElementById('deckGold');
  const unsavedBadge = document.getElementById('unsavedBadge');
  const poolEl = document.getElementById('cardPool');
  const statusEl = document.getElementById('deckStatus');
  const saveBtn = document.getElementById('saveDeckBtn');
  const cardIdsInput = document.getElementById('deckCardIdsInput');
  const formEl = document.getElementById('deckForm');
  const curveEl = document.getElementById('manaCurve');
  const balanceEl = document.getElementById('elementBalance');

  const swapBanner = document.getElementById('swapBanner');
  const swapBannerText = document.getElementById('swapBannerText');
  const cancelSwapBtn = document.getElementById('cancelSwapBtn');

  const filterBtns = Array.from(document.querySelectorAll('.sb-el-tab'));
  const searchInput = document.getElementById('cardSearchInput');
  const sortSelect = document.getElementById('cardSortSelect');
  const filterOwnedBtn = document.getElementById('filterOwnedBtn');
  const filterUpgradableBtn = document.getElementById('filterUpgradableBtn');

  const detailsPanel = document.getElementById('cardDetailsPanel');
  const detailsBackdrop = document.getElementById('detailsBackdrop');
  const detailsContent = document.getElementById('detailsContent');
  const closeDetailsBtn = document.getElementById('closeDetailsBtn');

  const modalEl = document.getElementById('upgradeModal');
  const modalCardEl = document.getElementById('upgradeModalCard');
  const modalDetailsEl = document.getElementById('upgradeModalDetails');
  const cancelUpgradeBtn = document.getElementById('cancelUpgradeBtn');
  const confirmUpgradeBtn = document.getElementById('confirmUpgradeBtn');

  const leaveModalEl = document.getElementById('leaveConfirmModal');
  const stayBtn = document.getElementById('stayBtn');
  const discardLeaveBtn = document.getElementById('discardLeaveBtn');

  const effectsApi = window.SpellForgeArenaEffects;
  const poolScrollbar = window.SpellForgeScrollbar
    ? window.SpellForgeScrollbar.attachScrollbar(poolEl, { variant: 'element', element: activeElement })
    : null;

  function isDirty() {
    if (selectedIds.length !== savedIds.length) return true;
    const savedSet = new Set(savedIds);
    return selectedIds.some((id) => !savedSet.has(id));
  }

  function isOwned(card) {
    if (!card) return false;
    if (card.id >= 1 && card.id <= 8) return true;
    if (unlockedSet.has(card.id)) return true;
    if (chestOnlySet.has(card.id)) return false;
    return card.unlockTrophies <= bestTrophies;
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

  function canUpgradeNow(card) {
    if (!card || !isOwned(card) || !isUpgradable(card)) return false;
    const prog = getProgress(card.id);
    if (prog.level >= maxCardLevel) return false;
    const cost = upgradeCosts[prog.level + 1];
    return Boolean(cost && prog.copies >= cost.copies && currentGold >= cost.gold);
  }

  function getScaledValue(baseValue, level, effectType) {
    if (!UPGRADABLE_EFFECTS.has(String(effectType || '').toUpperCase()) || level <= 1) {
      return baseValue;
    }
    return Math.round(baseValue * (1 + LEVEL_BONUS_RATE * (level - 1)));
  }

  function getLeveledCard(card) {
    if (!isUpgradable(card)) return { ...card, level: 1 };
    const { level } = getProgress(card.id);
    return { ...card, level, value: getScaledValue(card.value, level, card.effectType) };
  }

  function getRulesText(card) {
    if (effectsApi && typeof effectsApi.getCardRulesText === 'function') {
      return effectsApi.getCardRulesText(card);
    }
    return `${card.effectType} ${card.value}`;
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

  function getLockedLabel(card) {
    return card.unlockTrophies > bestTrophies ? `${card.unlockTrophies} Sigils` : 'Chests / Shop';
  }

  function getLockedDetail(card) {
    if (card.unlockTrophies > bestTrophies) {
      return chestOnlySet.has(card.id)
        ? `Reach ${card.unlockTrophies} best Sigils, then find in chests or Arcane Market.`
        : `Reach ${card.unlockTrophies} best Sigils to unlock automatically.`;
    }
    return 'Found in reward chests or buy in Arcane Market.';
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
    const show = Boolean(open);
    detailsPanel.classList.toggle('is-open', show);
    detailsPanel.setAttribute('aria-hidden', show ? 'false' : 'true');
    detailsBackdrop.classList.toggle('hidden', !show);
  }

  function inspectCard(cardId) {
    if (!cardById.has(cardId)) return;
    inspectedCardId = cardId;
    renderDetails();
    setSheetOpen(true);
    poolEl.querySelectorAll('.sb-pool-tile.is-inspected').forEach((el) => el.classList.remove('is-inspected'));
    const activeTile = poolEl.querySelector(`.sb-pool-tile[data-card-id="${cardId}"]`);
    if (activeTile) activeTile.classList.add('is-inspected');
  }

  function cancelSwapMode() {
    pendingSwapCardId = null;
    if (swapBanner) swapBanner.classList.add('hidden');
    renderSlots();
  }

  function startSwapMode(cardId) {
    const card = cardById.get(cardId);
    if (!card || !isOwned(card) || selectedIds.includes(cardId)) return;
    pendingSwapCardId = cardId;
    setSheetOpen(false);
    if (swapBanner && swapBannerText) {
      swapBannerText.textContent = `Tap a deck slot to replace with ${card.name}`;
      swapBanner.classList.remove('hidden');
    }
    renderSlots();
  }

  function handleSlotClick(slotIndex) {
    const existingId = selectedIds[slotIndex];
    if (pendingSwapCardId !== null) {
      const incoming = cardById.get(pendingSwapCardId);
      if (!incoming) {
        cancelSwapMode();
        return;
      }
      const oldCard = existingId ? cardById.get(existingId) : null;
      selectedIds[slotIndex] = pendingSwapCardId;
      pendingSwapCardId = null;
      if (swapBanner) swapBanner.classList.add('hidden');
      setStatus(
        oldCard ? `Swapped ${oldCard.name} → ${incoming.name}` : `Added ${incoming.name}`,
        'info'
      );
      render();
      return;
    }

    if (existingId) {
      inspectCard(existingId);
    }
  }

  function toggleCardInDeck(cardId) {
    const card = cardById.get(cardId);
    if (!card || !isOwned(card)) return;

    const idx = selectedIds.indexOf(cardId);
    if (idx !== -1) {
      selectedIds.splice(idx, 1);
      setStatus(`Removed ${card.name}`, 'info');
      render();
      return;
    }

    if (selectedIds.length >= DECK_SIZE) {
      startSwapMode(cardId);
      return;
    }

    selectedIds.push(cardId);
    setStatus(`Added ${card.name}`, 'info');
    render();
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
    modalCardEl.textContent = `${baseCard.name} (Lv ${prog.level} → Lv ${nextLevel})`;
    modalDetailsEl.innerHTML = '';

    for (const text of [
      `Value: ${currentVal} → ${nextVal}`,
      `Cost: ${cost.copies} copies (have ${prog.copies})`,
      `Gold: ${cost.gold}g (have ${currentGold}g)`
    ]) {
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
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ cardId })
      });
      const result = await response.json().catch(() => ({ ok: false, error: 'Unexpected server response.' }));
      if (!response.ok || !result.ok) {
        closeUpgradeModal();
        setStatus(result.error || 'Could not upgrade card.', 'error');
        return;
      }

      cardProgress[cardId] = { level: result.level, copies: result.copies };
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

  function renderAnalytics() {
    if (curveEl) {
      const buckets = [0, 0, 0, 0, 0, 0];
      for (const id of selectedIds) {
        const card = cardById.get(id);
        if (!card) continue;
        const idx = Math.min(5, Math.max(0, (Number(card.manaCost) || 1) - 1));
        buckets[idx] += 1;
      }
      const peak = Math.max(1, ...buckets);
      const labels = ['1', '2', '3', '4', '5', '6+'];
      curveEl.innerHTML = '';
      for (let i = 0; i < 6; i++) {
        const col = document.createElement('div');
        col.className = 'sb-curve-col';

        const cnt = document.createElement('span');
        cnt.className = 'sb-curve-count';
        cnt.textContent = buckets[i] > 0 ? String(buckets[i]) : '';
        col.appendChild(cnt);

        const bar = document.createElement('div');
        bar.className = 'sb-curve-bar';
        bar.style.height = `${Math.max(4, Math.round((buckets[i] / peak) * 34))}px`;
        col.appendChild(bar);

        const lbl = document.createElement('span');
        lbl.className = 'sb-curve-label';
        lbl.textContent = labels[i];
        col.appendChild(lbl);

        curveEl.appendChild(col);
      }
    }

    if (balanceEl) {
      const counts = { FIRE: 0, WATER: 0, EARTH: 0, AIR: 0 };
      for (const id of selectedIds) {
        const card = cardById.get(id);
        if (card && Object.prototype.hasOwnProperty.call(counts, card.element)) {
          counts[card.element] += 1;
        }
      }
      balanceEl.innerHTML = '';
      for (const el of ELEMENTS) {
        const row = document.createElement('div');
        row.className = `sb-balance-item is-${el.toLowerCase()}`;
        const name = document.createElement('span');
        name.textContent = el.charAt(0) + el.slice(1).toLowerCase();
        const val = document.createElement('strong');
        val.textContent = String(counts[el]);
        row.appendChild(name);
        row.appendChild(val);
        balanceEl.appendChild(row);
      }
    }
  }

  function renderDetails() {
    if (!detailsContent) return;
    detailsContent.innerHTML = '';

    const baseCard = inspectedCardId !== null ? cardById.get(inspectedCardId) : null;
    if (!baseCard) return;

    const locked = !isOwned(baseCard);
    const inDeck = selectedIds.includes(baseCard.id);
    const upgradable = isUpgradable(baseCard);
    const prog = getProgress(baseCard.id);
    const card = getLeveledCard(baseCard);

    const head = document.createElement('div');
    head.className = 'sb-det-head';

    const artWrap = document.createElement('div');
    artWrap.className = 'sb-det-card-wrap';
    artWrap.appendChild(buildCard(card, locked ? 'is-unplayable' : 'is-playable'));
    head.appendChild(artWrap);

    const info = document.createElement('div');
    info.className = 'sb-det-info';

    const name = document.createElement('h3');
    name.className = 'sb-det-name';
    name.textContent = card.name;
    info.appendChild(name);

    const meta = document.createElement('div');
    meta.className = 'sb-det-meta';
    meta.textContent = `${card.element} • ${card.effectType} • ${card.manaCost} Mana • Lv ${prog.level}`;
    info.appendChild(meta);

    const rules = document.createElement('p');
    rules.className = 'sb-det-rules';
    rules.textContent = getRulesText(card);
    info.appendChild(rules);

    head.appendChild(info);
    detailsContent.appendChild(head);

    if (upgradable && prog.level < maxCardLevel) {
      const nextCost = upgradeCosts[prog.level + 1];
      const nextVal = getScaledValue(baseCard.value, prog.level + 1, baseCard.effectType);
      const pct = Math.max(0, Math.min(100, Math.round((prog.copies / nextCost.copies) * 100)));

      const progWrap = document.createElement('div');
      progWrap.className = 'sb-copies-bar-wrap';

      const lbl = document.createElement('div');
      lbl.className = 'sb-copies-label';
      lbl.innerHTML = `<span>Copies: ${prog.copies}/${nextCost.copies}</span><span>${card.value} → ${nextVal} • ${nextCost.gold}g</span>`;
      progWrap.appendChild(lbl);

      const track = document.createElement('div');
      track.className = 'sb-copies-track';
      const fill = document.createElement('div');
      fill.className = 'sb-copies-fill';
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      progWrap.appendChild(track);

      detailsContent.appendChild(progWrap);
    } else if (!upgradable) {
      const note = document.createElement('div');
      note.className = 'sb-det-meta';
      note.textContent = 'Utility spell — cannot be upgraded.';
      detailsContent.appendChild(note);
    } else {
      const note = document.createElement('div');
      note.className = 'sb-det-meta';
      note.textContent = `MAX LEVEL (${maxCardLevel})`;
      detailsContent.appendChild(note);
    }

    if (locked) {
      const lockNote = document.createElement('div');
      lockNote.className = 'sf-details-lock-note';
      lockNote.textContent = getLockedDetail(baseCard);
      detailsContent.appendChild(lockNote);
      return;
    }

    const actions = document.createElement('div');
    actions.className = 'sb-det-actions';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.id = 'detailsToggleBtn';
    if (inDeck) {
      toggleBtn.className = 'sf-btn sf-btn-ghost';
      toggleBtn.textContent = 'Remove';
    } else if (selectedIds.length >= DECK_SIZE) {
      toggleBtn.className = 'sf-btn sf-btn-secondary';
      toggleBtn.textContent = 'Swap into Deck';
    } else {
      toggleBtn.className = 'sf-btn sf-btn-secondary';
      toggleBtn.textContent = 'Add to Deck';
    }
    toggleBtn.addEventListener('click', () => toggleCardInDeck(baseCard.id));
    actions.appendChild(toggleBtn);

    const upgBtn = document.createElement('button');
    upgBtn.type = 'button';
    upgBtn.className = 'sf-btn sf-btn-primary';
    if (!upgradable) {
      upgBtn.disabled = true;
      upgBtn.textContent = 'Maxed';
    } else if (prog.level >= maxCardLevel) {
      upgBtn.disabled = true;
      upgBtn.textContent = 'MAX LV';
    } else {
      const nextCost = upgradeCosts[prog.level + 1];
      upgBtn.disabled = !canUpgradeNow(baseCard) || upgrading;
      upgBtn.textContent = `Upgrade (${nextCost.gold}g)`;
      upgBtn.addEventListener('click', () => openUpgradeModal(baseCard.id));
    }
    actions.appendChild(upgBtn);

    detailsContent.appendChild(actions);
  }

  function renderSlots() {
    slotsEl.innerHTML = '';
    for (let i = 0; i < DECK_SIZE; i++) {
      const id = selectedIds[i];
      const slot = document.createElement('div');
      slot.className = id ? 'sb-deck-slot is-filled' : 'sb-deck-slot is-empty';
      if (pendingSwapCardId !== null) slot.classList.add('is-swap-target');

      if (id && cardById.has(id)) {
        const leveled = getLeveledCard(cardById.get(id));
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sb-deck-slot-btn';
        btn.dataset.slotIndex = String(i);
        btn.dataset.cardId = String(leveled.id);
        btn.setAttribute(
          'aria-label',
          pendingSwapCardId !== null
            ? `Swap out ${leveled.name}`
            : `Inspect ${leveled.name} level ${leveled.level}`
        );
        btn.appendChild(buildCard(leveled, 'sf-card--deck-slot is-playable'));
        btn.addEventListener('click', () => handleSlotClick(i));
        slot.appendChild(btn);
      } else {
        const label = document.createElement('span');
        label.textContent = String(i + 1);
        slot.appendChild(label);
      }

      slotsEl.appendChild(slot);
    }

    const dirty = isDirty();
    countEl.textContent = `${selectedIds.length}/${DECK_SIZE}`;
    avgManaEl.textContent = computeAverageMana();
    if (goldEl) goldEl.textContent = String(currentGold);
    cardIdsInput.value = selectedIds.join(',');
    saveBtn.disabled = saving || selectedIds.length !== DECK_SIZE;
    saveBtn.classList.toggle('is-dirty', dirty);
    if (unsavedBadge) unsavedBadge.classList.toggle('hidden', !dirty);

    renderAnalytics();
  }

  function getFilteredSortedCards() {
    const q = searchQuery.trim().toLowerCase();
    const list = allCards.filter((card) => {
      if (activeElement !== 'ALL' && card.element !== activeElement) return false;
      if (q && !card.name.toLowerCase().includes(q)) return false;
      if (onlyOwned && !isOwned(card)) return false;
      if (onlyUpgradable && !canUpgradeNow(card)) return false;
      return true;
    });

    if (sortMode === 'COST_ASC') {
      list.sort((a, b) => a.manaCost - b.manaCost || a.id - b.id);
    } else if (sortMode === 'COST_DESC') {
      list.sort((a, b) => b.manaCost - a.manaCost || a.id - b.id);
    } else if (sortMode === 'LEVEL_DESC') {
      list.sort((a, b) => getProgress(b.id).level - getProgress(a.id).level || a.manaCost - b.manaCost || a.id - b.id);
    } else if (sortMode === 'NAME_ASC') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }

  function renderPool() {
    poolEl.innerHTML = '';
    const selectedSet = new Set(selectedIds);
    const filtered = getFilteredSortedCards();

    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'sb-empty-pool';
      empty.textContent = 'No cards match your current filters.';
      poolEl.appendChild(empty);
    } else {
      for (const baseCard of filtered) {
        const locked = !isOwned(baseCard);
        const selected = selectedSet.has(baseCard.id);
        const card = getLeveledCard(baseCard);

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'sb-pool-tile';
        if (inspectedCardId === baseCard.id) tile.classList.add('is-inspected');
        tile.dataset.cardId = String(card.id);
        tile.dataset.element = card.element;
        tile.setAttribute(
          'aria-label',
          locked
            ? `${card.name}, locked, ${getLockedLabel(baseCard)}`
            : `${card.name}, level ${card.level}${selected ? ', in deck' : ''}`
        );

        tile.appendChild(buildCard(card, `${locked ? 'is-unplayable' : 'is-playable'}${selected ? ' is-selected' : ''}`));

        if (canUpgradeNow(baseCard)) {
          const upDot = document.createElement('span');
          upDot.className = 'sb-tile-upg-dot';
          upDot.setAttribute('aria-label', 'Upgrade ready');
          upDot.textContent = '↑';
          tile.appendChild(upDot);
        }

        if (locked) {
          const badge = document.createElement('span');
          badge.className = 'sb-tile-badge is-lock';
          badge.textContent = getLockedLabel(baseCard);
          tile.appendChild(badge);
        } else if (selected) {
          const badge = document.createElement('span');
          badge.className = 'sb-tile-badge is-deck';
          badge.textContent = 'In Deck';
          tile.appendChild(badge);
        }

        tile.addEventListener('click', () => inspectCard(card.id));
        poolEl.appendChild(tile);
      }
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
        other.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      poolEl.scrollTop = 0;
      renderPool();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      poolEl.scrollTop = 0;
      renderPool();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      sortMode = sortSelect.value || 'DEFAULT';
      poolEl.scrollTop = 0;
      renderPool();
    });
  }

  if (filterOwnedBtn) {
    filterOwnedBtn.addEventListener('click', () => {
      onlyOwned = !onlyOwned;
      filterOwnedBtn.classList.toggle('is-active', onlyOwned);
      filterOwnedBtn.setAttribute('aria-pressed', onlyOwned ? 'true' : 'false');
      renderPool();
    });
  }

  if (filterUpgradableBtn) {
    filterUpgradableBtn.addEventListener('click', () => {
      onlyUpgradable = !onlyUpgradable;
      filterUpgradableBtn.classList.toggle('is-active', onlyUpgradable);
      filterUpgradableBtn.setAttribute('aria-pressed', onlyUpgradable ? 'true' : 'false');
      renderPool();
    });
  }

  if (cancelSwapBtn) cancelSwapBtn.addEventListener('click', cancelSwapMode);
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
      else if (leaveModalEl && !leaveModalEl.classList.contains('hidden')) {
        leaveModalEl.classList.add('hidden');
        pendingLeaveHref = null;
      } else if (pendingSwapCardId !== null) cancelSwapMode();
      else setSheetOpen(false);
    }
  });

  window.addEventListener('beforeunload', (e) => {
    if (isDirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  document.querySelectorAll('.sf-bottom-nav a').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (!isDirty()) return;
      const href = link.getAttribute('href');
      if (!href || href === '/deck') return;
      e.preventDefault();
      pendingLeaveHref = href;
      if (leaveModalEl) leaveModalEl.classList.remove('hidden');
    });
  });

  if (stayBtn) {
    stayBtn.addEventListener('click', () => {
      pendingLeaveHref = null;
      if (leaveModalEl) leaveModalEl.classList.add('hidden');
    });
  }
  if (discardLeaveBtn) {
    discardLeaveBtn.addEventListener('click', () => {
      savedIds = selectedIds.slice();
      const target = pendingLeaveHref || '/lobby';
      if (leaveModalEl) leaveModalEl.classList.add('hidden');
      window.location.href = target;
    });
  }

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
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ cardIds: selectedIds })
      });
      const result = await response.json().catch(() => ({ ok: false, error: 'Unexpected server response.' }));
      if (!response.ok || !result.ok) {
        setStatus(result.error || 'Could not save deck.', 'error');
        return;
      }
      savedIds = selectedIds.slice();
      if (typeof result.avgMana === 'number') {
        avgManaEl.textContent = result.avgMana.toFixed(1);
      }
      setStatus('Deck saved!', 'success');
      renderSlots();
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
