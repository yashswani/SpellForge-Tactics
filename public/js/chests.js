(function () {
  const dataEl = document.getElementById('chestData');
  const gridEl = document.getElementById('chestGrid');
  if (!dataEl || !gridEl) return;

  const CHEST_SLOTS = 4;
  const CHEST_META = {
    WOODEN: { name: 'Wooden', timeLabel: '15m', body: '#8b5a2b', trim: '#d2a679', lock: '#f59e0b', glow: 'rgba(217, 119, 6, 0.25)' },
    SILVER: { name: 'Silver', timeLabel: '1h', body: '#475569', trim: '#e2e8f0', lock: '#38bdf8', glow: 'rgba(148, 163, 184, 0.35)' },
    GOLDEN: { name: 'Golden', timeLabel: '3h', body: '#b45309', trim: '#fde047', lock: '#facc15', glow: 'rgba(250, 204, 21, 0.4)' },
    MAGIC: { name: 'Magic', timeLabel: '8h', body: '#6b21a8', trim: '#e9d5ff', lock: '#38bdf8', glow: 'rgba(192, 132, 252, 0.5)' }
  };

  const payload = JSON.parse(dataEl.textContent);
  let chests = Array.isArray(payload.chests) ? payload.chests.slice() : [];
  let serverOffsetMs = (Number(payload.serverNow) || Date.now()) - Date.now();
  let busy = false;

  const goldEl = document.getElementById('lobbyGoldValue');
  const modalEl = document.getElementById('chestModal');
  const modalTitleEl = document.getElementById('chestModalTitle');
  const modalBodyEl = document.getElementById('chestModalBody');
  const modalCloseBtn = document.getElementById('chestModalCloseBtn');
  const statusEl = document.getElementById('chestStatus');

  function getServerNow() {
    return Date.now() + serverOffsetMs;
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

  function getChestSvg(type) {
    const m = CHEST_META[type] || CHEST_META.WOODEN;
    return (
      '<svg class="sf-chest-svg" viewBox="0 0 48 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        `<rect x="5" y="16" width="38" height="20" rx="3" fill="${m.body}" stroke="${m.trim}" stroke-width="2"/>` +
        `<path d="M5 17 Q24 4 43 17 Z" fill="${m.body}" stroke="${m.trim}" stroke-width="2"/>` +
        `<rect x="13" y="14" width="4" height="22" fill="${m.trim}" opacity="0.78"/>` +
        `<rect x="31" y="14" width="4" height="22" fill="${m.trim}" opacity="0.78"/>` +
        `<rect x="20" y="15" width="8" height="10" rx="2" fill="${m.lock}" stroke="#0f172a" stroke-width="1.5"/>` +
        '<circle cx="24" cy="20" r="1.5" fill="#0f172a"/>' +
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

  async function openChest(chestId) {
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

      const meta = CHEST_META[chest.chest_type] || CHEST_META.WOODEN;
      const unlockMs = chest.unlock_at ? Date.parse(chest.unlock_at) : null;
      const remainingSec = unlockMs ? Math.max(0, Math.ceil((unlockMs - now) / 1000)) : null;
      const isReady = unlockMs !== null && remainingSec === 0;
      const isUnlocking = unlockMs !== null && remainingSec > 0;

      cell.className = `sf-chest-slot is-filled is-${chest.chest_type.toLowerCase()}`;
      if (isReady) cell.classList.add('is-ready');
      else if (isUnlocking) cell.classList.add('is-unlocking');
      cell.style.setProperty('--chest-glow', meta.glow);

      const iconWrap = document.createElement('div');
      iconWrap.className = 'sf-chest-icon';
      iconWrap.innerHTML = getChestSvg(chest.chest_type);
      cell.appendChild(iconWrap);

      const label = document.createElement('span');
      label.className = 'sf-chest-label';
      label.textContent = meta.name;
      cell.appendChild(label);

      if (isReady) {
        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'sf-chest-btn is-open';
        openBtn.dataset.chestId = String(chest.id);
        openBtn.textContent = 'Open';
        openBtn.addEventListener('click', () => openChest(chest.id));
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
        startBtn.textContent = anyUnlocking ? meta.timeLabel : `Start ${meta.timeLabel}`;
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

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
  if (modalEl) {
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalEl && !modalEl.classList.contains('hidden')) {
      closeModal();
    }
  });

  render();
  setInterval(tickTimers, 1000);
})();
