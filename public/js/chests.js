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

  function showRewardsModal(chestName, rewards) {
    if (!modalEl) return;
    modalTitleEl.textContent = chestName;
    modalBodyEl.innerHTML = '';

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
      showRewardsModal(json.chestName || 'Chest Opened', json.rewards || { gold: 0, cardCopies: [] });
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
