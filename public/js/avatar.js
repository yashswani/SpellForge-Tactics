(function () {
  let uidCounter = 1;

  const ROBES = {
    cobalt: { main1: '#2563eb', main2: '#1e3a8a', main3: '#0f172a', inner: '#172554', trim1: '#7dd3fc', trim2: '#0284c7', shoulder: '#1d4ed8', eye1: '#7dd3fc', eye2: '#38bdf8' },
    crimson: { main1: '#dc2626', main2: '#7f1d1d', main3: '#1f0808', inner: '#450a0a', trim1: '#fdba74', trim2: '#ea580c', shoulder: '#b91c1c', eye1: '#fde047', eye2: '#fb7185' },
    emerald: { main1: '#16a34a', main2: '#14532d', main3: '#06190d', inner: '#052e16', trim1: '#86efac', trim2: '#10b981', shoulder: '#15803d', eye1: '#bbf7d0', eye2: '#4ade80' },
    violet: { main1: '#7c3aed', main2: '#4c1d95', main3: '#140826', inner: '#2e1065', trim1: '#e9d5ff', trim2: '#a855f7', shoulder: '#6d28d9', eye1: '#f5f3ff', eye2: '#c084fc' },
    obsidian: { main1: '#475569', main2: '#1e293b', main3: '#020617', inner: '#0f172a', trim1: '#e2e8f0', trim2: '#64748b', shoulder: '#334155', eye1: '#38bdf8', eye2: '#f43f5e' },
    robe_ash: { main1: '#78716c', main2: '#44403c', main3: '#1c1917', inner: '#292524', trim1: '#fdba74', trim2: '#a8a29e', shoulder: '#57534e', eye1: '#fed7aa', eye2: '#fb923c' },
    robe_tide: { main1: '#06b6d4', main2: '#0e7490', main3: '#082f49', inner: '#164e63', trim1: '#a5f3fc', trim2: '#22d3ee', shoulder: '#0891b2', eye1: '#ecfeff', eye2: '#67e8f9' },
    robe_astral: { main1: '#4338ca', main2: '#312e81', main3: '#0f172a', inner: '#1e1b4b', trim1: '#fde047', trim2: '#f59e0b', shoulder: '#3730a3', eye1: '#fef08a', eye2: '#f472b6' }
  };

  function renderRobeDetail(robeId) {
    if (robeId === 'robe_ash') {
      return (
        '<path d="M44 166 L54 148 L66 168 L76 146 L88 168 L100 150 L108 168" fill="none" stroke="#fdba74" stroke-width="2" opacity="0.65"/>' +
        '<path d="M52 106 L98 106" stroke="#a8a29e" stroke-width="2.4" stroke-dasharray="6 4"/>'
      );
    }
    if (robeId === 'robe_tide') {
      return (
        '<path d="M46 142 Q64 132 76 142 T106 142" fill="none" stroke="#a5f3fc" stroke-width="2.2" opacity="0.82"/>' +
        '<path d="M43 158 Q62 148 76 158 T109 158" fill="none" stroke="#22d3ee" stroke-width="2" opacity="0.72"/>' +
        '<circle cx="75" cy="116" r="5" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.4"/>'
      );
    }
    if (robeId === 'robe_astral') {
      return (
        '<path d="M48 168 L75 100 L102 168" fill="none" stroke="#fde047" stroke-width="2" opacity="0.78"/>' +
        '<polygon points="75,112 78,120 86,120 79,125 82,133 75,128 68,133 71,125 64,120 72,120" fill="#fef08a"/>' +
        '<circle cx="58" cy="146" r="2.2" fill="#fde047"/><circle cx="92" cy="142" r="2" fill="#f9a8d4"/><circle cx="88" cy="160" r="1.8" fill="#fef08a"/>'
      );
    }
    return '';
  }

  function nextId(prefix) {
    return `${prefix}_${uidCounter++}`;
  }

  function renderAura(auraId, gid) {
    if (auraId === 'ember') {
      return (
        `<circle cx="90" cy="106" r="72" fill="url(#${gid})" opacity="0.72"/>` +
        '<ellipse cx="76" cy="176" rx="58" ry="12" fill="none" stroke="#ff5722" stroke-width="2.2" opacity="0.65"/>' +
        '<circle cx="28" cy="138" r="3" fill="#fde047"/><circle cx="144" cy="112" r="2.5" fill="#fb923c"/><circle cx="42" cy="84" r="2.2" fill="#ff5722"/>'
      );
    }
    if (auraId === 'verdant') {
      return (
        `<circle cx="90" cy="106" r="72" fill="url(#${gid})" opacity="0.7"/>` +
        '<ellipse cx="76" cy="176" rx="58" ry="12" fill="none" stroke="#4ade80" stroke-width="2" stroke-dasharray="8 5" opacity="0.75"/>' +
        '<path d="M24 128 Q34 116 40 128 Q30 134 24 128 Z" fill="#86efac"/><path d="M138 144 Q148 134 152 146 Q142 150 138 144 Z" fill="#4ade80"/>'
      );
    }
    if (auraId === 'amethyst') {
      return (
        `<circle cx="90" cy="102" r="74" fill="url(#${gid})" opacity="0.75"/>` +
        '<ellipse cx="76" cy="176" rx="56" ry="11" fill="none" stroke="#c084fc" stroke-width="2.2" opacity="0.7"/>' +
        '<circle cx="80" cy="64" r="46" fill="none" stroke="#e9d5ff" stroke-width="1.4" stroke-dasharray="5 6" opacity="0.55"/>'
      );
    }
    if (auraId === 'solar') {
      return (
        `<circle cx="90" cy="100" r="76" fill="url(#${gid})" opacity="0.82"/>` +
        '<ellipse cx="76" cy="176" rx="60" ry="12" fill="none" stroke="#facc15" stroke-width="2.4" opacity="0.78"/>' +
        '<g stroke="#fde047" stroke-width="1.8" opacity="0.6"><line x1="20" y1="74" x2="36" y2="82"/><line x1="146" y1="68" x2="132" y2="78"/><line x1="80" y1="4" x2="80" y2="18"/></g>'
      );
    }
    if (auraId === 'aura_mist') {
      return (
        `<circle cx="84" cy="112" r="70" fill="url(#${gid})" opacity="0.58"/>` +
        '<path d="M22 152 Q52 136 86 148 T148 144" fill="none" stroke="#e2e8f0" stroke-width="3" opacity="0.55" stroke-linecap="round"/>' +
        '<path d="M28 166 Q60 156 96 164 T142 158" fill="none" stroke="#cbd5e1" stroke-width="2.2" opacity="0.5" stroke-linecap="round"/>' +
        '<ellipse cx="76" cy="176" rx="58" ry="11" fill="none" stroke="#e2e8f0" stroke-width="1.8" opacity="0.6"/>'
      );
    }
    if (auraId === 'aura_storm') {
      return (
        `<circle cx="88" cy="100" r="74" fill="url(#${gid})" opacity="0.76"/>` +
        '<ellipse cx="76" cy="176" rx="60" ry="12" fill="none" stroke="#38bdf8" stroke-width="2.4" opacity="0.82"/>' +
        '<ellipse cx="76" cy="176" rx="46" ry="8" fill="none" stroke="#bae6fd" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.75"/>' +
        '<polyline points="30,66 40,86 30,90 44,116" fill="none" stroke="#e0f2fe" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<polyline points="148,76 138,94 148,98 134,122" fill="none" stroke="#7dd3fc" stroke-width="2.2" stroke-linejoin="round"/>'
      );
    }
    if (auraId === 'aura_prism') {
      return (
        `<circle cx="86" cy="102" r="78" fill="url(#${gid})" opacity="0.82"/>` +
        '<ellipse cx="76" cy="176" rx="62" ry="12" fill="none" stroke="#f472b6" stroke-width="2.4" opacity="0.82"/>' +
        '<circle cx="82" cy="82" r="64" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="14 8" opacity="0.65"/>' +
        '<circle cx="82" cy="82" r="54" fill="none" stroke="#fde047" stroke-width="1.5" stroke-dasharray="8 10" opacity="0.62"/>' +
        '<polygon points="28,96 34,86 40,96 34,106" fill="#f9a8d4"/>' +
        '<polygon points="144,62 150,52 156,62 150,72" fill="#fde047"/>' +
        '<polygon points="34,54 39,46 44,54 39,62" fill="#67e8f9"/>'
      );
    }
    return (
      `<ellipse cx="76" cy="176" rx="54" ry="11" fill="#38bdf8" opacity="0.22"/>` +
      `<ellipse cx="76" cy="176" rx="40" ry="7" fill="#090c18" opacity="0.8"/>`
    );
  }

  function auraColor(auraId) {
    if (auraId === 'ember') return '#ff5722';
    if (auraId === 'verdant') return '#4ade80';
    if (auraId === 'amethyst') return '#c084fc';
    if (auraId === 'solar') return '#facc15';
    if (auraId === 'aura_mist') return '#cbd5e1';
    if (auraId === 'aura_storm') return '#38bdf8';
    if (auraId === 'aura_prism') return '#f472b6';
    return '#38bdf8';
  }

  function renderHat(hatId, r) {
    if (hatId === 'crown') {
      return (
        '<path d="M54 64 L56 34 L72 48 L82 24 L92 48 L108 34 L104 64 Z" fill="#eab308" stroke="#fef08a" stroke-width="1.8"/>' +
        '<circle cx="82" cy="36" r="3.5" fill="#e0f2fe"/><circle cx="64" cy="48" r="2.2" fill="#f43f5e"/><circle cx="98" cy="48" r="2.2" fill="#38bdf8"/>'
      );
    }
    if (hatId === 'hood') {
      return (
        `<path d="M46 86 Q44 40 82 32 Q114 40 112 86 L98 92 L62 92 Z" fill="${r.main2}" stroke="${r.trim1}" stroke-width="1.6"/>`
      );
    }
    if (hatId === 'witch') {
      return (
        `<ellipse cx="80" cy="64" rx="42" ry="9" fill="${r.main2}" stroke="${r.trim1}" stroke-width="1.6"/>` +
        `<path d="M56 62 L76 16 L104 62 Z" fill="${r.shoulder}" stroke="${r.trim1}" stroke-width="1.6"/>` +
        `<rect x="61" y="54" width="38" height="6" rx="2" fill="${r.trim2}"/>`
      );
    }
    if (hatId === 'horned') {
      return (
        `<path d="M52 72 Q52 40 80 36 Q108 40 108 72 Z" fill="${r.main2}" stroke="${r.trim1}" stroke-width="1.6"/>` +
        '<path d="M56 54 Q34 38 40 18 Q54 32 62 46 Z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.4"/>' +
        '<path d="M104 54 Q126 38 120 18 Q106 32 98 46 Z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.4"/>'
      );
    }
    if (hatId === 'hat_beanie') {
      return (
        '<path d="M52 64 Q54 34 80 34 Q106 34 108 64 Z" fill="#92400e" stroke="#f59e0b" stroke-width="1.5"/>' +
        '<rect x="50" y="58" width="60" height="11" rx="5" fill="#78350f" stroke="#fcd34d" stroke-width="1.4"/>' +
        '<circle cx="80" cy="30" r="7" fill="#fef3c7" stroke="#d97706" stroke-width="1.4"/>'
      );
    }
    if (hatId === 'hat_halo') {
      return (
        '<ellipse cx="80" cy="34" rx="28" ry="7" fill="none" stroke="#38bdf8" stroke-width="3"/>' +
        '<ellipse cx="80" cy="34" rx="28" ry="7" fill="none" stroke="#e0f2fe" stroke-width="1.2" stroke-dasharray="4 4"/>' +
        '<path d="M54 64 Q64 46 80 48 Q96 46 106 64 L96 62 L80 54 L64 62 Z" fill="#0284c7" stroke="#bae6fd" stroke-width="1.5"/>' +
        '<polygon points="80,26 84,34 80,42 76,34" fill="#e0f2fe"/>'
      );
    }
    if (hatId === 'hat_phoenix') {
      return (
        '<path d="M54 64 L40 28 L64 46 L80 12 L96 46 L120 28 L106 64 Z" fill="#ff5722" stroke="#fde047" stroke-width="1.6"/>' +
        '<path d="M62 60 L54 42 L72 52 L80 28 L88 52 L106 42 L98 60 Z" fill="#fbbf24"/>' +
        '<circle cx="80" cy="52" r="4.2" fill="#fef08a" stroke="#b91c1c" stroke-width="1.2"/>'
      );
    }
    return `<path d="M46 76 Q42 50 72 34 L94 16 L88 46 Q104 54 100 78 Z" fill="${r.shoulder}" stroke="${r.trim1}" stroke-width="1.5"/>`;
  }

  function renderStaffTop(staffId, orbGrad) {
    if (staffId === 'flame') {
      return (
        `<circle cx="122" cy="40" r="24" fill="url(#${orbGrad})"/>` +
        '<path d="M122 14 Q140 32 134 50 A12 12 0 0 1 110 50 Q104 32 122 14 Z" fill="#ff5722" stroke="#fde047" stroke-width="1.4"/>' +
        '<path d="M122 28 Q130 40 126 50 A5 5 0 0 1 118 50 Q114 40 122 28 Z" fill="#fef08a"/>'
      );
    }
    if (staffId === 'crescent') {
      return (
        `<circle cx="122" cy="40" r="22" fill="url(#${orbGrad})"/>` +
        '<path d="M126 18 A20 20 0 1 0 126 58 A14 14 0 1 1 126 18 Z" fill="#f5f3ff" stroke="#a855f7" stroke-width="1.5"/>' +
        '<circle cx="130" cy="38" r="3" fill="#fde047"/>'
      );
    }
    if (staffId === 'orb') {
      return (
        `<circle cx="122" cy="40" r="24" fill="url(#${orbGrad})"/>` +
        '<circle cx="122" cy="40" r="14" fill="#22c55e" stroke="#dcfce7" stroke-width="2"/>' +
        '<circle cx="117" cy="35" r="4" fill="#bbf7d0"/>'
      );
    }
    if (staffId === 'trident') {
      return (
        `<circle cx="122" cy="38" r="22" fill="url(#${orbGrad})"/>` +
        '<path d="M108 42 V24 L112 36 H119 L122 14 L125 36 H132 L136 24 V42 Q122 52 108 42 Z" fill="#facc15" stroke="#fef9c3" stroke-width="1.4"/>'
      );
    }
    if (staffId === 'staff_oak') {
      return (
        `<circle cx="122" cy="40" r="20" fill="url(#${orbGrad})"/>` +
        '<path d="M124 52 C110 48 106 24 126 18 C138 16 140 30 132 36" fill="none" stroke="#a16207" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M132 36 Q142 32 140 44 Q130 44 132 36 Z" fill="#4ade80" stroke="#166534" stroke-width="1.2"/>' +
        '<path d="M116 24 Q106 16 116 12 Q122 20 116 24 Z" fill="#86efac" stroke="#166534" stroke-width="1.1"/>'
      );
    }
    if (staffId === 'staff_frost') {
      return (
        `<circle cx="122" cy="38" r="24" fill="url(#${orbGrad})"/>` +
        '<polygon points="122,10 130,34 122,58 114,34" fill="#cffafe" stroke="#06b6d4" stroke-width="1.6"/>' +
        '<polygon points="106,26 118,38 114,48" fill="#67e8f9" stroke="#0e7490" stroke-width="1.2"/>' +
        '<polygon points="138,26 126,38 130,48" fill="#67e8f9" stroke="#0e7490" stroke-width="1.2"/>' +
        '<circle cx="122" cy="34" r="3" fill="#ffffff"/>'
      );
    }
    if (staffId === 'staff_eclipse') {
      return (
        `<circle cx="122" cy="38" r="25" fill="url(#${orbGrad})"/>` +
        '<circle cx="122" cy="38" r="15" fill="#0f172a" stroke="#f43f5e" stroke-width="2.6"/>' +
        '<circle cx="122" cy="38" r="20" fill="none" stroke="#fde047" stroke-width="1.6" stroke-dasharray="8 6"/>' +
        '<path d="M114 26 Q128 20 136 32" fill="none" stroke="#fb7185" stroke-width="2.4" stroke-linecap="round"/>'
      );
    }
    return (
      `<circle cx="122" cy="40" r="24" fill="url(#${orbGrad})"/>` +
      '<polygon points="122,22 132,40 122,58 112,40" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>' +
      '<circle cx="122" cy="40" r="5" fill="#ffffff"/>'
    );
  }

  function staffGlowColor(staffId) {
    if (staffId === 'flame') return '#ff5722';
    if (staffId === 'crescent') return '#c084fc';
    if (staffId === 'orb') return '#4ade80';
    if (staffId === 'trident') return '#facc15';
    if (staffId === 'staff_oak') return '#a3e635';
    if (staffId === 'staff_frost') return '#67e8f9';
    if (staffId === 'staff_eclipse') return '#f43f5e';
    return '#38bdf8';
  }

  function renderAvatarSvg(avatar, options = {}) {
    const a = avatar && typeof avatar === 'object' ? avatar : {};
    const robeId = Object.prototype.hasOwnProperty.call(ROBES, a.robe) ? a.robe : 'cobalt';
    const hatId = a.hat || 'classic';
    const staffId = a.staff || 'diamond';
    const auraId = a.aura || 'arcane';
    const facing = options.facing === 'left' ? 'left' : 'right';
    const r = ROBES[robeId];

    const robeGrad = nextId('av_robe');
    const trimGrad = nextId('av_trim');
    const orbGrad = nextId('av_orb');
    const auraGrad = nextId('av_aura');
    const aColor = auraColor(auraId);
    const sColor = staffGlowColor(staffId);

    const flipOpen = facing === 'left' ? '<g transform="translate(180 0) scale(-1 1)">' : '<g>';

    return (
      `<svg class="sf-mage-svg" viewBox="0 0 180 190" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
        '<defs>' +
          `<linearGradient id="${robeGrad}" x1="0" y1="0" x2="1" y2="1">` +
            `<stop offset="0%" stop-color="${r.main1}"/>` +
            `<stop offset="55%" stop-color="${r.main2}"/>` +
            `<stop offset="100%" stop-color="${r.main3}"/>` +
          '</linearGradient>' +
          `<linearGradient id="${trimGrad}" x1="0" y1="0" x2="0" y2="1">` +
            `<stop offset="0%" stop-color="${r.trim1}"/>` +
            `<stop offset="100%" stop-color="${r.trim2}"/>` +
          '</linearGradient>' +
          `<radialGradient id="${orbGrad}" cx="50%" cy="50%" r="50%">` +
            '<stop offset="0%" stop-color="#ffffff"/>' +
            `<stop offset="48%" stop-color="${sColor}"/>` +
            `<stop offset="100%" stop-color="${sColor}" stop-opacity="0"/>` +
          '</radialGradient>' +
          `<radialGradient id="${auraGrad}" cx="50%" cy="52%" r="50%">` +
            `<stop offset="0%" stop-color="${aColor}" stop-opacity="0.46"/>` +
            `<stop offset="100%" stop-color="${aColor}" stop-opacity="0"/>` +
          '</radialGradient>' +
        '</defs>' +
        flipOpen +
          renderAura(auraId, auraGrad) +
          `<path d="M40 172 L52 94 L98 94 L112 172 Z" fill="url(#${robeGrad})" stroke="#0f172a" stroke-width="2"/>` +
          `<path d="M56 172 L68 96 L82 96 L94 172 Z" fill="${r.inner}"/>` +
          `<path d="M72 96 L78 96 L82 172 L68 172 Z" fill="url(#${trimGrad})" opacity="0.88"/>` +
          renderRobeDetail(robeId) +
          `<path d="M46 102 Q74 86 102 100 L118 118 Q98 122 86 112 L52 122 Z" fill="${r.shoulder}" stroke="${r.trim1}" stroke-width="1.4"/>` +
          renderHat(hatId, r) +
          '<ellipse cx="80" cy="68" rx="16" ry="17" fill="#0c1222"/>' +
          `<circle cx="80" cy="66" r="3.4" fill="${r.eye1}"/>` +
          `<circle cx="90" cy="66" r="3.2" fill="${r.eye2}"/>` +
          `<path d="M96 106 L124 96 L128 106 L100 118 Z" fill="${r.shoulder}"/>` +
          '<line x1="138" y1="170" x2="124" y2="48" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>' +
          '<line x1="138" y1="170" x2="124" y2="48" stroke="#b45309" stroke-width="2.5" stroke-linecap="round"/>' +
          renderStaffTop(staffId, orbGrad) +
        '</g>' +
      '</svg>'
    );
  }

  window.SpellForgeAvatar = { renderAvatarSvg };
})();
