(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const ELEMENT_COLORS = (window.SpellForgeCardArt && window.SpellForgeCardArt.ELEMENT_COLORS) || {
    FIRE: '#ff5722',
    WATER: '#00d2ff',
    EARTH: '#4ade80',
    AIR: '#c084fc'
  };

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function getCenter(el) {
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      width: rect.width,
      height: rect.height,
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom
    };
  }

  function createEl(tag, className, styles) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (styles) Object.assign(el.style, styles);
    return el;
  }

  function createSvg(viewBox, width, height, innerMarkup) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    svg.setAttribute('aria-hidden', 'true');
    svg.style.display = 'block';
    svg.style.overflow = 'visible';
    svg.innerHTML = innerMarkup;
    return svg;
  }

  function animateSafe(el, keyframes, options) {
    if (!el || typeof el.animate !== 'function') {
      return Promise.resolve();
    }
    const anim = el.animate(keyframes, options);
    return anim.finished.catch(() => {});
  }

  function trackCleanup(nodes, node) {
    nodes.push(node);
    return node;
  }

  function cleanupNodes(nodes) {
    for (const node of nodes) {
      if (node && node.parentNode) {
        node.parentNode.removeChild(node);
      }
    }
    nodes.length = 0;
  }

  // 1. Fireball: spinning fireball with ember trail, then explosion (~850ms)
  async function playFireball(ctx) {
    const { ownerMage, targetMage, vfxLayer, onImpact, reduced } = ctx;
    if (reduced) {
      if (onImpact) onImpact();
      await delay(300);
      return;
    }

    const nodes = [];
    try {
      const start = getCenter(ownerMage);
      const end = getCenter(targetMage);
      const dx = end.x - start.x;
      const dy = end.y - start.y;

      const orb = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
        left: `${start.x}px`,
        top: `${start.y}px`,
        width: '54px',
        height: '54px',
        transform: 'translate(-50%, -50%)'
      }));
      orb.appendChild(createSvg('0 0 60 60', 54, 54,
        '<circle cx="30" cy="30" r="24" fill="#ff3d00" opacity="0.35"/>' +
        '<path d="M30 4 Q48 16 48 34 Q42 54 24 52 Q6 44 12 22 Q18 10 30 4 Z" fill="#ff6d00"/>' +
        '<path d="M30 12 Q44 22 40 36 Q32 46 20 40 Q14 28 30 12 Z" fill="#ffca28"/>' +
        '<circle cx="30" cy="31" r="9" fill="#fffde7"/>'
      ));
      vfxLayer.appendChild(orb);

      const trailCount = 8;
      for (let i = 0; i < trailCount; i++) {
        const t = i / trailCount;
        const ember = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${start.x + dx * t}px`,
          top: `${start.y + dy * t}px`,
          width: `${10 - t * 3}px`,
          height: `${10 - t * 3}px`,
          borderRadius: '9999px',
          background: i % 2 === 0 ? '#ffd54f' : '#ff5722',
          boxShadow: '0 0 10px #ff5722',
          opacity: '0',
          transform: 'translate(-50%, -50%)'
        }));
        vfxLayer.appendChild(ember);
        animateSafe(ember, [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(0.4)' },
          { opacity: 0.95, transform: 'translate(-50%, -50%) scale(1.2)', offset: 0.25 },
          { opacity: 0, transform: `translate(-50%, ${-50 - (i % 3) * 14 - 16}%) scale(0.2)` }
        ], { duration: 420, delay: i * 42, easing: 'ease-out', fill: 'forwards' });
      }

      await animateSafe(orb, [
        { transform: 'translate(-50%, -50%) scale(0.75) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.2) rotate(720deg)`, opacity: 1 }
      ], { duration: 430, easing: 'cubic-bezier(0.28, 0.04, 0.65, 1)', fill: 'forwards' });

      orb.remove();
      if (onImpact) onImpact();

      const boom = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
        left: `${end.x}px`,
        top: `${end.y}px`,
        width: '120px',
        height: '120px',
        borderRadius: '9999px',
        background: 'radial-gradient(circle, #fffde7 0%, #ffca28 28%, #ff5722 58%, transparent 80%)',
        boxShadow: '0 0 36px 12px rgba(255, 87, 34, 0.75)',
        transform: 'translate(-50%, -50%)'
      }));
      vfxLayer.appendChild(boom);

      const sparkPromises = [];
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 * i) / 8;
        const dist = 54 + (i % 2) * 16;
        const spark = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${end.x}px`,
          top: `${end.y}px`,
          width: '8px',
          height: '8px',
          borderRadius: '9999px',
          background: '#ffe082',
          boxShadow: '0 0 8px #ff5722',
          transform: 'translate(-50%, -50%)'
        }));
        vfxLayer.appendChild(spark);
        sparkPromises.push(animateSafe(spark, [
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1.1)' },
          { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.2)` }
        ], { duration: 380, easing: 'ease-out', fill: 'forwards' }));
      }

      await Promise.all([
        animateSafe(boom, [
          { opacity: 1, transform: 'translate(-50%, -50%) scale(0.35)' },
          { opacity: 0.9, transform: 'translate(-50%, -50%) scale(1.25)', offset: 0.45 },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(1.65)' }
        ], { duration: 390, easing: 'ease-out', fill: 'forwards' }),
        ...sparkPromises
      ]);
    } finally {
      cleanupNodes(nodes);
    }
  }

  // 2. Inferno Burst: ground cracks under target, volcano erupts, screen flash (~1050ms)
  async function playInfernoBurst(ctx) {
    const { targetMage, vfxLayer, onImpact, reduced } = ctx;
    if (reduced) {
      if (onImpact) onImpact();
      await delay(320);
      return;
    }

    const nodes = [];
    try {
      const target = getCenter(targetMage);
      const baseY = target.bottom - 6;

      const cracks = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
        left: `${target.x}px`,
        top: `${baseY}px`,
        width: '170px',
        height: '44px',
        transform: 'translate(-50%, -50%)'
      }));
      cracks.appendChild(createSvg('0 0 170 44', 170, 44,
        '<ellipse cx="85" cy="24" rx="74" ry="15" fill="#ff3d00" opacity="0.28"/>' +
        '<path d="M85 24 L26 14 M85 24 L18 32 M85 24 L144 12 M85 24 L152 34 M85 24 L68 40 M85 24 L106 6" fill="none" stroke="#ffab00" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M85 24 L42 18 M85 24 L128 18" fill="none" stroke="#fff59d" stroke-width="1.8" stroke-linecap="round"/>'
      ));
      vfxLayer.appendChild(cracks);

      await animateSafe(cracks, [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1.05)' }
      ], { duration: 300, easing: 'ease-out', fill: 'forwards' });

      const flash = trackCleanup(nodes, createEl('div', 'sf-spell-flash', {
        background: 'radial-gradient(circle at center, rgba(255, 224, 130, 0.55), rgba(255, 61, 0, 0.35))'
      }));
      vfxLayer.appendChild(flash);

      const volcano = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
        left: `${target.x}px`,
        top: `${baseY + 8}px`,
        width: '150px',
        height: '185px',
        transformOrigin: 'center bottom',
        transform: 'translate(-50%, -100%)'
      }));
      volcano.appendChild(createSvg('0 0 150 185', 150, 185,
        '<path d="M60 112 Q52 46 34 14 Q62 50 75 6 Q88 50 116 14 Q98 46 90 112 Z" fill="#ffca28" opacity="0.95"/>' +
        '<path d="M66 112 Q62 58 52 24 Q75 56 75 14 Q75 56 98 24 Q88 58 84 112 Z" fill="#fffde7"/>' +
        '<path d="M12 185 L54 106 L96 106 L138 185 Z" fill="#2b1715" stroke="#ff5722" stroke-width="2"/>' +
        '<path d="M56 106 L70 106 L62 185 L44 185 Z" fill="#ff5722"/>' +
        '<path d="M80 106 L94 106 L106 185 L88 185 Z" fill="#ff6d00"/>'
      ));
      vfxLayer.appendChild(volcano);

      if (onImpact) onImpact();

      await Promise.all([
        animateSafe(flash, [
          { opacity: 0 },
          { opacity: 0.9, offset: 0.2 },
          { opacity: 0 }
        ], { duration: 480, easing: 'ease-out', fill: 'forwards' }),
        animateSafe(volcano, [
          { opacity: 0, transform: 'translate(-50%, -70%) scaleY(0.15) scaleX(0.75)' },
          { opacity: 1, transform: 'translate(-50%, -100%) scaleY(1.06) scaleX(1.02)', offset: 0.35 },
          { opacity: 0.95, transform: 'translate(-50%, -100%) scaleY(1) scaleX(1)', offset: 0.65 },
          { opacity: 0, transform: 'translate(-50%, -104%) scaleY(1.08) scaleX(0.95)' }
        ], { duration: 720, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }),
        animateSafe(cracks, [
          { opacity: 1 },
          { opacity: 1, offset: 0.65 },
          { opacity: 0 }
        ], { duration: 720, fill: 'forwards' })
      ]);
    } finally {
      cleanupNodes(nodes);
    }
  }

  // 3. Healing Rain: cloud over caster, falling drops, green sparkles (~950ms)
  async function playHealingRain(ctx) {
    const { ownerMage, vfxLayer, onImpact, reduced } = ctx;
    if (reduced) {
      if (onImpact) onImpact();
      await delay(300);
      return;
    }

    const nodes = [];
    try {
      const caster = getCenter(ownerMage);
      const cloudY = Math.max(36, caster.top - 10);

      const cloud = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
        left: `${caster.x}px`,
        top: `${cloudY}px`,
        width: '132px',
        height: '58px',
        transform: 'translate(-50%, -50%)'
      }));
      cloud.appendChild(createSvg('0 0 132 58', 132, 58,
        '<ellipse cx="66" cy="36" rx="52" ry="16" fill="#0f766e" opacity="0.45"/>' +
        '<path d="M24 40 Q14 40 16 28 Q20 14 38 18 Q48 4 68 8 Q88 6 96 20 Q116 18 116 32 Q116 44 98 44 L28 44 Z" fill="#99f6e4" opacity="0.9"/>' +
        '<path d="M30 42 Q26 24 46 22 Q58 10 78 16 Q96 18 106 38 Z" fill="#ccfbf1" opacity="0.7"/>'
      ));
      vfxLayer.appendChild(cloud);

      const anims = [];
      anims.push(animateSafe(cloud, [
        { opacity: 0, transform: 'translate(-50%, -70%) scale(0.7)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.2 },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1.03)', offset: 0.78 },
        { opacity: 0, transform: 'translate(-50%, -62%) scale(0.85)' }
      ], { duration: 920, easing: 'ease-out', fill: 'forwards' }));

      for (let i = 0; i < 12; i++) {
        const offsetX = ((i % 6) - 2.5) * 18;
        const drop = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${caster.x + offsetX}px`,
          top: `${cloudY + 12}px`,
          width: '4px',
          height: '16px',
          borderRadius: '9999px',
          background: 'linear-gradient(180deg, #e0f2fe 0%, #34d399 100%)',
          boxShadow: '0 0 8px #5eead4',
          opacity: '0',
          transform: 'translate(-50%, 0)'
        }));
        vfxLayer.appendChild(drop);
        anims.push(animateSafe(drop, [
          { opacity: 0, transform: 'translate(-50%, 0)' },
          { opacity: 1, offset: 0.2 },
          { opacity: 0, transform: `translate(-50%, ${caster.height + 24}px)` }
        ], { duration: 480, delay: i * 40, easing: 'ease-in', fill: 'forwards' }));
      }

      if (onImpact) onImpact();

      for (let i = 0; i < 9; i++) {
        const ox = ((i % 5) - 2) * 24;
        const oy = ((i % 3) - 1) * 18;
        const sparkle = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${caster.x + ox}px`,
          top: `${caster.y + oy + 20}px`,
          width: '10px',
          height: '10px',
          background: '#4ade80',
          boxShadow: '0 0 12px #4ade80',
          transform: 'translate(-50%, -50%) rotate(45deg)',
          opacity: '0'
        }));
        vfxLayer.appendChild(sparkle);
        anims.push(animateSafe(sparkle, [
          { opacity: 0, transform: 'translate(-50%, 0) rotate(45deg) scale(0.4)' },
          { opacity: 1, transform: 'translate(-50%, -26px) rotate(135deg) scale(1.2)', offset: 0.45 },
          { opacity: 0, transform: 'translate(-50%, -62px) rotate(225deg) scale(0.3)' }
        ], { duration: 640, delay: 180 + i * 45, easing: 'ease-out', fill: 'forwards' }));
      }

      await Promise.all(anims);
    } finally {
      cleanupNodes(nodes);
    }
  }

  // 4. Tidal Wave: large wave sweeps across the field into the target (~950ms)
  async function playTidalWave(ctx) {
    const { isMine, ownerMage, targetMage, vfxLayer, onImpact, reduced } = ctx;
    if (reduced) {
      if (onImpact) onImpact();
      await delay(300);
      return;
    }

    const nodes = [];
    try {
      const start = getCenter(ownerMage);
      const end = getCenter(targetMage);
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const flip = isMine ? 1 : -1;

      const wave = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
        left: `${start.x}px`,
        top: `${start.y}px`,
        width: '132px',
        height: '126px',
        transform: `translate(-50%, -50%) scaleX(${flip})`
      }));
      wave.appendChild(createSvg('0 0 132 126', 132, 126,
        '<path d="M6 116 Q32 96 42 64 Q60 12 104 20 Q120 24 122 38 Q98 28 88 46 Q82 68 110 82 L126 116 Z" fill="#0284c7" opacity="0.92"/>' +
        '<path d="M18 116 Q46 98 60 72 Q76 34 106 38 Q90 54 96 76 L118 116 Z" fill="#0369a1" opacity="0.85"/>' +
        '<path d="M46 58 Q64 16 104 22 Q118 25 120 36 Q98 24 80 38" fill="none" stroke="#e0f2fe" stroke-width="6" stroke-linecap="round"/>' +
        '<circle cx="96" cy="48" r="4" fill="#f0f9ff"/>' +
        '<circle cx="114" cy="24" r="3.5" fill="#e0f2fe"/>'
      ));
      vfxLayer.appendChild(wave);

      await animateSafe(wave, [
        { opacity: 0.2, transform: `translate(-50%, -50%) scaleX(${flip}) scale(0.55)` },
        { opacity: 1, transform: `translate(calc(-50% + ${dx * 0.45}px), calc(-50% + ${dy * 0.45}px)) scaleX(${flip}) scale(1.12)`, offset: 0.45 },
        { opacity: 1, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scaleX(${flip}) scale(1.25)` }
      ], { duration: 560, easing: 'cubic-bezier(0.25, 0.08, 0.45, 1)', fill: 'forwards' });

      if (onImpact) onImpact();

      const splashAnims = [
        animateSafe(wave, [
          { opacity: 1, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scaleX(${flip}) scale(1.25)` },
          { opacity: 0, transform: `translate(calc(-50% + ${dx + flip * 24}px), calc(-50% + ${dy + 12}px)) scaleX(${flip * 1.4}) scaleY(0.4)` }
        ], { duration: 360, easing: 'ease-out', fill: 'forwards' })
      ];

      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI + (Math.PI * i) / 9;
        const dist = 46 + (i % 3) * 18;
        const droplet = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${end.x}px`,
          top: `${end.y}px`,
          width: '9px',
          height: '9px',
          borderRadius: '9999px',
          background: i % 2 === 0 ? '#e0f2fe' : '#38bdf8',
          boxShadow: '0 0 8px #00d2ff',
          transform: 'translate(-50%, -50%)'
        }));
        vfxLayer.appendChild(droplet);
        splashAnims.push(animateSafe(droplet, [
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
          { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.3)` }
        ], { duration: 360, easing: 'ease-out', fill: 'forwards' }));
      }

      await Promise.all(splashAnims);
    } finally {
      cleanupNodes(nodes);
    }
  }

  // 5. Earthen Rampart: stone bricks rise into a wall before the caster (~850ms)
  async function playEarthenRampart(ctx) {
    const { isMine, ownerMage, vfxLayer, onImpact, reduced } = ctx;
    if (reduced) {
      if (onImpact) onImpact();
      await delay(300);
      return;
    }

    const nodes = [];
    try {
      const caster = getCenter(ownerMage);
      const wallX = caster.x + (isMine ? 46 : -46);
      const wallBottom = caster.bottom - 4;

      const brickSpecs = [
        { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 },
        { row: 1, col: 0.35 }, { row: 1, col: 1.35 },
        { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 2 }
      ];
      const brickW = 26;
      const brickH = 18;
      const anims = [];

      brickSpecs.forEach((b, idx) => {
        const bx = wallX + (b.col - 1) * (brickW + 2);
        const by = wallBottom - b.row * (brickH + 2);
        const brick = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${bx}px`,
          top: `${by}px`,
          width: `${brickW}px`,
          height: `${brickH}px`,
          borderRadius: '3px',
          background: b.row === 1 ? 'linear-gradient(180deg, #a8a29e, #57534e)' : 'linear-gradient(180deg, #78716c, #44403c)',
          border: '1.5px solid #292524',
          boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.22), 0 0 8px rgba(74,222,128,0.4)',
          transform: 'translate(-50%, 30px)',
          opacity: '0'
        }));
        vfxLayer.appendChild(brick);
        anims.push(animateSafe(brick, [
          { opacity: 0, transform: 'translate(-50%, 38px) scale(0.75)' },
          { opacity: 1, transform: 'translate(-50%, -100%) scale(1.03)', offset: 0.36 },
          { opacity: 1, transform: 'translate(-50%, -100%) scale(1)', offset: 0.78 },
          { opacity: 0, transform: 'translate(-50%, -86%) scale(0.95)' }
        ], { duration: 760, delay: idx * 32, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }));
      });

      if (onImpact) onImpact();
      await Promise.all(anims);
    } finally {
      cleanupNodes(nodes);
    }
  }

  // 6. Stone Barrier: boulders circle the caster and lock into a dome (~950ms)
  async function playStoneBarrier(ctx) {
    const { ownerMage, vfxLayer, onImpact, reduced } = ctx;
    if (reduced) {
      if (onImpact) onImpact();
      await delay(300);
      return;
    }

    const nodes = [];
    try {
      const caster = getCenter(ownerMage);
      const count = 6;
      const radius = 58;
      const orbitAnims = [];
      const boulders = [];

      for (let i = 0; i < count; i++) {
        const baseAngle = (Math.PI * 2 * i) / count;
        const boulder = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${caster.x}px`,
          top: `${caster.y}px`,
          width: '22px',
          height: '20px',
          borderRadius: '42% 58% 48% 52%',
          background: 'linear-gradient(145deg, #a8a29e, #57534e 65%, #292524)',
          border: '1.5px solid #86efac',
          boxShadow: '0 0 10px rgba(74, 222, 128, 0.55)',
          transform: 'translate(-50%, -50%)'
        }));
        vfxLayer.appendChild(boulder);
        boulders.push({ el: boulder, baseAngle });

        const frames = [];
        for (let step = 0; step <= 6; step++) {
          const frac = step / 6;
          const angle = baseAngle + frac * Math.PI * 1.4;
          const r = radius * (1 - 0.38 * Math.pow(frac, 2));
          frames.push({
            opacity: step === 0 ? 0.3 : 1,
            transform: `translate(calc(-50% + ${Math.cos(angle) * r}px), calc(-50% + ${Math.sin(angle) * r * 0.72}px)) rotate(${step * 30}deg)`
          });
        }
        orbitAnims.push(animateSafe(boulder, frames, {
          duration: 540,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards'
        }));
      }

      await Promise.all(orbitAnims);
      if (onImpact) onImpact();

      const dome = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
        left: `${caster.x}px`,
        top: `${caster.y}px`,
        width: `${Math.max(108, caster.width * 1.1)}px`,
        height: `${Math.max(108, caster.height * 1.05)}px`,
        borderRadius: '50% 50% 42% 42%',
        background: 'radial-gradient(circle at 50% 35%, rgba(134, 239, 172, 0.14), rgba(74, 222, 128, 0.35) 75%, rgba(134, 239, 172, 0.65) 100%)',
        border: '2.5px solid #86efac',
        boxShadow: '0 0 26px rgba(74, 222, 128, 0.7), inset 0 0 20px rgba(74, 222, 128, 0.35)',
        transform: 'translate(-50%, -50%)'
      }));
      vfxLayer.appendChild(dome);

      await Promise.all([
        animateSafe(dome, [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(0.85)' },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1.04)', offset: 0.3 },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(1.12)' }
        ], { duration: 420, easing: 'ease-out', fill: 'forwards' }),
        ...boulders.map(({ el }) => animateSafe(el, [
          { opacity: 1 },
          { opacity: 0 }
        ], { duration: 360, fill: 'forwards' }))
      ]);
    } finally {
      cleanupNodes(nodes);
    }
  }

  // 7. Wind Slash: three crescent blades cut across the target (~750ms)
  async function playWindSlash(ctx) {
    const { targetMage, vfxLayer, onImpact, reduced } = ctx;
    if (reduced) {
      if (onImpact) onImpact();
      await delay(280);
      return;
    }

    const nodes = [];
    try {
      const target = getCenter(targetMage);
      const angles = [-28, 18, -6];
      const offsets = [{ x: -12, y: -18 }, { x: 10, y: 12 }, { x: 0, y: 0 }];
      const anims = [];

      angles.forEach((deg, idx) => {
        const blade = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${target.x + offsets[idx].x}px`,
          top: `${target.y + offsets[idx].y}px`,
          width: '132px',
          height: '44px',
          opacity: '0',
          transform: `translate(-50%, -50%) rotate(${deg}deg)`
        }));
        blade.appendChild(createSvg('0 0 132 44', 132, 44,
          '<path d="M6 34 Q66 -8 126 16 Q72 8 18 40 Q8 42 6 34 Z" fill="#f5f3ff"/>' +
          '<path d="M12 32 Q66 0 120 18 Q72 14 26 36 Z" fill="#c084fc" opacity="0.85"/>'
        ));
        vfxLayer.appendChild(blade);

        const shiftX = idx % 2 === 0 ? 58 : -58;
        anims.push(animateSafe(blade, [
          { opacity: 0, transform: `translate(calc(-50% - ${shiftX}px), -50%) rotate(${deg}deg) scale(0.75)` },
          { opacity: 1, transform: `translate(-50%, -50%) rotate(${deg}deg) scale(1.12)`, offset: 0.4 },
          { opacity: 0, transform: `translate(calc(-50% + ${shiftX}px), -50%) rotate(${deg}deg) scale(0.85)` }
        ], { duration: 340, delay: idx * 145, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }));
      });

      setTimeout(() => {
        if (onImpact) onImpact();
      }, 280);

      await Promise.all(anims);
    } finally {
      cleanupNodes(nodes);
    }
  }

  // 8. Cyclone Striker: tornado travels to target and spins it (~1050ms)
  async function playCycloneStriker(ctx) {
    const { ownerMage, targetMage, vfxLayer, onImpact, reduced } = ctx;
    if (reduced) {
      if (onImpact) onImpact();
      await delay(320);
      return;
    }

    const nodes = [];
    try {
      const start = getCenter(ownerMage);
      const end = getCenter(targetMage);
      const dx = end.x - start.x;
      const dy = end.y - start.y;

      const tornado = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
        left: `${start.x}px`,
        top: `${start.y}px`,
        width: '92px',
        height: '124px',
        transform: 'translate(-50%, -50%)'
      }));
      tornado.appendChild(createSvg('0 0 92 124', 92, 124,
        '<g fill="none" stroke-linecap="round">' +
          '<ellipse cx="46" cy="18" rx="38" ry="8" stroke="#e9d5ff" stroke-width="5"/>' +
          '<ellipse cx="44" cy="34" rx="32" ry="7" stroke="#c084fc" stroke-width="4.5"/>' +
          '<ellipse cx="48" cy="52" rx="26" ry="6" stroke="#f3e8ff" stroke-width="4"/>' +
          '<ellipse cx="44" cy="70" rx="20" ry="5" stroke="#a855f7" stroke-width="3.6"/>' +
          '<ellipse cx="48" cy="88" rx="14" ry="4" stroke="#d8b4fe" stroke-width="3.2"/>' +
          '<ellipse cx="46" cy="106" rx="8" ry="3" stroke="#7e22ce" stroke-width="2.8"/>' +
        '</g>'
      ));
      vfxLayer.appendChild(tornado);

      await animateSafe(tornado, [
        { opacity: 0.3, transform: 'translate(-50%, -50%) scale(0.5)' },
        { opacity: 1, transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5}px)) scale(1.05)`, offset: 0.45 },
        { opacity: 1, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.18)` }
      ], { duration: 480, easing: 'cubic-bezier(0.25, 0.1, 0.4, 1)', fill: 'forwards' });

      if (onImpact) onImpact();

      const spinTarget = animateSafe(targetMage, [
        { transform: 'rotate(0deg) scale(1)' },
        { transform: 'rotate(180deg) scale(0.9) translateY(-10px)', offset: 0.45 },
        { transform: 'rotate(360deg) scale(1) translateY(0)' }
      ], { duration: 500, easing: 'ease-in-out' });

      const churnTornado = animateSafe(tornado, [
        { opacity: 1, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scaleX(1.18) scaleY(1.18)` },
        { opacity: 0.95, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy - 8}px)) scaleX(-1.2) scaleY(1.12)`, offset: 0.35 },
        { opacity: 0.9, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy - 4}px)) scaleX(1.22) scaleY(1.08)`, offset: 0.7 },
        { opacity: 0, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy - 14}px)) scaleX(0.4) scaleY(1.3)` }
      ], { duration: 520, easing: 'ease-out', fill: 'forwards' });

      await Promise.all([spinTarget, churnTornado]);
    } finally {
      cleanupNodes(nodes);
    }
  }

  // Data-driven effect animation for ids 9-80 and unknown cards, scaled by value
  async function playFallback(ctx) {
    const { card, ownerMage, targetMage, vfxLayer, onImpact, reduced } = ctx;
    const color = ELEMENT_COLORS[card && card.element] || '#a855f7';
    const effectType = card && card.effectType;
    const rawVal = Math.max(1, Number(card && card.value) || 10);
    const scale = Math.min(1.45, Math.max(0.78, rawVal / 28));

    if (reduced) {
      if (onImpact) onImpact();
      await delay(260);
      return;
    }

    const nodes = [];
    try {
      const start = getCenter(ownerMage);
      const end = getCenter(targetMage);
      const dx = end.x - start.x;
      const dy = end.y - start.y;

      if (effectType === 'DAMAGE') {
        const bolt = trackCleanup(nodes, createEl('div', 'sf-projectile', {
          left: `${start.x}px`,
          top: `${start.y}px`,
          width: `${Math.round(24 * scale)}px`,
          height: `${Math.round(24 * scale)}px`,
          background: `radial-gradient(circle, #ffffff 0%, ${color} 52%, transparent 80%)`,
          boxShadow: `0 0 ${Math.round(20 * scale)}px 7px ${color}`
        }));
        vfxLayer.appendChild(bolt);
        await animateSafe(bolt, [
          { opacity: 1, transform: 'translate(-50%, -50%) scale(0.75)' },
          { opacity: 1, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${(1.25 * scale).toFixed(2)})` }
        ], { duration: 360, easing: 'cubic-bezier(0.32, 0, 0.67, 0)', fill: 'forwards' });
        bolt.remove();
        if (onImpact) onImpact();
        const burst = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${end.x}px`,
          top: `${end.y}px`,
          width: `${Math.round(86 * scale)}px`,
          height: `${Math.round(86 * scale)}px`,
          borderRadius: '9999px',
          border: `3px solid ${color}`,
          boxShadow: `0 0 22px ${color}`,
          transform: 'translate(-50%, -50%)'
        }));
        vfxLayer.appendChild(burst);
        await animateSafe(burst, [
          { opacity: 1, transform: 'translate(-50%, -50%) scale(0.3)' },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(1.35)' }
        ], { duration: 320, easing: 'ease-out', fill: 'forwards' });
        return;
      }

      if (effectType === 'PIERCE') {
        const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
        const lance = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${start.x}px`,
          top: `${start.y}px`,
          width: `${Math.round(96 * scale)}px`,
          height: '12px',
          borderRadius: '9999px',
          background: `linear-gradient(90deg, transparent, ${color} 45%, #ffffff 100%)`,
          boxShadow: `0 0 18px ${color}`,
          transform: `translate(-50%, -50%) rotate(${angleDeg}deg)`
        }));
        vfxLayer.appendChild(lance);
        await animateSafe(lance, [
          { opacity: 0.4, transform: `translate(-50%, -50%) rotate(${angleDeg}deg) scaleX(0.6)` },
          { opacity: 1, transform: `translate(calc(-50% + ${dx * 1.05}px), calc(-50% + ${dy * 1.05}px)) rotate(${angleDeg}deg) scaleX(1.3)` }
        ], { duration: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
        if (onImpact) onImpact();
        await animateSafe(lance, [{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' });
        return;
      }

      if (effectType === 'DRAIN') {
        const strike = trackCleanup(nodes, createEl('div', 'sf-projectile', {
          left: `${start.x}px`,
          top: `${start.y}px`,
          background: `radial-gradient(circle, #ffffff 0%, ${color} 55%, transparent 80%)`,
          boxShadow: `0 0 18px 6px ${color}`,
          transform: 'translate(-50%, -50%)'
        }));
        vfxLayer.appendChild(strike);
        await animateSafe(strike, [
          { opacity: 1, transform: 'translate(-50%, -50%) scale(0.7)' },
          { opacity: 1, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.25)` }
        ], { duration: 280, easing: 'ease-in', fill: 'forwards' });
        strike.remove();
        if (onImpact) onImpact();

        const orbAnims = [];
        const orbCount = Math.min(6, Math.max(3, Math.round(rawVal / 6)));
        for (let i = 0; i < orbCount; i++) {
          const orb = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
            left: `${end.x}px`,
            top: `${end.y}px`,
            width: '14px',
            height: '14px',
            borderRadius: '9999px',
            background: '#4ade80',
            boxShadow: '0 0 14px #4ade80',
            transform: 'translate(-50%, -50%)'
          }));
          vfxLayer.appendChild(orb);
          orbAnims.push(animateSafe(orb, [
            { opacity: 0.9, transform: `translate(-50%, -50%) scale(0.9)` },
            { opacity: 1, transform: `translate(calc(-50% + ${-dx * 0.5}px), calc(-50% + ${-dy * 0.5 - 26 + i * 8}px)) scale(1.15)`, offset: 0.5 },
            { opacity: 0, transform: `translate(calc(-50% + ${-dx}px), calc(-50% + ${-dy}px)) scale(0.4)` }
          ], { duration: 420, delay: i * 55, easing: 'ease-out', fill: 'forwards' }));
        }
        await Promise.all(orbAnims);
        return;
      }

      if (effectType === 'BURN') {
        const ring = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
          left: `${end.x}px`,
          top: `${end.y + 18}px`,
          width: `${Math.round(108 * scale)}px`,
          height: '38px',
          borderRadius: '9999px',
          border: `3px solid ${color}`,
          background: 'radial-gradient(circle, rgba(255, 193, 7, 0.45), rgba(255, 87, 34, 0.2), transparent 80%)',
          boxShadow: `0 0 22px ${color}`,
          transform: 'translate(-50%, -50%)'
        }));
        vfxLayer.appendChild(ring);
        if (onImpact) onImpact();
        const flameAnims = [
          animateSafe(ring, [
            { opacity: 0, transform: 'translate(-50%, -50%) scale(0.4)' },
            { opacity: 1, transform: 'translate(-50%, -50%) scale(1.1)', offset: 0.35 },
            { opacity: 0, transform: 'translate(-50%, -50%) scale(1.3)' }
          ], { duration: 680, easing: 'ease-out', fill: 'forwards' })
        ];
        for (let i = 0; i < 6; i++) {
          const ember = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
            left: `${end.x + (i - 2.5) * 16}px`,
            top: `${end.y + 12}px`,
            width: '10px',
            height: '16px',
            borderRadius: '50% 50% 50% 50% / 65% 65% 35% 35%',
            background: i % 2 === 0 ? '#fde047' : color,
            boxShadow: `0 0 12px ${color}`,
            transform: 'translate(-50%, -50%)'
          }));
          vfxLayer.appendChild(ember);
          flameAnims.push(animateSafe(ember, [
            { opacity: 0, transform: 'translate(-50%, 0) scale(0.6)' },
            { opacity: 1, transform: 'translate(-50%, -28px) scale(1.1)', offset: 0.4 },
            { opacity: 0, transform: 'translate(-50%, -64px) scale(0.3)' }
          ], { duration: 540, delay: i * 45, easing: 'ease-out', fill: 'forwards' }));
        }
        await Promise.all(flameAnims);
        return;
      }

      if (effectType === 'DRAW') {
        if (onImpact) onImpact();
        const drawCount = Math.min(4, Math.max(1, Math.round(rawVal)));
        const anims = [];
        for (let i = 0; i < drawCount; i++) {
          const offset = (i - (drawCount - 1) / 2) * 26;
          const cardFx = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
            left: `${start.x}px`,
            top: `${start.y}px`,
            width: '26px',
            height: '36px',
            borderRadius: '4px',
            background: `linear-gradient(160deg, #f8fafc, ${color})`,
            border: '2px solid #ffffff',
            boxShadow: `0 0 14px ${color}`,
            transform: 'translate(-50%, -50%)'
          }));
          vfxLayer.appendChild(cardFx);
          anims.push(animateSafe(cardFx, [
            { opacity: 0, transform: 'translate(-50%, -10px) scale(0.5) rotate(0deg)' },
            { opacity: 1, transform: `translate(calc(-50% + ${offset}px), -54px) scale(1.08) rotate(${(i - 1) * 10}deg)`, offset: 0.45 },
            { opacity: 0, transform: `translate(calc(-50% + ${offset}px), -74px) scale(0.8) rotate(${(i - 1) * 14}deg)` }
          ], { duration: 640, delay: i * 70, easing: 'ease-out', fill: 'forwards' }));
        }
        await Promise.all(anims);
        return;
      }

      if (effectType === 'MANA') {
        if (onImpact) onImpact();
        const gemCount = Math.min(6, Math.max(2, Math.round(rawVal)));
        const anims = [];
        for (let i = 0; i < gemCount; i++) {
          const angle = (Math.PI * 2 * i) / gemCount;
          const dist = 62;
          const gem = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
            left: `${start.x + Math.cos(angle) * dist}px`,
            top: `${start.y + Math.sin(angle) * dist}px`,
            width: '14px',
            height: '14px',
            borderRadius: '3px',
            background: 'linear-gradient(145deg, #e0f2fe, #3b82f6)',
            border: '1.5px solid #ffffff',
            boxShadow: '0 0 14px #38bdf8',
            transform: 'translate(-50%, -50%) rotate(45deg)'
          }));
          vfxLayer.appendChild(gem);
          anims.push(animateSafe(gem, [
            { opacity: 0, transform: 'translate(-50%, -50%) rotate(45deg) scale(0.6)' },
            { opacity: 1, offset: 0.35 },
            { opacity: 0, transform: `translate(calc(-50% + ${-Math.cos(angle) * dist}px), calc(-50% + ${-Math.sin(angle) * dist}px)) rotate(225deg) scale(1.15)` }
          ], { duration: 620, delay: i * 40, easing: 'ease-in-out', fill: 'forwards' }));
        }
        await Promise.all(anims);
        return;
      }

      // HEAL / SHIELD fallback scaled by value
      const ring = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
        left: `${start.x}px`,
        top: `${start.y}px`,
        width: `${Math.round(104 * scale)}px`,
        height: `${Math.round(104 * scale)}px`,
        borderRadius: effectType === 'SHIELD' ? '50%' : '18px',
        border: `3px solid ${color}`,
        boxShadow: `0 0 24px ${color}`,
        transform: 'translate(-50%, -50%)'
      }));
      vfxLayer.appendChild(ring);
      if (onImpact) onImpact();
      await animateSafe(ring, [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.6)' },
        { opacity: 0.95, transform: 'translate(-50%, -50%) scale(1.08)', offset: 0.4 },
        { opacity: 0, transform: 'translate(-50%, -50%) scale(1.3)' }
      ], { duration: 640, easing: 'ease-out', fill: 'forwards' });
    } finally {
      cleanupNodes(nodes);
    }
  }

  async function playBurnTick({ targetMage, vfxLayer, reduced }) {
    if (reduced || !targetMage || !vfxLayer) {
      await delay(reduced ? 220 : 420);
      return;
    }
    const nodes = [];
    try {
      const target = getCenter(targetMage);
      const flame = trackCleanup(nodes, createEl('div', 'sf-spell-node', {
        left: `${target.x}px`,
        top: `${target.y}px`,
        width: '56px',
        height: '66px',
        transform: 'translate(-50%, -50%)'
      }));
      flame.appendChild(createSvg('0 0 60 70', 56, 66,
        '<path d="M30 4 Q52 28 46 48 A16 16 0 0 1 14 48 Q8 28 30 4 Z" fill="#ff5722"/>' +
        '<path d="M30 24 Q42 38 38 50 A8 8 0 0 1 22 50 Q18 38 30 24 Z" fill="#fde047"/>'
      ));
      vfxLayer.appendChild(flame);
      await animateSafe(flame, [
        { opacity: 0, transform: 'translate(-50%, -25%) scale(0.6)' },
        { opacity: 1, transform: 'translate(-50%, -52%) scale(1.12)', offset: 0.4 },
        { opacity: 0, transform: 'translate(-50%, -82%) scale(0.85)' }
      ], { duration: 540, easing: 'ease-out', fill: 'forwards' });
    } finally {
      cleanupNodes(nodes);
    }
  }

  const SPELL_BY_ID = {
    1: playFireball,
    2: playInfernoBurst,
    3: playHealingRain,
    4: playTidalWave,
    5: playEarthenRampart,
    6: playStoneBarrier,
    7: playWindSlash,
    8: playCycloneStriker
  };

  function playSpellEffect(ctx) {
    const id = ctx && ctx.card ? ctx.card.id : null;
    const handler = Object.prototype.hasOwnProperty.call(SPELL_BY_ID, id)
      ? SPELL_BY_ID[id]
      : playFallback;
    return handler(ctx);
  }

  window.SpellForgeSpellEffects = {
    playSpellEffect,
    playBurnTick,
    SPELL_BY_ID
  };
})();
