(function () {
  const dataEl = document.getElementById('chestData');
  const gridEl = document.getElementById('chestGrid');
  if (!dataEl || !gridEl) return;

  const CHEST_SLOTS = 4;
  const payload = JSON.parse(dataEl.textContent);
  const chestCatalog = Array.isArray(payload.chestCatalog) ? payload.chestCatalog : [];
  const catalogByType = new Map(chestCatalog.map((c) => [c.type, c]));

  const CHEST_GLOW = {
    WOODEN: 'rgba(217, 119, 6, 0.3)',
    SILVER: 'rgba(148, 163, 184, 0.42)',
    GOLDEN: 'rgba(250, 204, 21, 0.5)',
    MAGIC: 'rgba(192, 132, 252, 0.6)'
  };

  let chests = Array.isArray(payload.chests) ? payload.chests.slice() : [];
  let serverOffsetMs = (Number(payload.serverNow) || Date.now()) - Date.now();
  let busy = false;

  const goldEl = document.getElementById('lobbyGoldValue');
  const modalEl = document.getElementById('chestModal');
  const modalTitleEl = document.getElementById('chestModalTitle');
  const modalBodyEl = document.getElementById('chestModalBody');
  const modalCloseBtn = document.getElementById('chestModalCloseBtn');
  const statusEl = document.getElementById('chestStatus');

  const infoBtn = document.getElementById('chestsInfoBtn');
  const galleryModal = document.getElementById('chestGalleryModal');
  const galleryGrid = document.getElementById('chestGalleryGrid');
  const galleryCloseBtn = document.getElementById('chestGalleryCloseBtn');

  function getServerNow() {
    return Date.now() + serverOffsetMs;
  }

  function formatDuration(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  }

  function formatRemaining(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    if (m > 0) return `${m}m ${String(sec).padStart(2, '0')}s`;
    return `${sec}s`;
  }

  function shortName(type) {
    const entry = catalogByType.get(type);
    if (entry && entry.name) return entry.name.replace(/\s*Chest$/i, '');
    return type.charAt(0) + type.slice(1).toLowerCase();
  }

  function getChestSvg(type) {
    if (type === 'SILVER') {
      return (
        '<svg class="sf-chest-svg" viewBox="0 0 64 52" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<rect x="7" y="21" width="50" height="26" rx="4" fill="#475569" stroke="#e2e8f0" stroke-width="2.4"/>' +
          '<path d="M7 22 Q32 5 57 22 Z" fill="#64748b" stroke="#f1f5f9" stroke-width="2.4"/>' +
          '<rect x="17" y="18" width="5" height="29" fill="#cbd5e1"/>' +
          '<rect x="42" y="18" width="5" height="29" fill="#cbd5e1"/>' +
          '<circle cx="11" cy="27" r="1.6" fill="#f8fafc"/><circle cx="53" cy="27" r="1.6" fill="#f8fafc"/>' +
          '<circle cx="11" cy="41" r="1.6" fill="#f8fafc"/><circle cx="53" cy="41" r="1.6" fill="#f8fafc"/>' +
          '<polygon points="32,16 39,25 32,34 25,25" fill="#38bdf8" stroke="#0f172a" stroke-width="2"/>' +
          '<polygon points="32,20 35,25 32,29 29,25" fill="#e0f2fe"/>' +
        '</svg>'
      );
    }
    if (type === 'GOLDEN') {
      return (
        '<svg class="sf-chest-svg" viewBox="0 0 64 52" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<path d="M4 22 L12 12 L18 22 Z" fill="#fde047" stroke="#92400e" stroke-width="1.5"/>' +
          '<path d="M60 22 L52 12 L46 22 Z" fill="#fde047" stroke="#92400e" stroke-width="1.5"/>' +
          '<rect x="8" y="21" width="48" height="26" rx="4" fill="#d97706" stroke="#fef08a" stroke-width="2.4"/>' +
          '<path d="M8 22 Q32 4 56 22 Z" fill="#f59e0b" stroke="#fef08a" stroke-width="2.4"/>' +
          '<path d="M24 12 L28 6 L32 11 L36 6 L40 12 Z" fill="#fde047" stroke="#92400e" stroke-width="1.4"/>' +
          '<rect x="16" y="19" width="6" height="28" fill="#fde047" opacity="0.88"/>' +
          '<rect x="42" y="19" width="6" height="28" fill="#fde047" opacity="0.88"/>' +
          '<rect x="26" y="19" width="12" height="14" rx="3" fill="#fef08a" stroke="#78350f" stroke-width="2"/>' +
          '<circle cx="32" cy="26" r="3.6" fill="#e11d48"/>' +
        '</svg>'
      );
    }
    if (type === 'MAGIC') {
      return (
        '<svg class="sf-chest-svg" viewBox="0 0 64 52" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<circle cx="10" cy="11" r="2.2" fill="#67e8f9"/><circle cx="54" cy="12" r="2.4" fill="#f472b6"/><circle cx="32" cy="4" r="2.5" fill="#fde047"/>' +
          '<polygon points="8,24 14,10 22,22" fill="#a855f7" stroke="#f5d0fe" stroke-width="1.4"/>' +
          '<polygon points="56,24 50,10 42,22" fill="#a855f7" stroke="#f5d0fe" stroke-width="1.4"/>' +
          '<rect x="9" y="21" width="46" height="26" rx="5" fill="#581c87" stroke="#e9d5ff" stroke-width="2.4"/>' +
          '<path d="M9 22 Q32 4 55 22 Z" fill="#7e22ce" stroke="#f5d0fe" stroke-width="2.4"/>' +
          '<path d="M18 35 H24 M40 35 H46" stroke="#67e8f9" stroke-width="2.2" stroke-linecap="round"/>' +
          '<circle cx="32" cy="25" r="8.5" fill="#0f172a" stroke="#e9d5ff" stroke-width="2"/>' +
          '<polygon points="32,18 37,25 32,32 27,25" fill="#38bdf8"/>' +
          '<circle cx="32" cy="25" r="2.6" fill="#ffffff"/>' +
        '</svg>'
      );
    }
    return (
      '<svg class="sf-chest-svg" viewBox="0 0 64 52" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<rect x="8" y="22" width="48" height="25" rx="3" fill="#8b5a2b" stroke="#5c3a1a" stroke-width="2.2"/>' +
        '<path d="M8 23 Q32 7 56 23 Z" fill="#a16a38" stroke="#5c3a1a" stroke-width="2.2"/>' +
        '<line x1="8" y1="31" x2="56" y2="31" stroke="#5c3a1a" stroke-width="1.8" opacity="0.7"/>' +
        '<line x1="8" y1="39" x2="56" y2="39" stroke="#5c3a1a" stroke-width="1.8" opacity="0.7"/>' +
        '<rect x="17" y="19" width="5" height="28" fill="#64748b" stroke="#334155" stroke-width="1"/>' +
        '<rect x="42" y="19" width="5" height="28" fill="#64748b" stroke="#334155" stroke-width="1"/>' +
        '<rect x="26" y="20" width="12" height="12" rx="2" fill="#f59e0b" stroke="#451a03" stroke-width="2"/>' +
        '<circle cx="32" cy="26" r="2.2" fill="#451a03"/>' +
      '</svg>'
    );
  }

  function setStatus(message) {
    if (!statusEl) return;
    if (!message) {
      statusEl.textContent = '';
      statusEl.hidden = true;
      return;
    }
    statusEl.textContent = message;
    statusEl.hidden = false;
  }

  function getNewCardArtSvg(element) {
    if (element === 'FIRE') {
      return '<svg viewBox="0 0 80 60" aria-hidden="true"><rect width="80" height="60" rx="6" fill="#2d110d"/><path d="M40 8 Q58 26 52 44 Q46 54 40 54 Q34 54 28 44 Q22 26 40 8 Z" fill="#ff5722"/><path d="M40 24 Q48 34 45 45 Q42 50 40 50 Q38 50 35 45 Q32 34 40 24 Z" fill="#fde047"/></svg>';
    }
    if (element === 'WATER') {
      return '<svg viewBox="0 0 80 60" aria-hidden="true"><rect width="80" height="60" rx="6" fill="#0b2436"/><path d="M40 10 Q58 32 54 44 A14 14 0 0 1 26 44 Q22 32 40 10 Z" fill="#00d2ff"/><path d="M35 38 Q36 45 42 47" stroke="#e0f2fe" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';
    }
    if (element === 'EARTH') {
      return '<svg viewBox="0 0 80 60" aria-hidden="true"><rect width="80" height="60" rx="6" fill="#13261a"/><polygon points="40,10 60,26 54,50 26,50 20,26" fill="#4ade80"/><polygon points="40,18 51,28 47,44 33,44 29,28" fill="#dcfce7" opacity="0.6"/></svg>';
    }
    return '<svg viewBox="0 0 80 60" aria-hidden="true"><rect width="80" height="60" rx="6" fill="#1f1436"/><path d="M16 32 Q40 10 64 26" stroke="#c084fc" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M22 44 Q42 26 60 40" stroke="#f5f3ff" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg>';
  }

  let avatarScriptPromise = null;

  function ensureAvatarScript() {
    if (window.SpellForgeAvatar && typeof window.SpellForgeAvatar.renderAvatarSvg === 'function') {
      return Promise.resolve(window.SpellForgeAvatar);
    }
    if (avatarScriptPromise) return avatarScriptPromise;
    avatarScriptPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = '/js/avatar.js';
      script.onload = () => resolve(window.SpellForgeAvatar || null);
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    });
    return avatarScriptPromise;
  }

  function formatSlotLabel(slot) {
    if (!slot) return '';
    return slot.charAt(0).toUpperCase() + slot.slice(1);
  }

  function showRewardsModal(chestName, rewards, baseAvatar) {
    if (!modalEl) return;
    modalTitleEl.textContent = chestName;
    modalBodyEl.innerHTML = '';

    if (rewards.newItem) {
      const ni = rewards.newItem;
      const rarity = String(ni.rarity || 'common').toLowerCase();
      const box = document.createElement('div');
      box.className = `sf-new-item-reveal is-${rarity}`;

      const badge = document.createElement('div');
      badge.className = 'sf-new-item-badge';
      badge.textContent = `NEW ${rarity.toUpperCase()} ITEM!`;
      box.appendChild(badge);

      const mageStage = document.createElement('div');
      mageStage.className = 'sf-new-item-mage';
      box.appendChild(mageStage);

      const previewAvatar = Object.assign({}, baseAvatar || {});
      if (ni.slot && ni.itemId) {
        previewAvatar[ni.slot] = ni.itemId;
      }

      if (window.SpellForgeAvatar && typeof window.SpellForgeAvatar.renderAvatarSvg === 'function') {
        mageStage.innerHTML = window.SpellForgeAvatar.renderAvatarSvg(previewAvatar, { facing: 'right' });
      } else {
        ensureAvatarScript().then((av) => {
          if (av && typeof av.renderAvatarSvg === 'function') {
            mageStage.innerHTML = av.renderAvatarSvg(previewAvatar, { facing: 'right' });
          }
        });
      }

      const title = document.createElement('div');
      title.className = 'sf-new-item-name';
      title.textContent = ni.name;
      box.appendChild(title);

      const meta = document.createElement('div');
      meta.className = 'sf-new-item-meta';
      meta.textContent = `${formatSlotLabel(ni.slot)} • ${rarity.charAt(0).toUpperCase() + rarity.slice(1)}`;
      box.appendChild(meta);

      modalBodyEl.appendChild(box);
    }

    if (rewards.newCard) {
      const nc = rewards.newCard;
      const box = document.createElement('div');
      box.className = `sf-new-card-reveal is-${String(nc.element || 'AIR').toLowerCase()}`;
      const badge = document.createElement('div');
      badge.className = 'sf-new-card-badge';
      badge.textContent = 'NEW CARD UNLOCKED!';
      box.appendChild(badge);

      const art = document.createElement('div');
      art.className = 'sf-new-card-art';
      art.innerHTML = getNewCardArtSvg(nc.element);
      box.appendChild(art);

      const title = document.createElement('div');
      title.className = 'sf-new-card-name';
      title.textContent = `${nc.name} (${nc.manaCost} Mana)`;
      box.appendChild(title);

      const meta = document.createElement('div');
      meta.className = 'sf-new-card-meta';
      meta.textContent = `${nc.element} • ${nc.effectType} ${nc.value}`;
      box.appendChild(meta);

      modalBodyEl.appendChild(box);
    }

    const goldLine = document.createElement('div');
    goldLine.className = 'sf-reward-gold';
    goldLine.textContent = `+${rewards.gold} Gold`;
    modalBodyEl.appendChild(goldLine);

    if (Array.isArray(rewards.cardCopies)) {
      for (const entry of rewards.cardCopies) {
        const row = document.createElement('div');
        row.className = 'sf-reward-card';
        row.textContent = `${entry.name}: +${entry.copies} copies`;
        modalBodyEl.appendChild(row);
      }
    }

    modalEl.classList.remove('hidden');
  }

  function closeModal() {
    if (modalEl) modalEl.classList.add('hidden');
  }

  function renderGallery() {
    if (!galleryGrid) return;
    galleryGrid.innerHTML = '';
    for (const c of chestCatalog) {
      const card = document.createElement('article');
      card.className = `lb-gallery-card is-${c.type.toLowerCase()}`;

      const icon = document.createElement('div');
      icon.className = 'lb-gallery-icon';
      icon.innerHTML = getChestSvg(c.type);
      card.appendChild(icon);

      const name = document.createElement('h3');
      name.className = 'lb-gallery-name';
      name.textContent = c.name;
      card.appendChild(name);

      const stats = [
        `Drop: ${Math.round(c.weight * 100)}%`,
        `Unlock: ${formatDuration(c.unlockSeconds)}`,
        `Gold: ${c.goldMin}–${c.goldMax}`,
        `Copies: ${c.totalCopies}`,
        `New card: ${Math.round(c.newCardChance * 100)}%`,
        `Item: ${Math.round(c.itemChance * 100)}% (${c.itemRarities.join('/')})`
      ];
      for (const text of stats) {
        const line = document.createElement('div');
        line.className = 'lb-gallery-stat';
        line.textContent = text;
        card.appendChild(line);
      }

      galleryGrid.appendChild(card);
    }
  }

  function openGallery() {
    if (!galleryModal) return;
    renderGallery();
    galleryModal.classList.remove('hidden');
  }

  function closeGallery() {
    if (galleryModal) galleryModal.classList.add('hidden');
  }

  async function startUnlock(chestId) {
    if (busy) return;
    busy = true;
    setStatus('');
    try {
      const res = await fetch('/chests/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ chestId })
      });
      const json = await res.json().catch(() => ({ ok: false, error: 'Failed to start chest.' }));
      if (!res.ok || !json.ok) {
        setStatus(json.error || 'Could not start unlock.');
        return;
      }
      if (json.serverNow) serverOffsetMs = json.serverNow - Date.now();
      const idx = chests.findIndex((c) => Number(c.id) === Number(chestId));
      if (idx !== -1) chests[idx] = json.chest;
      render();
    } catch (err) {
      setStatus('Network error starting chest.');
    } finally {
      busy = false;
    }
  }

  async function openChest(chestId, slotEl) {
    if (busy) return;
    busy = true;
    setStatus('');
    try {
      const res = await fetch('/chests/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ chestId })
      });
      const json = await res.json().catch(() => ({ ok: false, error: 'Failed to open chest.' }));
      if (!res.ok || !json.ok) {
        setStatus(json.error || 'Chest is not ready yet.');
        return;
      }
      const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (slotEl && !reduceMotion) {
        slotEl.classList.remove('is-ready');
        slotEl.classList.add('is-opening');
        await new Promise((resolve) => setTimeout(resolve, 420));
      }
      if (json.serverNow) serverOffsetMs = json.serverNow - Date.now();
      chests = chests.filter((c) => Number(c.id) !== Number(chestId));
      if (goldEl && typeof json.gold === 'number') {
        goldEl.textContent = String(json.gold);
      }
      showRewardsModal(json.chestName || 'Chest Opened', json.rewards || { gold: 0, cardCopies: [] }, json.avatar || null);
      render();
    } catch (err) {
      setStatus('Network error opening chest.');
    } finally {
      busy = false;
    }
  }

  function render() {
    const now = getServerNow();
    const bySlot = new Map(chests.map((c) => [Number(c.slot), c]));
    const anyUnlocking = chests.some((c) => c.unlock_at !== null && c.unlock_at !== undefined);

    gridEl.innerHTML = '';
    for (let slot = 0; slot < CHEST_SLOTS; slot++) {
      const chest = bySlot.get(slot);
      const cell = document.createElement('div');

      if (!chest) {
        cell.className = 'sf-chest-slot is-empty';
        const emptyLabel = document.createElement('span');
        emptyLabel.className = 'sf-chest-empty-text';
        emptyLabel.textContent = 'Empty';
        cell.appendChild(emptyLabel);
        gridEl.appendChild(cell);
        continue;
      }

      const meta = catalogByType.get(chest.chest_type) || { unlockSeconds: 900 };
      const timeLabel = formatDuration(meta.unlockSeconds);
      const unlockMs = chest.unlock_at ? Date.parse(chest.unlock_at) : null;
      const remainingSec = unlockMs ? Math.max(0, Math.ceil((unlockMs - now) / 1000)) : null;
      const isReady = unlockMs !== null && remainingSec === 0;
      const isUnlocking = unlockMs !== null && remainingSec > 0;

      cell.className = `sf-chest-slot is-filled is-${chest.chest_type.toLowerCase()}`;
      if (isReady) cell.classList.add('is-ready');
      else if (isUnlocking) cell.classList.add('is-unlocking');
      else cell.classList.add('is-idle');
      cell.style.setProperty('--chest-glow', CHEST_GLOW[chest.chest_type] || CHEST_GLOW.WOODEN);

      const iconWrap = document.createElement('div');
      iconWrap.className = 'sf-chest-icon';
      iconWrap.innerHTML = getChestSvg(chest.chest_type);
      cell.appendChild(iconWrap);

      const label = document.createElement('span');
      label.className = 'sf-chest-label';
      label.textContent = shortName(chest.chest_type);
      cell.appendChild(label);

      if (isReady) {
        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'sf-chest-btn is-open';
        openBtn.dataset.chestId = String(chest.id);
        openBtn.textContent = 'Open';
        openBtn.addEventListener('click', () => openChest(chest.id, cell));
        cell.appendChild(openBtn);
      } else if (isUnlocking) {
        const timer = document.createElement('span');
        timer.className = 'sf-chest-timer';
        timer.dataset.unlockMs = String(unlockMs);
        timer.textContent = formatRemaining(remainingSec);
        cell.appendChild(timer);
      } else {
        const startBtn = document.createElement('button');
        startBtn.type = 'button';
        startBtn.className = 'sf-chest-btn is-start';
        startBtn.dataset.chestId = String(chest.id);
        startBtn.disabled = anyUnlocking;
        startBtn.textContent = anyUnlocking ? timeLabel : `Start ${timeLabel}`;
        startBtn.addEventListener('click', () => startUnlock(chest.id));
        cell.appendChild(startBtn);
      }

      gridEl.appendChild(cell);
    }
  }

  function tickTimers() {
    const now = getServerNow();
    let needsRerender = false;
    gridEl.querySelectorAll('.sf-chest-timer').forEach((el) => {
      const unlockMs = Number(el.dataset.unlockMs);
      const sec = Math.max(0, Math.ceil((unlockMs - now) / 1000));
      if (sec <= 0) {
        needsRerender = true;
      } else {
        el.textContent = formatRemaining(sec);
      }
    });
    if (needsRerender) render();
  }

  if (infoBtn) infoBtn.addEventListener('click', openGallery);
  if (galleryCloseBtn) galleryCloseBtn.addEventListener('click', closeGallery);
  if (galleryModal) {
    galleryModal.addEventListener('click', (e) => {
      if (e.target === galleryModal) closeGallery();
    });
  }
  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
  if (modalEl) {
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modalEl && !modalEl.classList.contains('hidden')) closeModal();
      if (galleryModal && !galleryModal.classList.contains('hidden')) closeGallery();
    }
  });

  window.SpellForgeChests = { getChestSvg };
  render();
  setInterval(tickTimers, 1000);
})();
