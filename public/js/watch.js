(function () {
  const mode = document.body.dataset.watchMode;

  function renderAvatar(host, avatar, facing) {
    if (!host) return;
    if (!avatar || !window.SpellForgeAvatar) {
      host.innerHTML = '';
      return;
    }
    host.innerHTML = window.SpellForgeAvatar.renderAvatarSvg(avatar, { facing: facing || 'right' });
  }

  function makeHandBacks(container, count) {
    if (!container) return;
    container.innerHTML = '';
    const n = Math.max(0, Number(count) || 0);
    for (let i = 0; i < n; i++) {
      const back = document.createElement('div');
      back.className = 'sf-card-back';
      back.setAttribute('aria-hidden', 'true');
      container.appendChild(back);
    }
  }

  function initListMode() {
    const listEl = document.getElementById('watchList');
    const emptyEl = document.getElementById('watchEmpty');
    const countEl = document.getElementById('watchLiveCount');
    const seedEl = document.getElementById('initialWatchData');
    let initial = [];
    if (seedEl) {
      try {
        initial = JSON.parse(seedEl.textContent) || [];
      } catch (err) {
        initial = [];
      }
    }

    function renderMatches(matches) {
      const items = Array.isArray(matches) ? matches : [];
      if (countEl) {
        countEl.textContent = `${items.length} Live`;
      }
      if (!listEl || !emptyEl) return;
      listEl.innerHTML = '';

      if (items.length === 0) {
        emptyEl.hidden = false;
        listEl.hidden = true;
        return;
      }

      emptyEl.hidden = true;
      listEl.hidden = false;

      for (const m of items) {
        const card = document.createElement('article');
        card.className = 'wt-match-card';
        const accent = m.arena && m.arena.theme && m.arena.theme.accent ? m.arena.theme.accent : '#a855f7';
        card.style.setProperty('--wt-accent', accent);

        const head = document.createElement('div');
        head.className = 'wt-match-head';

        const arenaSpan = document.createElement('span');
        arenaSpan.className = 'wt-arena-label';
        arenaSpan.textContent = m.arena && m.arena.name ? m.arena.name : 'Arena';

        const meta = document.createElement('div');
        meta.className = 'wt-match-meta';

        const turnSpan = document.createElement('span');
        turnSpan.textContent = m.phase === 'toss' ? 'Rune Clash' : `Turn ${m.turnNumber || 1}`;

        const viewers = document.createElement('span');
        viewers.className = 'wt-viewers-tag';
        const vCount = Number(m.viewerCount) || 0;
        viewers.textContent = `${vCount} ${vCount === 1 ? 'viewer' : 'viewers'}`;

        meta.appendChild(turnSpan);
        meta.appendChild(viewers);
        head.appendChild(arenaSpan);
        head.appendChild(meta);

        const playersRow = document.createElement('div');
        playersRow.className = 'wt-match-players';

        const p1 = m.players && m.players[0] ? m.players[0] : null;
        const p2 = m.players && m.players[1] ? m.players[1] : null;

        function buildPlayerCol(p, isRight) {
          const col = document.createElement('div');
          col.className = isRight ? 'wt-p-col is-right' : 'wt-p-col';

          const av = document.createElement('div');
          av.className = 'wt-mini-avatar';
          renderAvatar(av, p && p.avatar, isRight ? 'left' : 'right');

          const info = document.createElement('div');
          info.className = 'wt-p-info';

          const name = document.createElement('div');
          name.className = 'wt-p-name';
          name.textContent = p ? p.username : 'Player';

          const sigils = document.createElement('div');
          sigils.className = 'wt-p-sigils';
          sigils.textContent = `${p ? p.trophies : 0} Sigils`;

          const track = document.createElement('div');
          track.className = 'wt-p-hp-track';
          const fill = document.createElement('div');
          fill.className = 'wt-p-hp-fill';
          const maxHp = p && p.maxHp ? p.maxHp : 100;
          const hp = p ? Math.max(0, p.hp) : 0;
          fill.style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
          track.appendChild(fill);

          info.appendChild(name);
          info.appendChild(sigils);
          info.appendChild(track);

          col.appendChild(av);
          col.appendChild(info);
          return col;
        }

        const vs = document.createElement('div');
        vs.className = 'wt-vs-badge';
        vs.textContent = 'VS';

        playersRow.appendChild(buildPlayerCol(p1, false));
        playersRow.appendChild(vs);
        playersRow.appendChild(buildPlayerCol(p2, true));

        const link = document.createElement('a');
        link.className = 'wt-watch-cta';
        link.href = `/watch/${encodeURIComponent(m.roomId)}`;
        link.textContent = 'Watch Match';

        card.appendChild(head);
        card.appendChild(playersRow);
        card.appendChild(link);
        listEl.appendChild(card);
      }
    }

    renderMatches(initial);

    if (typeof io === 'function') {
      const socket = io();
      socket.on('connect', () => {
        socket.emit('WATCH_LIST_JOIN');
      });
      socket.on('SPECTATE_LIST', (matches) => {
        renderMatches(matches);
      });
      window.addEventListener('beforeunload', () => {
        socket.emit('WATCH_LIST_LEAVE');
      });
    }
  }

  function initMatchMode() {
    const roomId = document.body.dataset.roomId || '';
    const invalidRoom = document.body.dataset.invalidRoom === 'true';

    const statusPanel = document.getElementById('watchStatusPanel');
    const statusTitle = document.getElementById('watchStatusTitle');
    const statusMsg = document.getElementById('watchStatusMsg');
    const endOverlay = document.getElementById('watchEndOverlay');
    const endTitle = document.getElementById('watchEndTitle');
    const endMsg = document.getElementById('watchEndMsg');
    const viewerCountEl = document.getElementById('watchViewerCount');
    const historyToggleBtn = document.getElementById('historyToggleBtn');
    const historyCloseBtn = document.getElementById('historyCloseBtn');
    const historyDrawer = document.getElementById('historyDrawer');
    const historyBackdrop = document.getElementById('historyBackdrop');

    function showStatus(title, msg) {
      if (statusTitle) statusTitle.textContent = title;
      if (statusMsg) statusMsg.textContent = msg;
      if (statusPanel) statusPanel.classList.remove('hidden');
    }

    if (invalidRoom || !roomId) {
      showStatus('Match Not Found', 'This match link is invalid or has already ended.');
      return;
    }

    const effects = window.SpellForgeArenaEffects && window.SpellForgeArenaEffects.createController({
      battlefield: document.getElementById('battlefield'),
      revealOverlay: document.getElementById('playStage'),
      revealSlot: document.getElementById('revealSlot'),
      revealLabel: document.getElementById('revealLabel'),
      previewOverlay: null,
      recentPlayed: document.getElementById('recentPlayed'),
      battleLog: document.getElementById('battleLog'),
      historyCount: document.getElementById('historyCount'),
      vfxLayer: document.getElementById('vfxLayer')
    });

    function setHistoryOpen(open) {
      if (!historyDrawer || !historyBackdrop || !historyToggleBtn) return;
      historyDrawer.classList.toggle('hidden', !open);
      historyBackdrop.classList.toggle('hidden', !open);
      historyToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    if (historyToggleBtn) {
      historyToggleBtn.addEventListener('click', () => {
        const isOpen = historyDrawer && !historyDrawer.classList.contains('hidden');
        setHistoryOpen(!isOpen);
      });
    }
    if (historyCloseBtn) historyCloseBtn.addEventListener('click', () => setHistoryOpen(false));
    if (historyBackdrop) historyBackdrop.addEventListener('click', () => setHistoryOpen(false));

    let currentView = null;
    let p1Id = null;
    let p2Id = null;
    let lastP1Avatar = '';
    let lastP2Avatar = '';
    let matchEnded = false;

    function updateViewerBadge(count) {
      if (!viewerCountEl) return;
      const n = Math.max(0, Number(count) || 0);
      viewerCountEl.textContent = `${n} watching`;
    }

    function applyArenaTheme(arena) {
      if (!arena || !arena.theme) return;
      const t = arena.theme;
      const bf = document.getElementById('battlefield');
      if (bf) bf.style.setProperty('--arena-accent', t.accent);
      document.body.style.setProperty('--arena-accent', t.accent);
      const badge = document.getElementById('arenaNameBadge');
      if (badge) badge.textContent = arena.name || '';
      const key = arena.key || 'ember-hollow';
      document.querySelectorAll('.sf-scenery').forEach((layer) => {
        layer.classList.toggle('is-active', layer.id === `scenery-${key}`);
      });
      const setStop = (id, color) => {
        const el = document.getElementById(id);
        if (el && color) el.setAttribute('stop-color', color);
      };
      setStop('bf_sky_0', t.skyTop);
      setStop('bf_sky_1', t.skyMid);
      setStop('bf_sky_2', t.skyGlow);
      setStop('bf_sky_3', t.skyGlow);
      setStop('bf_floor_0', t.floorTop);
      setStop('bf_floor_1', t.floorBottom);
      setStop('bf_floor_2', t.floorBottom);
      const horizon = document.getElementById('bf_horizon');
      if (horizon && t.line) horizon.setAttribute('stroke', t.line);
    }

    function avatarKey(av) {
      if (!av) return '';
      return `${av.robe}|${av.hat}|${av.staff}|${av.aura}`;
    }

    function renderSide(prefix, p, facing, isP1) {
      if (!p) return;
      const key = avatarKey(p.avatar);
      if (isP1 && key !== lastP1Avatar) {
        renderAvatar(document.getElementById(`${prefix}MageAvatar`), p.avatar, facing);
        renderAvatar(document.getElementById(`${prefix}PlateAvatar`), p.avatar, facing);
        lastP1Avatar = key;
      } else if (!isP1 && key !== lastP2Avatar) {
        renderAvatar(document.getElementById(`${prefix}MageAvatar`), p.avatar, facing);
        renderAvatar(document.getElementById(`${prefix}PlateAvatar`), p.avatar, facing);
        lastP2Avatar = key;
      }

      const nameEl = document.getElementById(`${prefix}Name`);
      if (nameEl) nameEl.textContent = p.username || 'Player';
      const sigilEl = document.getElementById(`${prefix}Sigils`);
      if (sigilEl) sigilEl.textContent = `${Number(p.trophies) || 0} Sigils`;
      const hpBar = document.getElementById(`${prefix}HpBar`);
      const hpText = document.getElementById(`${prefix}HpText`);
      const maxHp = Number(p.maxHp) || 100;
      const hp = Math.max(0, Number(p.hp) || 0);
      if (hpBar) hpBar.style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
      if (hpText) hpText.textContent = `${hp} / ${maxHp}`;
      const shieldEl = document.getElementById(`${prefix}ShieldText`);
      if (shieldEl) shieldEl.textContent = p.shield > 0 ? `Shield ${p.shield}` : '';
      const burnEl = document.getElementById(`${prefix}BurnText`);
      if (burnEl) {
        burnEl.textContent = p.burn ? `Burn ${p.burn.damage} (${p.burn.turnsRemaining}t)` : '';
      }
      const manaEl = document.getElementById(`${prefix}ManaText`);
      if (manaEl) manaEl.textContent = `${Number(p.mana) || 0}/${Number(p.maxMana) || 0} Mana`;
      makeHandBacks(document.getElementById(`${prefix}Hand`), p.handCount);
    }

    function renderView(view) {
      if (!view) return;
      if (statusPanel) statusPanel.classList.add('hidden');
      currentView = view;
      applyArenaTheme(view.arena);
      updateViewerBadge(view.viewerCount);

      if (p1Id === null && Array.isArray(view.playerIds) && view.playerIds.length >= 2) {
        p1Id = view.playerIds[0];
        p2Id = view.playerIds[1];
      }

      const p1 = view.players ? view.players[p1Id] : null;
      const p2 = view.players ? view.players[p2Id] : null;
      renderSide('p1', p1, 'right', true);
      renderSide('p2', p2, 'left', false);

      const turnEl = document.getElementById('turnIndicator');
      const statusEl = document.getElementById('battleStatus');
      if (turnEl) {
        if (view.phase === 'toss') {
          turnEl.textContent = 'RUNE CLASH';
        } else {
          const active = view.players && view.players[view.turnOwner];
          turnEl.textContent = `${(active ? active.username : 'Player').toUpperCase()}'S TURN`;
        }
      }
      if (statusEl) {
        const sd = Number(view.suddenDeathDamage) || 0;
        if (sd > 0) {
          statusEl.textContent = `Turn ${view.turnNumber} • Sudden death: -${sd} HP/turn`;
        } else if (view.phase === 'toss') {
          statusEl.textContent = 'Players are choosing their runes...';
        } else {
          statusEl.textContent = `Turn ${view.turnNumber}`;
        }
      }
    }

    function playerNameById(id) {
      if (!currentView || !currentView.players || !currentView.players[id]) return 'Player';
      return currentView.players[id].username || 'Player';
    }

    function isPlayer1(id) {
      return p1Id !== null && id === p1Id;
    }

    const socket = io();
    socket.on('connect', () => {
      if (!matchEnded) {
        socket.emit('SPECTATE_JOIN', { roomId });
      }
    });

    socket.on('SPECTATE_STATE', (view) => {
      if (!currentView || !effects) {
        renderView(view);
      } else {
        effects.enqueueAfterAnimations(() => renderView(view));
      }
    });

    socket.on('SPECTATE_VIEWERS', (data) => {
      if (data && data.roomId === roomId) {
        updateViewerBadge(data.viewerCount);
      }
    });

    socket.on('SPECTATE_NOT_FOUND', () => {
      if (!matchEnded) {
        showStatus('Match Not Found', 'This match has ended or is not available for live viewing.');
      }
    });

    socket.on('SPECTATE_FULL', (data) => {
      const cap = data && data.maxViewers ? data.maxViewers : 50;
      showStatus('Match Full', `This match has reached the ${cap}-viewer limit. Try another live duel.`);
    });

    socket.on('TOSS_RESULT', (data) => {
      if (!data || !effects) return;
      const winnerName = playerNameById(data.winnerId);
      effects.addLogEntry(`Rune Clash won by ${winnerName} (${data.reason})`, 'info');
    });

    socket.on('TURN_TIMEOUT', (data) => {
      if (!data || !effects) return;
      const text = data.forfeited
        ? `${data.username || 'Player'} timed out (${data.count}/3) and forfeited`
        : `${data.username || 'Player'} timed out (${data.count}/3)`;
      effects.addLogEntry(text, 'timeout');
    });

    socket.on('SPECTATE_CARD_PLAYED', (data) => {
      if (!data || !data.card || !effects) return;
      const isP1 = isPlayer1(data.playerId);
      const ownerName = playerNameById(data.playerId);
      const ownerMage = document.getElementById(isP1 ? 'p1Mage' : 'p2Mage');
      const targetMage = document.getElementById(isP1 ? 'p2Mage' : 'p1Mage');
      const ownerPanel = document.getElementById(isP1 ? 'p1Panel' : 'p2Panel');
      const targetPanel = document.getElementById(isP1 ? 'p2Panel' : 'p1Panel');

      effects.enqueueCardPlay({
        card: data.card,
        ownerName,
        isMine: isP1,
        ownerMage,
        targetMage,
        ownerPanel,
        targetPanel
      });

      const eff = String(data.card.effectType || '').toUpperCase();
      effects.addLogEntry(`${ownerName} played ${data.card.name} (${eff} ${data.card.value})`, eff === 'HEAL' ? 'heal' : eff === 'SHIELD' ? 'shield' : eff === 'BURN' ? 'burn' : 'damage');
    });

    socket.on('SPECTATE_ENDED', (data) => {
      matchEnded = true;
      const showEnd = () => {
        if (endTitle) endTitle.textContent = `${(data && data.winnerName) || 'Winner'} Wins!`;
        if (endMsg) {
          const loser = (data && data.loserName) || 'Opponent';
          endMsg.textContent = `Defeated ${loser}.`;
        }
        if (endOverlay) endOverlay.classList.remove('hidden');
      };
      if (effects && typeof effects.enqueueAfterAnimations === 'function') {
        effects.enqueueAfterAnimations(showEnd);
      } else {
        showEnd();
      }
    });

    window.addEventListener('beforeunload', () => {
      socket.emit('SPECTATE_LEAVE', { roomId });
    });
  }

  if (mode === 'list') {
    initListMode();
  } else if (mode === 'match') {
    initMatchMode();
  }
})();
