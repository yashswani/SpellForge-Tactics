(function () {
  const dataEl = document.getElementById('shopData');
  if (!dataEl) return;

  const data = JSON.parse(dataEl.textContent);
  let gold = Number(data.gold) || 0;
  const baseAvatar = data.avatar || {};
  const itemOffers = Array.isArray(data.itemOffers) ? data.itemOffers : [];
  const cardOffers = Array.isArray(data.cardOffers) ? data.cardOffers : [];
  const resetAtMs = (Number(data.serverNow) || Date.now()) + (Number(data.resetInSeconds) || 0) * 1000;

  let pendingOffer = null;
  let buying = false;
  let activeCategory = 'ALL';

  const goldEl = document.getElementById('shopGoldValue');
  const timerEl = document.getElementById('shopResetTimer');
  const statusEl = document.getElementById('shopStatus');
  const itemsSection = document.getElementById('shopItemsSection');
  const cardsSection = document.getElementById('shopCardsSection');
  const itemGrid = document.getElementById('shopItemGrid');
  const cardGrid = document.getElementById('shopCardGrid');
  const tabs = Array.from(document.querySelectorAll('.sf-shop-tabs .sf-filter-btn'));

  const modalEl = document.getElementById('shopConfirmModal');
  const modalTitleEl = document.getElementById('shopModalTitle');
  const modalDetailsEl = document.getElementById('shopModalDetails');
  const cancelBtn = document.getElementById('cancelShopBuyBtn');
  const confirmBtn = document.getElementById('confirmShopBuyBtn');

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
      statusEl.className = 'sf-deck-status hidden';
      return;
    }
    statusEl.textContent = message;
    statusEl.className = `sf-deck-status is-${kind}`;
  }

  function capitalize(text) {
    const s = String(text || '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  function updateGoldDisplay(nextGold) {
    gold = Number(nextGold) || 0;
    if (goldEl) goldEl.textContent = String(gold);
  }

  function buildPriceButton(offer) {
    if (offer.owned) {
      const badge = document.createElement('span');
      badge.className = 'sf-shop-owned';
      badge.textContent = 'Owned';
      return badge;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sf-btn sf-btn-primary sf-shop-buy-btn';
    btn.dataset.type = offer.type;
    btn.dataset.id = String(offer.id);
    if (gold < offer.price) {
      btn.classList.add('is-unaffordable');
    }
    btn.textContent = `${offer.price} Gold`;
    btn.addEventListener('click', () => openConfirmModal(offer));
    return btn;
  }

  function renderItems() {
    if (!itemGrid) return;
    if (itemsSection) {
      itemsSection.hidden = activeCategory === 'card';
    }
    if (activeCategory === 'card') return;

    itemGrid.innerHTML = '';
    const filtered = activeCategory === 'ALL'
      ? itemOffers
      : itemOffers.filter((offer) => offer.slot === activeCategory);

    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'sf-shop-empty';
      empty.textContent = activeCategory === 'ALL'
        ? (data.emptyItemsReason || 'No avatar items available today.')
        : `No ${activeCategory} offers available today. Check back after the daily reset.`;
      itemGrid.appendChild(empty);
      return;
    }

    for (const offer of filtered) {
      const card = document.createElement('article');
      card.className = `sf-shop-card is-item is-${offer.rarity}${offer.owned ? ' is-owned' : ''}`;

      const badges = document.createElement('div');
      badges.className = 'sf-shop-badges';
      const rarity = document.createElement('span');
      rarity.className = `sf-item-rarity is-${offer.rarity}`;
      rarity.textContent = capitalize(offer.rarity);
      badges.appendChild(rarity);

      if (offer.source === 'shop') {
        const srcTag = document.createElement('span');
        srcTag.className = 'sf-shop-source-tag';
        srcTag.textContent = 'Shop';
        badges.appendChild(srcTag);
      }
      card.appendChild(badges);

      const art = document.createElement('div');
      art.className = 'sf-shop-item-mage';
      if (window.SpellForgeAvatar && typeof window.SpellForgeAvatar.renderAvatarSvg === 'function') {
        const preview = Object.assign({}, baseAvatar, { [offer.slot]: offer.id });
        art.innerHTML = window.SpellForgeAvatar.renderAvatarSvg(preview, { facing: 'right' });
      }
      card.appendChild(art);

      const name = document.createElement('h3');
      name.className = 'sf-shop-offer-name';
      name.textContent = offer.name;
      card.appendChild(name);

      const meta = document.createElement('span');
      meta.className = 'sf-shop-offer-meta';
      meta.textContent = capitalize(offer.slot);
      card.appendChild(meta);

      card.appendChild(buildPriceButton(offer));
      itemGrid.appendChild(card);
    }
  }

  function renderCards() {
    if (!cardGrid) return;
    const showCards = activeCategory === 'ALL' || activeCategory === 'card';
    if (cardsSection) {
      cardsSection.hidden = !showCards;
    }
    if (!showCards) return;

    cardGrid.innerHTML = '';
    if (cardOffers.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'sf-shop-empty';
      empty.textContent = data.emptyCardsReason || 'No card offers available today.';
      cardGrid.appendChild(empty);
      return;
    }

    for (const offer of cardOffers) {
      const wrap = document.createElement('article');
      wrap.className = `sf-shop-card is-spell${offer.owned ? ' is-owned' : ''}`;

      const cardStage = document.createElement('div');
      cardStage.className = 'sf-shop-spell-art';
      if (window.SpellForgeArenaEffects && typeof window.SpellForgeArenaEffects.buildCardElement === 'function') {
        cardStage.appendChild(window.SpellForgeArenaEffects.buildCardElement(offer, 'sf-card--shop'));
      }
      wrap.appendChild(cardStage);

      const name = document.createElement('h3');
      name.className = 'sf-shop-offer-name';
      name.textContent = offer.name;
      wrap.appendChild(name);

      const meta = document.createElement('span');
      meta.className = 'sf-shop-offer-meta';
      meta.textContent = `${capitalize(offer.element.toLowerCase())} • Tier ${offer.unlockTrophies}`;
      wrap.appendChild(meta);

      wrap.appendChild(buildPriceButton(offer));
      cardGrid.appendChild(wrap);
    }
  }

  function openConfirmModal(offer) {
    if (buying || !modalEl) return;
    pendingOffer = offer;
    modalTitleEl.textContent = offer.type === 'item' ? 'Buy Avatar Item' : 'Buy Spell Card';
    const remaining = gold - offer.price;
    if (remaining < 0) {
      modalDetailsEl.textContent = `${offer.name} costs ${offer.price} gold, but you only have ${gold} gold.`;
      confirmBtn.disabled = true;
    } else {
      modalDetailsEl.textContent = `Spend ${offer.price} gold to unlock ${offer.name}? (${remaining} gold left)`;
      confirmBtn.disabled = false;
    }
    modalEl.classList.remove('hidden');
  }

  function closeConfirmModal() {
    if (buying || !modalEl) return;
    pendingOffer = null;
    modalEl.classList.add('hidden');
  }

  async function confirmPurchase() {
    if (buying || !pendingOffer) return;
    buying = true;
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Buying...';
    setStatus('', 'info');

    try {
      const res = await fetch('/shop/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ type: pendingOffer.type, id: pendingOffer.id })
      });
      const json = await res.json().catch(() => ({ ok: false, error: 'Purchase failed.' }));
      if (!res.ok || !json.ok) {
        setStatus(json.error || 'Could not complete purchase.', 'error');
        return;
      }

      updateGoldDisplay(json.gold);
      pendingOffer.owned = true;
      setStatus(`Unlocked ${pendingOffer.name}!`, 'success');
      renderItems();
      renderCards();
    } catch (err) {
      setStatus('Network error completing purchase.', 'error');
    } finally {
      buying = false;
      confirmBtn.disabled = false;
      confirmBtn.textContent = 'Confirm Buy';
      pendingOffer = null;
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
      renderItems();
      renderCards();
    });
  });

  if (cancelBtn) cancelBtn.addEventListener('click', closeConfirmModal);
  if (confirmBtn) confirmBtn.addEventListener('click', confirmPurchase);
  if (modalEl) {
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeConfirmModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalEl && !modalEl.classList.contains('hidden')) {
      closeConfirmModal();
    }
  });

  renderItems();
  renderCards();
  tickReset();
  setInterval(tickReset, 1000);
})();
