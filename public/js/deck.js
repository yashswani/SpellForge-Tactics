(function () {
  const DECK_SIZE = 8;
  const dataEl = document.getElementById('deckData');
  if (!dataEl) return;

  const data = JSON.parse(dataEl.textContent);
  const allCards = Array.isArray(data.allCards) ? data.allCards : [];
  const bestTrophies = Number(data.bestTrophies) || 0;
  const cardById = new Map(allCards.map((c) => [c.id, c]));

  let selectedIds = Array.isArray(data.selectedIds) ? data.selectedIds.slice(0, DECK_SIZE) : [];
  let activeElement = 'ALL';
  let saving = false;

  const slotsEl = document.getElementById('deckSlots');
  const countEl = document.getElementById('deckCount');
  const avgManaEl = document.getElementById('deckAvgMana');
  const poolEl = document.getElementById('cardPool');
  const statusEl = document.getElementById('deckStatus');
  const saveBtn = document.getElementById('saveDeckBtn');
  const cardIdsInput = document.getElementById('deckCardIdsInput');
  const formEl = document.getElementById('deckForm');
  const filterBtns = Array.from(document.querySelectorAll('.sf-filter-btn'));

  const effectsApi = window.SpellForgeArenaEffects;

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
        const card = cardById.get(id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sf-deck-slot-btn';
        btn.setAttribute('aria-label', `Remove ${card.name} from deck`);
        btn.appendChild(buildCard(card, 'sf-card--deck-slot is-playable'));
        btn.addEventListener('click', () => toggleCard(card.id));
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
    cardIdsInput.value = selectedIds.join(',');
    saveBtn.disabled = saving || selectedIds.length !== DECK_SIZE;
  }

  function renderPool() {
    poolEl.innerHTML = '';
    const selectedSet = new Set(selectedIds);
    const filtered = activeElement === 'ALL'
      ? allCards
      : allCards.filter((card) => card.element === activeElement);

    for (const card of filtered) {
      const locked = card.unlockTrophies > bestTrophies;
      const selected = selectedSet.has(card.id);

      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'sf-pool-item';
      if (selected) tile.classList.add('is-selected');
      if (locked) tile.classList.add('is-locked');
      tile.dataset.cardId = String(card.id);
      tile.dataset.element = card.element;
      tile.setAttribute('aria-pressed', selected ? 'true' : 'false');
      tile.setAttribute(
        'aria-label',
        locked
          ? `${card.name}, locked, requires ${card.unlockTrophies} best trophies`
          : `${card.name}, ${card.manaCost} mana, ${getRulesText(card)}${selected ? ', selected' : ''}`
      );

      const cardClasses = [
        'sf-card--pool',
        locked ? 'is-unplayable' : 'is-playable',
        selected ? 'is-selected' : ''
      ].filter(Boolean).join(' ');
      tile.appendChild(buildCard(card, cardClasses));

      const rules = document.createElement('div');
      rules.className = 'sf-pool-rules';
      rules.textContent = getRulesText(card);
      tile.appendChild(rules);

      if (locked) {
        const lockTag = document.createElement('div');
        lockTag.className = 'sf-pool-lock';
        lockTag.textContent = `${card.unlockTrophies} Trophies`;
        tile.appendChild(lockTag);
      } else if (selected) {
        const badge = document.createElement('div');
        badge.className = 'sf-pool-selected-tag';
        badge.textContent = 'In Deck';
        tile.appendChild(badge);
      }

      tile.addEventListener('click', () => toggleCard(card.id));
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
