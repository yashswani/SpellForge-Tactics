(function () {
  const dataEl = document.getElementById('shopData');
  if (!dataEl) return;

  const data = JSON.parse(dataEl.textContent);
  let gold = Number(data.gold) || 0;
  const baseAvatar = data.avatar || {};
  const allEntries = [
    ...(Array.isArray(data.catalogItems) ? data.catalogItems : []),
    ...(Array.isArray(data.catalogCards) ? data.catalogCards : [])
  ];
  const resetAtMs = (Number(data.serverNow) || Date.now()) + (Number(data.resetInSeconds) || 0) * 1000;

  let activeCategory = 'ALL';
  let activeRarity = 'ALL';
  let hideOwned = false;
  let selectedEntry = allEntries.find((e) => e.isDeal && !e.owned) || allEntries[0] || null;
  let pendingEntry = null;
  let buying = false;

  const goldEl = document.getElementById('shopGoldValue');
  const timerEl = document.getElementById('shopResetTimer');
  const statusEl = document.getElementById('shopStatus');
  const dealsStripEl = document.getElementById('dailyDealsStrip');
  const gridEl = document.getElementById('marketGrid');

  const fittingMageEl = document.getElementById('fittingMage');
  const fittingCardEl = document.getElementById('fittingCard');
  const fittingBadgesEl = document.getElementById('fittingBadges');
  const fittingNameEl = document.getElementById('fittingName');
  const fittingMetaEl = document.getElementById('fittingMeta');
  const fittingRulesEl = document.getElementById('fittingRules');
  const fittingPriceRowEl = document.getElementById('fittingPriceRow');

  const desktopBuyBtn = document.getElementById('desktopBuyBtn');
  const mobileBuyBtn = document.getElementById('mobileBuyBtn');
  const stickyBuyName = document.getElementById('stickyBuyName');
  const stickyBuyPrice = document.getElementById('stickyBuyPrice');

  const hideOwnedToggle = document.getElementById('hideOwnedToggle');
  const tabs = Array.from(document.querySelectorAll('.mk-tab'));
  const rarityChips = Array.from(document.querySelectorAll('.mk-chip'));

  const modalEl = document.getElementById('shopConfirmModal');
  const modalTitleEl = document.getElementById('shopModalTitle');
  const modalDetailsEl = document.getElementById('shopModalDetails');
  const cancelBtn = document.getElementById('cancelShopBuyBtn');
  const confirmBtn = document.getElementById('confirmShopBuyBtn');

  function entryKey(entry) {
    return entry ? `${entry.type}:${entry.id}` : '';
  }

  function capitalize(text) {
    const s = String(text || '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  function formatCountdown(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
  }

  function setStatus(message, kind) {
    if (!statusEl) return;
    if (!message) {
      statusEl.textContent = '';
      statusEl.className = 'sf-deck-status mk-status hidden';
      return;
    }
    statusEl.textContent = message;
    statusEl.className = `sf-deck-status mk-status is-${kind}`;
  }

  function updateGold(nextGold) {
    gold = Number(nextGold) || 0;
    if (goldEl) goldEl.textContent = String(gold);
  }

  function getCardRules(card) {
    if (window.SpellForgeArenaEffects && typeof window.SpellForgeArenaEffects.getCardRulesText === 'function') {
      return window.SpellForgeArenaEffects.getCardRulesText(card);
    }
    return `${card.effectType} ${card.value}`;
  }

  function applyBuyButtonState(btn, entry) {
    if (!btn) return;
    btn.className = 'sf-btn sf-btn-primary mk-buy-btn';
    if (!entry) {
      btn.disabled = true;
      btn.textContent = 'Select Item';
      return;
    }
    if (entry.owned) {
      btn.disabled = true;
      btn.classList.add('is-owned');
      btn.textContent = 'Owned ✓';
      return;
    }
    if (entry.locked) {
      btn.disabled = true;
      btn.classList.add('is-locked');
      btn.textContent = `${entry.unlockTrophies} Sigils`;
      return;
    }
    if (gold < entry.price) {
      btn.disabled = false;
      btn.classList.add('is-short');
      btn.textContent = `Need ${entry.price - gold}g`;
      return;
    }
    btn.disabled = buying;
    btn.textContent = `Buy • ${entry.price}g`;
  }

  function renderFittingRoom() {
    if (!selectedEntry) {
      fittingNameEl.textContent = 'Select an item';
      fittingMetaEl.textContent = '';
      fittingBadgesEl.innerHTML = '';
      fittingRulesEl.hidden = true;
      fittingPriceRowEl.innerHTML = '';
      applyBuyButtonState(desktopBuyBtn, null);
      applyBuyButtonState(mobileBuyBtn, null);
      if (stickyBuyName) stickyBuyName.textContent = 'Select an item';
      if (stickyBuyPrice) stickyBuyPrice.textContent = '';
      return;
    }

    const e = selectedEntry;
    if (e.type === 'item') {
      fittingMageEl.hidden = false;
      fittingCardEl.hidden = true;
      if (window.SpellForgeAvatar && typeof window.SpellForgeAvatar.renderAvatarSvg === 'function') {
        const preview = Object.assign({}, baseAvatar, { [e.slot]: e.id });
        fittingMageEl.innerHTML = window.SpellForgeAvatar.renderAvatarSvg(preview, { facing: 'right' });
      }
      fittingMetaEl.textContent = `${capitalize(e.slot)} • ${e.source === 'shop' ? 'Market Exclusive' : 'Chest or Market'}`;
      fittingRulesEl.hidden = true;
    } else {
      fittingMageEl.hidden = true;
      fittingCardEl.hidden = false;
      fittingCardEl.innerHTML = '';
      if (window.SpellForgeArenaEffects && typeof window.SpellForgeArenaEffects.buildCardElement === 'function') {
        fittingCardEl.appendChild(window.SpellForgeArenaEffects.buildCardElement(e, 'sf-card--market'));
      }
      fittingMetaEl.textContent = `${capitalize(e.element.toLowerCase())} • ${e.manaCost} Mana • Tier ${e.unlockTrophies}`;
      fittingRulesEl.textContent = e.locked
        ? `Locked — need ${e.sigilsNeeded} more Sigils. ${getCardRules(e)}`
        : getCardRules(e);
      fittingRulesEl.hidden = false;
    }

    fittingBadgesEl.innerHTML = '';
    const rarity = document.createElement('span');
    rarity.className = `sf-item-rarity is-${e.rarity}`;
    rarity.textContent = capitalize(e.rarity);
    fittingBadgesEl.appendChild(rarity);

    if (e.isDeal) {
      const deal = document.createElement('span');
      deal.className = 'mk-deal-pill';
      deal.textContent = '-20% DEAL';
      fittingBadgesEl.appendChild(deal);
    }

    fittingNameEl.textContent = e.name;

    fittingPriceRowEl.innerHTML = '';
    if (e.owned) {
      const owned = document.createElement('span');
      owned.className = 'mk-price-main';
      owned.style.color = '#86efac';
      owned.textContent = 'Already owned';
      fittingPriceRowEl.appendChild(owned);
    } else {
      const priceEl = document.createElement('span');
      priceEl.className = 'mk-price-main';
      priceEl.textContent = `${e.price} Gold`;
      fittingPriceRowEl.appendChild(priceEl);
      if (e.isDeal && e.basePrice > e.price) {
        const strike = document.createElement('span');
        strike.className = 'mk-price-strike';
        strike.textContent = `${e.basePrice}`;
        fittingPriceRowEl.appendChild(strike);
      }
    }

    applyBuyButtonState(desktopBuyBtn, e);
    applyBuyButtonState(mobileBuyBtn, e);
    if (stickyBuyName) stickyBuyName.textContent = e.name;
    if (stickyBuyPrice) {
      stickyBuyPrice.textContent = e.owned
        ? 'Owned'
        : (e.locked ? `Unlocks at ${e.unlockTrophies} Sigils` : `${e.price} Gold${e.isDeal ? ' (-20%)' : ''}`);
    }
  }

  function renderDealsStrip() {
    if (!dealsStripEl) return;
    dealsStripEl.innerHTML = '';
    const deals = allEntries.filter((e) => e.isDeal);
    if (deals.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'mk-deals-timer';
      empty.textContent = 'No discounted deals left today.';
      dealsStripEl.appendChild(empty);
      return;
    }

    for (const deal of deals) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'mk-deal-chip' + (selectedEntry && entryKey(selectedEntry) === entryKey(deal) ? ' is-selected' : '');

      const name = document.createElement('span');
      name.textContent = deal.name;
      chip.appendChild(name);

      const price = document.createElement('span');
      price.className = 'mk-deal-chip-price';
      price.textContent = deal.owned ? '✓' : `${deal.price}g`;
      chip.appendChild(price);

      chip.addEventListener('click', () => {
        selectedEntry = deal;
        renderFittingRoom();
        renderDealsStrip();
        renderGrid();
      });

      dealsStripEl.appendChild(chip);
    }
  }

  function matchesFilters(entry) {
    if (activeCategory === 'DEALS' && !entry.isDeal) return false;
    if (activeCategory === 'card' && entry.type !== 'card') return false;
    if (activeCategory !== 'ALL' && activeCategory !== 'DEALS' && activeCategory !== 'card') {
      if (entry.type !== 'item' || entry.slot !== activeCategory) return false;
    }
    if (activeRarity !== 'ALL' && entry.rarity !== activeRarity) return false;
    if (hideOwned && entry.owned) return false;
    return true;
  }

  function renderTileArt(entry) {
    const art = document.createElement('div');
    art.className = 'mk-tile-art';
    if (entry.type === 'item') {
      if (window.SpellForgeAvatar && typeof window.SpellForgeAvatar.renderAvatarSvg === 'function') {
        const preview = Object.assign({}, baseAvatar, { [entry.slot]: entry.id });
        art.innerHTML = window.SpellForgeAvatar.renderAvatarSvg(preview, { facing: 'right' });
      }
    } else if (window.SpellForgeCardArt && typeof window.SpellForgeCardArt.getCardArtSvg === 'function') {
      art.innerHTML = window.SpellForgeCardArt.getCardArtSvg(entry);
    }
    return art;
  }

  function renderGrid() {
    if (!gridEl) return;
    gridEl.innerHTML = '';

    const filtered = allEntries
      .filter(matchesFilters)
      .sort((a, b) => Number(b.isDeal) - Number(a.isDeal) || Number(a.owned) - Number(b.owned) || Number(a.locked) - Number(b.locked));

    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'mk-empty';
      empty.textContent = 'No items match your current filters.';
      gridEl.appendChild(empty);
      return;
    }

    for (const entry of filtered) {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.role = 'listitem';
      const selected = selectedEntry && entryKey(selectedEntry) === entryKey(entry);
      tile.className = `mk-tile is-${entry.rarity}${selected ? ' is-selected' : ''}${entry.locked ? ' is-locked' : ''}`;
      tile.setAttribute('aria-pressed', selected ? 'true' : 'false');
      tile.dataset.key = entryKey(entry);

      if (entry.isDeal) {
        const dealTag = document.createElement('span');
        dealTag.className = 'mk-tile-badge-tl';
        dealTag.textContent = '-20%';
        tile.appendChild(dealTag);
      }

      if (entry.owned) {
        const tick = document.createElement('span');
        tick.className = 'mk-tile-tick';
        tick.setAttribute('aria-label', 'Owned');
        tick.textContent = '✓';
        tile.appendChild(tick);
      } else if (entry.locked) {
        const lock = document.createElement('span');
        lock.className = 'mk-tile-lock';
        lock.textContent = `${entry.unlockTrophies}`;
        tile.appendChild(lock);
      }

      tile.appendChild(renderTileArt(entry));

      const name = document.createElement('span');
      name.className = 'mk-tile-name';
      name.textContent = entry.name;
      tile.appendChild(name);

      const price = document.createElement('span');
      price.className = `mk-tile-price${entry.locked ? ' is-locked' : ''}`;
      price.textContent = entry.owned
        ? 'Owned'
        : (entry.locked ? `${entry.unlockTrophies} Sigils` : `${entry.price}g`);
      tile.appendChild(price);

      tile.addEventListener('click', () => {
        selectedEntry = entry;
        setStatus('', 'info');
        renderFittingRoom();
        renderDealsStrip();
        renderGrid();
      });

      gridEl.appendChild(tile);
    }
  }

  function openConfirm() {
    if (buying || !selectedEntry || selectedEntry.owned || selectedEntry.locked) return;
    pendingEntry = selectedEntry;
    modalTitleEl.textContent = pendingEntry.type === 'item' ? 'Buy Avatar Item' : 'Buy Spell Card';
    const remaining = gold - pendingEntry.price;
    if (remaining < 0) {
      modalDetailsEl.textContent = `${pendingEntry.name} costs ${pendingEntry.price} gold, but you only have ${gold} gold.`;
      confirmBtn.disabled = true;
    } else {
      const dealNote = pendingEntry.isDeal ? ' (Daily Deal -20%)' : '';
      modalDetailsEl.textContent = `Spend ${pendingEntry.price} gold${dealNote} to unlock ${pendingEntry.name}? (${remaining} gold left)`;
      confirmBtn.disabled = false;
    }
    modalEl.classList.remove('hidden');
  }

  function closeConfirm() {
    if (buying || !modalEl) return;
    pendingEntry = null;
    modalEl.classList.add('hidden');
  }

  async function confirmPurchase() {
    if (buying || !pendingEntry) return;
    buying = true;
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Buying...';
    setStatus('', 'info');

    try {
      const res = await fetch('/shop/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ type: pendingEntry.type, id: pendingEntry.id })
      });
      const json = await res.json().catch(() => ({ ok: false, error: 'Purchase failed.' }));
      if (!res.ok || !json.ok) {
        setStatus(json.error || 'Could not complete purchase.', 'error');
        return;
      }

      updateGold(json.gold);
      pendingEntry.owned = true;
      setStatus(`Unlocked ${pendingEntry.name}!`, 'success');
      renderFittingRoom();
      renderDealsStrip();
      renderGrid();
    } catch (err) {
      setStatus('Network error completing purchase.', 'error');
    } finally {
      buying = false;
      confirmBtn.disabled = false;
      confirmBtn.textContent = 'Confirm Buy';
      pendingEntry = null;
      if (modalEl) modalEl.classList.add('hidden');
    }
  }

  function tickReset() {
    if (!timerEl) return;
    const rem = Math.max(0, Math.ceil((resetAtMs - Date.now()) / 1000));
    timerEl.textContent = rem > 0 ? `Resets in ${formatCountdown(rem)}` : 'Resetting soon — refresh';
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activeCategory = tab.dataset.category || 'ALL';
      tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      renderGrid();
    });
  });

  rarityChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      activeRarity = chip.dataset.rarity || 'ALL';
      rarityChips.forEach((c) => {
        const active = c === chip;
        c.classList.toggle('is-active', active);
        c.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderGrid();
    });
  });

  if (hideOwnedToggle) {
    hideOwnedToggle.addEventListener('change', () => {
      hideOwned = Boolean(hideOwnedToggle.checked);
      renderGrid();
    });
  }

  if (desktopBuyBtn) desktopBuyBtn.addEventListener('click', openConfirm);
  if (mobileBuyBtn) mobileBuyBtn.addEventListener('click', openConfirm);
  if (cancelBtn) cancelBtn.addEventListener('click', closeConfirm);
  if (confirmBtn) confirmBtn.addEventListener('click', confirmPurchase);
  if (modalEl) {
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeConfirm();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalEl && !modalEl.classList.contains('hidden')) {
      closeConfirm();
    }
  });

  renderFittingRoom();
  renderDealsStrip();
  renderGrid();
  tickReset();
  setInterval(tickReset, 1000);
})();
