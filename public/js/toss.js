(function () {
  const RUNES = [
    { key: 'FIRE', label: 'Fire', beats: 'Air, Earth', color: '#ff5722' },
    { key: 'AIR', label: 'Air', beats: 'Earth, Water', color: '#c084fc' },
    { key: 'EARTH', label: 'Earth', beats: 'Water, Aether', color: '#4ade80' },
    { key: 'WATER', label: 'Water', beats: 'Aether, Fire', color: '#38bdf8' },
    { key: 'AETHER', label: 'Aether', beats: 'Fire, Air', color: '#facc15' }
  ];

  function runeSvg(key) {
    if (key === 'FIRE') {
      return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 Q52 26 48 44 A16 16 0 0 1 16 44 Q12 28 32 6 Z" fill="#ff5722"/><path d="M32 24 Q42 36 39 46 A7 7 0 0 1 25 46 Q22 36 32 24 Z" fill="#fde047"/></svg>';
    }
    if (key === 'AIR') {
      return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 26 Q32 8 54 24" fill="none" stroke="#e9d5ff" stroke-width="5" stroke-linecap="round"/><path d="M12 38 Q34 22 52 38" fill="none" stroke="#c084fc" stroke-width="4.5" stroke-linecap="round"/><path d="M18 50 Q32 40 46 50" fill="none" stroke="#a855f7" stroke-width="4" stroke-linecap="round"/></svg>';
    }
    if (key === 'EARTH') {
      return '<svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,8 54,22 48,48 32,58 16,48 10,22" fill="#4ade80" opacity="0.88"/><polygon points="32,16 45,25 41,44 32,50 23,44 19,25" fill="#dcfce7" opacity="0.7"/></svg>';
    }
    if (key === 'WATER') {
      return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 8 Q52 34 48 46 A16 16 0 0 1 16 46 Q12 34 32 8 Z" fill="#0ea5e9"/><path d="M24 40 Q26 49 34 51" fill="none" stroke="#e0f2fe" stroke-width="3.5" stroke-linecap="round"/></svg>';
    }
    return '<svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,6 39,24 58,26 43,38 48,57 32,46 16,57 21,38 6,26 25,24" fill="#facc15"/><circle cx="32" cy="33" r="8" fill="#fef9c3"/></svg>';
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function createTossController(overlayEl, onPick) {
    let countdownId = null;
    let showingResult = false;
    let myPick = null;

    function stopTimer() {
      if (countdownId) {
        clearInterval(countdownId);
        countdownId = null;
      }
    }

    function hide() {
      stopTimer();
      showingResult = false;
      myPick = null;
      overlayEl.classList.add('hidden');
      overlayEl.innerHTML = '';
    }

    function show(duelState) {
      if (showingResult) return;
      stopTimer();
      myPick = duelState.toss && duelState.toss.myPick ? duelState.toss.myPick : null;
      const remainingMs = duelState.toss && duelState.toss.remainingMs ? duelState.toss.remainingMs : 10000;
      const endsAt = Date.now() + remainingMs;

      overlayEl.innerHTML = `
        <div class="sf-toss-card">
          <div class="sf-toss-header">
            <h2 class="sf-toss-title">Rune Clash</h2>
            <p class="sf-toss-sub">Pick a rune to decide who goes first</p>
            <div class="sf-toss-timer" id="tossTimer">${Math.max(1, Math.ceil(remainingMs / 1000))}s</div>
          </div>
          <div class="sf-toss-grid" id="tossGrid"></div>
          <p class="sf-toss-status" id="tossStatus">${myPick ? `You picked ${myPick}. Waiting for opponent...` : 'Choose your rune!'}</p>
        </div>
      `;

      const grid = overlayEl.querySelector('#tossGrid');
      const statusEl = overlayEl.querySelector('#tossStatus');
      const timerEl = overlayEl.querySelector('#tossTimer');

      RUNES.forEach((rune) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sf-rune-btn' + (myPick === rune.key ? ' is-picked' : '');
        btn.style.setProperty('--rune-color', rune.color);
        btn.disabled = Boolean(myPick);
        btn.setAttribute('aria-label', `${rune.label}, beats ${rune.beats}`);
        btn.innerHTML = `
          <span class="sf-rune-icon">${runeSvg(rune.key)}</span>
          <span class="sf-rune-name">${rune.label}</span>
          <span class="sf-rune-beats">Beats ${rune.beats}</span>
        `;
        btn.addEventListener('click', () => {
          if (myPick || showingResult) return;
          myPick = rune.key;
          grid.querySelectorAll('.sf-rune-btn').forEach((b) => { b.disabled = true; });
          btn.classList.add('is-picked');
          statusEl.textContent = `You picked ${rune.label}. Waiting for opponent...`;
          onPick(rune.key);
        });
        grid.appendChild(btn);
      });

      countdownId = setInterval(() => {
        const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
        timerEl.textContent = `${left}s`;
        if (left <= 0) stopTimer();
      }, 200);

      overlayEl.classList.remove('hidden');
    }

    function showResult(data, myId, getPlayerName) {
      stopTimer();
      showingResult = true;

      const oppId = Object.keys(data.picks).find((id) => String(id) !== String(myId));
      const myRuneKey = data.picks[myId] || data.picks[String(myId)];
      const oppRuneKey = data.picks[oppId];
      const iWon = String(data.winnerId) === String(myId);
      const winnerName = iWon ? 'You go first!' : `${getPlayerName(data.winnerId)} goes first!`;

      let reasonText = 'Random tiebreaker';
      if (data.reason === 'rune') {
        const wRune = iWon ? myRuneKey : oppRuneKey;
        const lRune = iWon ? oppRuneKey : myRuneKey;
        reasonText = `${wRune} beats ${lRune}`;
      } else if (data.reason === 'trophies') {
        reasonText = 'Tie broken by higher trophies';
      }

      overlayEl.innerHTML = `
        <div class="sf-toss-card">
          <h2 class="sf-toss-title">Rune Clash!</h2>
          <div class="sf-toss-clash">
            <div class="sf-clash-side ${iWon ? 'is-winner' : 'is-loser'}" id="clashMine">
              <span class="sf-clash-icon">${runeSvg(myRuneKey)}</span>
              <span class="sf-clash-label">You: ${myRuneKey}</span>
            </div>
            <span class="sf-clash-vs">VS</span>
            <div class="sf-clash-side ${!iWon ? 'is-winner' : 'is-loser'}" id="clashOpp">
              <span class="sf-clash-icon">${runeSvg(oppRuneKey)}</span>
              <span class="sf-clash-label">${getPlayerName(oppId)}: ${oppRuneKey}</span>
            </div>
          </div>
          <p class="sf-toss-result-main ${iWon ? 'is-win' : 'is-lose'}">${winnerName}</p>
          <p class="sf-toss-result-reason">${reasonText}</p>
        </div>
      `;
      overlayEl.classList.remove('hidden');

      if (!reducedMotion()) {
        const mine = overlayEl.querySelector('#clashMine');
        const opp = overlayEl.querySelector('#clashOpp');
        if (mine && typeof mine.animate === 'function') {
          mine.animate([
            { transform: 'translateX(-48px) scale(0.75)', opacity: 0.4 },
            { transform: 'translateX(12px) scale(1.1)', opacity: 1, offset: 0.45 },
            { transform: 'translateX(0) scale(1)', opacity: 1 }
          ], { duration: 600, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
        if (opp && typeof opp.animate === 'function') {
          opp.animate([
            { transform: 'translateX(48px) scale(0.75)', opacity: 0.4 },
            { transform: 'translateX(-12px) scale(1.1)', opacity: 1, offset: 0.45 },
            { transform: 'translateX(0) scale(1)', opacity: 1 }
          ], { duration: 600, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
      }
    }

    return { show, showResult, hide };
  }

  window.SpellForgeToss = { createTossController };
})();
