(function () {
  let svgUid = 0;

  const ELEMENT_COLORS = {
    FIRE: '#ff5722',
    WATER: '#00d2ff',
    EARTH: '#4ade80',
    AIR: '#c084fc'
  };

  function nextId(prefix) {
    svgUid += 1;
    return `${prefix}_${svgUid}`;
  }

  function renderFireball() {
    const sky = nextId('fb_sky');
    const core = nextId('fb_core');
    const trail = nextId('fb_trail');
    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="${sky}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1b0908"/>
            <stop offset="60%" stop-color="#45150c"/>
            <stop offset="100%" stop-color="#7c210f"/>
          </linearGradient>
          <linearGradient id="${trail}" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stop-color="#ff3d00" stop-opacity="0"/>
            <stop offset="55%" stop-color="#ff6d00" stop-opacity="0.85"/>
            <stop offset="100%" stop-color="#ffe082" stop-opacity="1"/>
          </linearGradient>
          <radialGradient id="${core}" cx="45%" cy="45%" r="55%">
            <stop offset="0%" stop-color="#fff8e1"/>
            <stop offset="40%" stop-color="#ffca28"/>
            <stop offset="75%" stop-color="#ff5722"/>
            <stop offset="100%" stop-color="#b71c1c"/>
          </radialGradient>
        </defs>
        <rect width="120" height="100" fill="url(#${sky})"/>
        <path d="M4 90 Q34 62 72 48 L88 26 Q54 34 22 58 Q10 70 4 90 Z" fill="url(#${trail})" opacity="0.9"/>
        <path d="M16 92 Q48 72 80 50 Q58 46 36 62 Z" fill="#ff3d00" opacity="0.65"/>
        <circle cx="80" cy="36" r="24" fill="#ff5722" opacity="0.28"/>
        <circle cx="80" cy="36" r="17" fill="url(#${core})"/>
        <circle cx="75" cy="31" r="6" fill="#fffde7" opacity="0.9"/>
        <circle cx="30" cy="48" r="2.2" fill="#ffd54f"/>
        <circle cx="48" cy="32" r="1.8" fill="#ffab40"/>
        <circle cx="22" cy="70" r="2" fill="#ff7043"/>
        <circle cx="62" cy="64" r="2.4" fill="#ffd54f"/>
        <circle cx="98" cy="20" r="1.8" fill="#fff59d"/>
      </svg>
    `;
  }

  function renderInfernoBurst() {
    const sky = nextId('ib_sky');
    const lava = nextId('ib_lava');
    const plume = nextId('ib_plume');
    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#19080c"/>
            <stop offset="55%" stop-color="#4e1612"/>
            <stop offset="100%" stop-color="#9a270e"/>
          </linearGradient>
          <linearGradient id="${lava}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fff59d"/>
            <stop offset="45%" stop-color="#ff8f00"/>
            <stop offset="100%" stop-color="#d50000"/>
          </linearGradient>
          <radialGradient id="${plume}" cx="50%" cy="65%" r="55%">
            <stop offset="0%" stop-color="#ffca28"/>
            <stop offset="55%" stop-color="#e65100"/>
            <stop offset="100%" stop-color="#3e2723" stop-opacity="0.35"/>
          </radialGradient>
        </defs>
        <rect width="120" height="100" fill="url(#${sky})"/>
        <ellipse cx="60" cy="24" rx="40" ry="22" fill="url(#${plume})" opacity="0.85"/>
        <path d="M50 56 Q44 30 34 18 Q54 34 60 6 Q66 34 86 18 Q76 30 70 56 Z" fill="url(#${lava})"/>
        <path d="M8 100 L44 52 L54 58 L66 58 L76 52 L112 100 Z" fill="#211414"/>
        <path d="M44 52 L54 58 L50 76 L38 100 L30 100 L42 74 Z" fill="#ff5722"/>
        <path d="M66 58 L76 52 L82 72 L94 100 L85 100 L73 74 Z" fill="#ff6d00"/>
        <path d="M56 58 L64 58 L67 84 L60 100 L54 84 Z" fill="url(#${lava})"/>
        <path d="M24 38 Q30 22 44 26" fill="none" stroke="#ffab40" stroke-width="2" stroke-linecap="round"/>
        <path d="M96 36 Q90 22 76 26" fill="none" stroke="#ffab40" stroke-width="2" stroke-linecap="round"/>
        <circle cx="26" cy="18" r="2.2" fill="#ffe082"/>
        <circle cx="94" cy="16" r="2.4" fill="#ffd54f"/>
        <circle cx="44" cy="10" r="1.8" fill="#ff7043"/>
        <circle cx="78" cy="10" r="2" fill="#fff176"/>
      </svg>
    `;
  }

  function renderHealingRain() {
    const sky = nextId('hr_sky');
    const halo = nextId('hr_halo');
    const leaf = nextId('hr_leaf');
    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0a2233"/>
            <stop offset="65%" stop-color="#0e3c47"/>
            <stop offset="100%" stop-color="#134e3e"/>
          </linearGradient>
          <radialGradient id="${halo}" cx="50%" cy="68%" r="42%">
            <stop offset="0%" stop-color="#a7f3d0" stop-opacity="0.7"/>
            <stop offset="55%" stop-color="#34d399" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#00d2ff" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="${leaf}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#bbf7d0"/>
            <stop offset="100%" stop-color="#22c55e"/>
          </linearGradient>
        </defs>
        <rect width="120" height="100" fill="url(#${sky})"/>
        <rect width="120" height="100" fill="url(#${halo})"/>
        <ellipse cx="60" cy="86" rx="46" ry="12" fill="#0d2c28"/>
        <ellipse cx="60" cy="84" rx="22" ry="5" fill="none" stroke="#67e8f9" stroke-width="1.4" opacity="0.65"/>
        <ellipse cx="60" cy="84" rx="34" ry="8" fill="none" stroke="#34d399" stroke-width="1" opacity="0.4"/>
        <path d="M60 83 Q60 64 60 52" fill="none" stroke="#4ade80" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M60 66 Q42 62 39 46 Q56 48 60 64 Z" fill="url(#${leaf})"/>
        <path d="M60 60 Q79 56 83 39 Q65 42 60 58 Z" fill="url(#${leaf})"/>
        <path d="M60 52 Q52 38 60 30 Q68 38 60 52 Z" fill="#a7f3d0"/>
        <g stroke="#7dd3fc" stroke-width="2" stroke-linecap="round" opacity="0.9">
          <line x1="22" y1="8" x2="19" y2="20"/>
          <line x1="38" y1="16" x2="35" y2="30"/>
          <line x1="52" y1="6" x2="49" y2="18"/>
          <line x1="72" y1="12" x2="69" y2="26"/>
          <line x1="88" y1="6" x2="85" y2="20"/>
          <line x1="102" y1="18" x2="99" y2="32"/>
          <line x1="28" y1="40" x2="25" y2="54"/>
          <line x1="94" y1="44" x2="91" y2="58"/>
        </g>
        <circle cx="48" cy="40" r="2" fill="#d1fae5"/>
        <circle cx="74" cy="36" r="1.8" fill="#a5f3fc"/>
        <circle cx="60" cy="24" r="2.2" fill="#ecfdf5"/>
      </svg>
    `;
  }

  function renderTidalWave() {
    const sky = nextId('tw_sky');
    const wave = nextId('tw_wave');
    const deep = nextId('tw_deep');
    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#071324"/>
            <stop offset="100%" stop-color="#0f3454"/>
          </linearGradient>
          <linearGradient id="${wave}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#67e8f9"/>
            <stop offset="45%" stop-color="#0284c7"/>
            <stop offset="100%" stop-color="#1e3a8a"/>
          </linearGradient>
          <linearGradient id="${deep}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0369a1"/>
            <stop offset="100%" stop-color="#0b1f3b"/>
          </linearGradient>
        </defs>
        <rect width="120" height="100" fill="url(#${sky})"/>
        <circle cx="96" cy="22" r="12" fill="#bae6fd" opacity="0.22"/>
        <path d="M0 78 Q22 70 42 52 Q62 12 96 18 Q106 20 110 30 Q92 26 84 38 Q78 52 96 62 L120 68 L120 100 L0 100 Z" fill="url(#${wave})"/>
        <path d="M0 84 Q36 80 62 66 Q90 54 120 76 L120 100 L0 100 Z" fill="url(#${deep})" opacity="0.9"/>
        <path d="M52 46 Q68 18 96 20 Q105 22 108 29 Q94 21 80 30 Q68 38 66 52" fill="none" stroke="#e0f2fe" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M22 72 Q46 58 64 42" fill="none" stroke="#7dd3fc" stroke-width="2" opacity="0.7" stroke-linecap="round"/>
        <circle cx="88" cy="36" r="2.6" fill="#f0f9ff"/>
        <circle cx="98" cy="40" r="2" fill="#e0f2fe"/>
        <circle cx="106" cy="22" r="2.2" fill="#f0f9ff"/>
        <circle cx="76" cy="14" r="1.8" fill="#bae6fd"/>
        <circle cx="56" cy="26" r="1.6" fill="#e0f2fe"/>
      </svg>
    `;
  }

  function renderEarthenRampart() {
    const sky = nextId('er_sky');
    const stone = nextId('er_stone');
    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#141e16"/>
            <stop offset="65%" stop-color="#293b25"/>
            <stop offset="100%" stop-color="#455033"/>
          </linearGradient>
          <linearGradient id="${stone}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#a8a29e"/>
            <stop offset="100%" stop-color="#57534e"/>
          </linearGradient>
        </defs>
        <rect width="120" height="100" fill="url(#${sky})"/>
        <rect x="0" y="82" width="120" height="18" fill="#1e291b"/>
        <path d="M12 86 L12 34 L28 34 L28 42 L42 42 L42 30 L58 30 L58 42 L72 42 L72 30 L88 30 L88 42 L96 42 L96 34 L108 34 L108 86 Z" fill="url(#${stone})" stroke="#292524" stroke-width="2"/>
        <g stroke="#292524" stroke-width="1.6">
          <line x1="12" y1="54" x2="108" y2="54"/>
          <line x1="12" y1="70" x2="108" y2="70"/>
          <line x1="36" y1="42" x2="36" y2="54"/>
          <line x1="64" y1="42" x2="64" y2="54"/>
          <line x1="90" y1="42" x2="90" y2="54"/>
          <line x1="26" y1="54" x2="26" y2="70"/>
          <line x1="52" y1="54" x2="52" y2="70"/>
          <line x1="78" y1="54" x2="78" y2="70"/>
          <line x1="40" y1="70" x2="40" y2="86"/>
          <line x1="66" y1="70" x2="66" y2="86"/>
          <line x1="92" y1="70" x2="92" y2="86"/>
        </g>
        <path d="M12 86 Q28 76 48 84 Q72 74 96 84 Q108 80 120 86 L120 100 L0 100 L0 86 Z" fill="#15803d"/>
        <path d="M18 34 L26 34 L26 39 L18 38 Z" fill="#4ade80" opacity="0.6"/>
        <path d="M74 30 L85 30 L85 35 L74 34 Z" fill="#4ade80" opacity="0.55"/>
        <path d="M44 54 L54 54 L52 59 L42 58 Z" fill="#22c55e" opacity="0.5"/>
      </svg>
    `;
  }

  function renderStoneBarrier() {
    const sky = nextId('sb_sky');
    const dome = nextId('sb_dome');
    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0f1b18"/>
            <stop offset="100%" stop-color="#22362a"/>
          </linearGradient>
          <radialGradient id="${dome}" cx="50%" cy="42%" r="55%">
            <stop offset="0%" stop-color="#86efac" stop-opacity="0.35"/>
            <stop offset="65%" stop-color="#4ade80" stop-opacity="0.12"/>
            <stop offset="100%" stop-color="#14532d" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="120" height="100" fill="url(#${sky})"/>
        <circle cx="60" cy="64" r="46" fill="url(#${dome})"/>
        <path d="M14 82 A46 48 0 0 1 106 82 Z" fill="#44403c" stroke="#86efac" stroke-width="2.2"/>
        <path d="M22 82 Q24 54 44 46 L52 60 L38 82 Z" fill="#78716c" stroke="#1c1917" stroke-width="1.6"/>
        <path d="M44 46 Q60 36 76 46 L68 62 L52 60 Z" fill="#a8a29e" stroke="#1c1917" stroke-width="1.6"/>
        <path d="M76 46 Q96 54 98 82 L82 82 L68 62 Z" fill="#78716c" stroke="#1c1917" stroke-width="1.6"/>
        <path d="M38 82 L52 60 L68 62 L82 82 Z" fill="#57534e" stroke="#1c1917" stroke-width="1.6"/>
        <path d="M44 46 L52 60 L68 62 L76 46" fill="none" stroke="#86efac" stroke-width="1.4" opacity="0.85"/>
        <path d="M52 60 L38 82 M68 62 L82 82" fill="none" stroke="#4ade80" stroke-width="1.3" opacity="0.75"/>
        <rect x="0" y="82" width="120" height="18" fill="#1b261d"/>
        <path d="M6 82 L114 82" stroke="#4ade80" stroke-width="2" opacity="0.7"/>
      </svg>
    `;
  }

  function renderWindSlash() {
    const sky = nextId('ws_sky');
    const blade = nextId('ws_blade');
    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="${sky}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#130d24"/>
            <stop offset="100%" stop-color="#2e1a4a"/>
          </linearGradient>
          <linearGradient id="${blade}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f5f3ff"/>
            <stop offset="55%" stop-color="#d8b4fe"/>
            <stop offset="100%" stop-color="#9333ea" stop-opacity="0.2"/>
          </linearGradient>
        </defs>
        <rect width="120" height="100" fill="url(#${sky})"/>
        <path d="M16 74 Q58 20 108 16 Q72 34 38 78 Q24 84 16 74 Z" fill="url(#${blade})"/>
        <path d="M12 52 Q42 18 78 14 Q48 30 24 58 Z" fill="#e9d5ff" opacity="0.65"/>
        <path d="M34 86 Q68 46 110 42 Q80 56 54 88 Z" fill="#c084fc" opacity="0.75"/>
        <g stroke="#f3e8ff" stroke-width="1.5" stroke-linecap="round" opacity="0.65">
          <line x1="10" y1="30" x2="38" y2="18"/>
          <line x1="66" y1="86" x2="104" y2="66"/>
          <line x1="82" y1="90" x2="112" y2="76"/>
        </g>
        <circle cx="94" cy="24" r="2" fill="#ffffff"/>
        <circle cx="30" cy="70" r="1.8" fill="#e9d5ff"/>
      </svg>
    `;
  }

  function renderCycloneStriker() {
    const sky = nextId('cs_sky');
    const swirl = nextId('cs_swirl');
    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#19102e"/>
            <stop offset="65%" stop-color="#2c1d4c"/>
            <stop offset="100%" stop-color="#1c1428"/>
          </linearGradient>
          <linearGradient id="${swirl}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#7e22ce"/>
            <stop offset="50%" stop-color="#f3e8ff"/>
            <stop offset="100%" stop-color="#6b21a8"/>
          </linearGradient>
        </defs>
        <rect width="120" height="100" fill="url(#${sky})"/>
        <ellipse cx="60" cy="14" rx="46" ry="12" fill="#1e1338" opacity="0.9"/>
        <g fill="none" stroke="url(#${swirl})" stroke-linecap="round">
          <ellipse cx="60" cy="20" rx="34" ry="7" stroke-width="5"/>
          <ellipse cx="58" cy="31" rx="28" ry="6" stroke-width="4.5"/>
          <ellipse cx="62" cy="43" rx="22" ry="5" stroke-width="4"/>
          <ellipse cx="58" cy="54" rx="17" ry="4.2" stroke-width="3.6"/>
          <ellipse cx="62" cy="65" rx="12" ry="3.4" stroke-width="3.2"/>
          <ellipse cx="60" cy="75" rx="8" ry="2.6" stroke-width="2.8"/>
        </g>
        <path d="M56 76 Q60 84 64 76" fill="none" stroke="#e9d5ff" stroke-width="2"/>
        <ellipse cx="60" cy="86" rx="26" ry="5" fill="#4c1d95" opacity="0.55"/>
        <rect x="20" y="38" width="6" height="3" transform="rotate(-24 23 39)" fill="#d8b4fe"/>
        <rect x="92" y="48" width="7" height="3" transform="rotate(18 95 49)" fill="#c084fc"/>
        <rect x="86" y="28" width="5" height="2.5" transform="rotate(-35 88 29)" fill="#f3e8ff"/>
        <circle cx="34" cy="58" r="2" fill="#e9d5ff"/>
      </svg>
    `;
  }

  function renderFallbackEmblem(element) {
    const color = ELEMENT_COLORS[element] || '#a855f7';
    let glyph = '<polygon points="60,22 72,48 98,50 76,66 84,90 60,74 36,90 44,66 22,50 48,48" fill="none" stroke="' + color + '" stroke-width="4"/>';

    if (element === 'FIRE') {
      glyph = `<path d="M60 16 Q82 40 78 64 Q74 84 60 84 Q46 84 42 64 Q38 44 60 16 Z" fill="${color}" opacity="0.88"/>
               <path d="M60 40 Q70 54 68 68 Q66 76 60 76 Q54 76 52 68 Q50 56 60 40 Z" fill="#fef08a"/>`;
    } else if (element === 'WATER') {
      glyph = `<path d="M60 18 Q84 52 80 68 A20 20 0 0 1 40 68 Q36 52 60 18 Z" fill="${color}" opacity="0.9"/>
               <path d="M52 60 Q54 72 64 74" fill="none" stroke="#e0f2fe" stroke-width="3" stroke-linecap="round"/>`;
    } else if (element === 'EARTH') {
      glyph = `<polygon points="60,18 86,36 78,74 60,84 42,74 34,36" fill="${color}" opacity="0.8"/>
               <polygon points="60,28 74,40 68,66 60,72 52,66 46,40" fill="#dcfce7" opacity="0.55"/>`;
    } else if (element === 'AIR') {
      glyph = `<path d="M24 46 Q56 20 96 42" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round"/>
               <path d="M28 62 Q60 40 92 60" fill="none" stroke="#f3e8ff" stroke-width="4.5" stroke-linecap="round"/>
               <path d="M36 76 Q60 62 84 74" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>`;
    }

    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <rect width="120" height="100" fill="#0f111a"/>
        ${glyph}
      </svg>
    `;
  }

  const ART_BY_ID = {
    1: renderFireball,
    2: renderInfernoBurst,
    3: renderHealingRain,
    4: renderTidalWave,
    5: renderEarthenRampart,
    6: renderStoneBarrier,
    7: renderWindSlash,
    8: renderCycloneStriker
  };

  const ELEMENT_PALETTES = {
    FIRE: [
      ['#1a0808', '#4c140e', '#ff5722', '#ffd54f'],
      ['#1d0710', '#5e1620', '#ff3d00', '#ffab40'],
      ['#180904', '#4a210a', '#fb923c', '#fef08a']
    ],
    WATER: [
      ['#061423', '#0d3d5c', '#00d2ff', '#bae6fd'],
      ['#081826', '#0e4750', '#2dd4bf', '#ccfbf1'],
      ['#081129', '#1e3a8a', '#38bdf8', '#e0f2fe']
    ],
    EARTH: [
      ['#0e1b13', '#234229', '#4ade80', '#dcfce7'],
      ['#17150f', '#3d3324', '#a3e635', '#fef3c7'],
      ['#111a17', '#26423a', '#34d399', '#d1fae5']
    ],
    AIR: [
      ['#120b24', '#331c5c', '#c084fc', '#f5f3ff'],
      ['#0e1026', '#2e225e', '#818cf8', '#e0e7ff'],
      ['#1b0b26', '#4d1a5e', '#e879f9', '#fae8ff']
    ]
  };

  function effectMotif(effectType, accent, hi, seed) {
    const rot = (seed % 5) * 6 - 12;
    const sc = (0.9 + ((seed >> 3) % 4) * 0.08).toFixed(2);
    let inner = '';
    if (effectType === 'DAMAGE') {
      inner = `<polygon points="60,12 72,38 98,38 77,54 85,82 60,65 35,82 43,54 22,38 48,38" fill="${accent}" stroke="${hi}" stroke-width="2"/>
               <circle cx="60" cy="49" r="10" fill="${hi}"/>`;
    } else if (effectType === 'PIERCE') {
      inner = `<circle cx="60" cy="50" r="22" fill="none" stroke="${accent}" stroke-width="4" stroke-dasharray="14 8" opacity="0.7"/>
               <path d="M14 78 L98 16 L84 44 L106 24 L42 84 Z" fill="${hi}" stroke="${accent}" stroke-width="2"/>`;
    } else if (effectType === 'DRAIN') {
      inner = `<circle cx="60" cy="50" r="14" fill="${accent}" stroke="${hi}" stroke-width="2.5"/>
               <path d="M18 50 Q38 14 60 36 T102 50" fill="none" stroke="${hi}" stroke-width="3.5" stroke-linecap="round"/>
               <path d="M18 50 Q38 86 60 64 T102 50" fill="none" stroke="${accent}" stroke-width="3.5" stroke-linecap="round"/>`;
    } else if (effectType === 'BURN') {
      inner = `<path d="M40 82 Q24 54 44 30 Q48 48 56 42 Q50 22 68 12 Q64 34 76 32 Q94 52 78 82 Z" fill="${accent}" stroke="${hi}" stroke-width="2"/>
               <path d="M50 82 Q44 64 60 44 Q76 64 70 82 Z" fill="${hi}"/>`;
    } else if (effectType === 'HEAL') {
      inner = `<circle cx="60" cy="50" r="26" fill="${accent}" opacity="0.24"/>
               <path d="M51 22 H69 V41 H88 V59 H69 V78 H51 V59 H32 V41 H51 Z" fill="${accent}" stroke="${hi}" stroke-width="2"/>`;
    } else if (effectType === 'SHIELD') {
      inner = `<path d="M60 12 L94 26 V54 Q90 78 60 90 Q30 78 26 54 V26 Z" fill="${accent}" opacity="0.72" stroke="${hi}" stroke-width="3"/>
               <path d="M60 22 L82 32 V52 Q79 68 60 78 Z" fill="${hi}" opacity="0.35"/>`;
    } else if (effectType === 'DRAW') {
      inner = `<rect x="26" y="28" width="28" height="40" rx="4" transform="rotate(-16 40 48)" fill="${accent}" stroke="${hi}" stroke-width="2"/>
               <rect x="46" y="22" width="28" height="40" rx="4" fill="${hi}" opacity="0.92" stroke="${accent}" stroke-width="2"/>
               <rect x="64" y="28" width="28" height="40" rx="4" transform="rotate(16 78 48)" fill="${accent}" stroke="${hi}" stroke-width="2"/>`;
    } else if (effectType === 'MANA') {
      inner = `<polygon points="60,12 80,50 60,88 40,50" fill="${accent}" stroke="${hi}" stroke-width="2.5"/>
               <polygon points="30,36 40,54 30,72 20,54" fill="${hi}" opacity="0.8"/>
               <polygon points="90,34 100,52 90,70 80,52" fill="${hi}" opacity="0.8"/>`;
    } else {
      inner = `<polygon points="60,18 82,50 60,82 38,50" fill="${accent}" stroke="${hi}" stroke-width="2"/>`;
    }
    return `<g transform="translate(60 50) rotate(${rot}) scale(${sc}) translate(-60 -50)">${inner}</g>`;
  }

  function renderGeneratedArt(card) {
    const id = Number(card.id) || 0;
    const seed = (Math.imul(id, 2654435761) >>> 0);
    const palettes = ELEMENT_PALETTES[card.element] || ELEMENT_PALETTES.AIR;
    const [bg1, bg2, accent, hi] = palettes[id % palettes.length];
    const gradId = nextId('gen_bg');
    const glowId = nextId('gen_glow');
    const angle = (id * 37) % 360;
    const gx = 24 + ((seed % 7) * 12);
    const gy = 20 + (((seed >> 4) % 5) * 14);
    const shapeMode = id % 6;

    let backdrop = '';
    if (shapeMode === 0) {
      backdrop = `<circle cx="${gx}" cy="${gy}" r="${26 + (id % 5) * 4}" fill="url(#${glowId})"/>
                  <path d="M0 82 Q30 ${62 + (id % 12)} 60 76 T120 72 V100 H0 Z" fill="${bg1}" opacity="0.85"/>`;
    } else if (shapeMode === 1) {
      backdrop = `<circle cx="60" cy="50" r="${28 + (id % 4) * 5}" fill="none" stroke="${hi}" stroke-width="1.4" opacity="0.32" stroke-dasharray="${4 + (id % 6)} 6"/>
                  <path d="M0 86 L${25 + (id % 18)} 60 L${58 + (id % 10)} 78 L92 54 L120 82 V100 H0 Z" fill="${bg1}" opacity="0.82"/>`;
    } else if (shapeMode === 2) {
      backdrop = `<polygon points="60,50 0,${10 + (id % 30)} 0,${40 + (id % 25)}" fill="${accent}" opacity="0.16"/>
                  <polygon points="60,50 120,${15 + (id % 30)} 120,${50 + (id % 20)}" fill="${hi}" opacity="0.14"/>`;
    } else if (shapeMode === 3) {
      backdrop = `<ellipse cx="60" cy="${68 - (id % 18)}" rx="${42 + (id % 12)}" ry="${14 + (id % 8)}" fill="none" stroke="${accent}" stroke-width="1.8" opacity="0.38"/>
                  <ellipse cx="60" cy="${50 + (id % 12)}" rx="${24 + (id % 10)}" ry="${8 + (id % 5)}" fill="none" stroke="${hi}" stroke-width="1.2" opacity="0.32"/>`;
    } else if (shapeMode === 4) {
      backdrop = `<g stroke="${hi}" stroke-width="1.2" opacity="0.22">
                    <line x1="${(id * 11) % 60}" y1="0" x2="${60 + ((id * 7) % 50)}" y2="100"/>
                    <line x1="${60 + ((id * 13) % 60)}" y1="0" x2="${(id * 5) % 50}" y2="100"/>
                  </g>`;
    } else {
      backdrop = `<rect x="${12 + (id % 14)}" y="${12 + (id % 10)}" width="${96 - (id % 20)}" height="${76 - (id % 16)}" rx="12" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.28" transform="rotate(${(id % 9) - 4} 60 50)"/>`;
    }

    let sparks = '';
    for (let i = 0; i < 4; i++) {
      const s = (Math.imul(id + i + 1, 1597334677) >>> 0);
      const cx = 10 + (s % 100);
      const cy = 10 + ((s >> 8) % 80);
      const r = (1.1 + ((s >> 16) % 15) / 10).toFixed(1);
      sparks += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${i % 2 === 0 ? hi : accent}" opacity="0.78"/>`;
    }

    const x1 = angle < 180 ? 0 : 1;
    const y1 = angle % 180 < 90 ? 0 : 1;
    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="${x1}" y1="${y1}" x2="${1 - x1}" y2="${1 - y1}">
            <stop offset="0%" stop-color="${bg1}"/>
            <stop offset="65%" stop-color="${bg2}"/>
            <stop offset="100%" stop-color="${accent}" stop-opacity="0.65"/>
          </linearGradient>
          <radialGradient id="${glowId}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="${hi}" stop-opacity="0.5"/>
            <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="120" height="100" fill="url(#${gradId})"/>
        ${backdrop}
        ${sparks}
        ${effectMotif(card.effectType, accent, hi, seed)}
      </svg>
    `;
  }

  function getCardArtSvg(card) {
    if (card && Object.prototype.hasOwnProperty.call(ART_BY_ID, card.id)) {
      return ART_BY_ID[card.id]();
    }
    if (card && Number.isInteger(card.id) && card.id >= 9 && card.id <= 80) {
      return renderGeneratedArt(card);
    }
    return renderFallbackEmblem(card && card.element);
  }

  window.SpellForgeCardArt = {
    getCardArtSvg,
    ELEMENT_COLORS
  };
})();
