(function () {
  function attachScrollbar(scrollEl, options = {}) {
    if (!scrollEl || scrollEl.dataset.sfScrollbarAttached === '1') return null;
    scrollEl.dataset.sfScrollbarAttached = '1';

    const parent = scrollEl.parentElement;
    if (!parent) return null;

    const variant = options.variant || 'static';
    const track = document.createElement('div');
    track.className = variant === 'element'
      ? 'sf-sb-track sf-sb-track--element'
      : 'sf-sb-track sf-sb-track--static';
    track.setAttribute('aria-hidden', 'true');
    if (options.element) {
      track.dataset.element = options.element;
    }

    const thumb = document.createElement('div');
    thumb.className = 'sf-sb-thumb';
    const tex = document.createElement('div');
    tex.className = 'sf-sb-texture';
    thumb.appendChild(tex);
    track.appendChild(thumb);

    parent.classList.add('sf-sb-host');
    parent.appendChild(track);

    let dragging = false;
    let dragStartY = 0;
    let dragStartScrollTop = 0;

    function getMetrics() {
      const clientH = scrollEl.clientHeight;
      const scrollH = scrollEl.scrollHeight;
      const trackH = track.clientHeight;
      const maxScroll = Math.max(0, scrollH - clientH);
      const minThumb = variant === 'element' ? 42 : 28;
      const thumbH = maxScroll > 0
        ? Math.max(minThumb, Math.round((clientH / scrollH) * trackH))
        : trackH;
      const maxThumbTop = Math.max(0, trackH - thumbH);
      return { maxScroll, trackH, thumbH, maxThumbTop };
    }

    function sync() {
      const { maxScroll, thumbH, maxThumbTop } = getMetrics();
      if (maxScroll <= 1) {
        track.classList.add('is-hidden');
        return;
      }
      track.classList.remove('is-hidden');
      const ratio = scrollEl.scrollTop / maxScroll;
      thumb.style.height = `${thumbH}px`;
      thumb.style.transform = `translateY(${Math.round(ratio * maxThumbTop)}px)`;
    }

    function onPointerDownThumb(e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      dragStartY = e.clientY;
      dragStartScrollTop = scrollEl.scrollTop;
      thumb.classList.add('is-dragging');
      if (thumb.setPointerCapture) {
        try { thumb.setPointerCapture(e.pointerId); } catch (_) {}
      }
    }

    function onPointerMove(e) {
      if (!dragging) return;
      const { maxScroll, maxThumbTop } = getMetrics();
      if (maxScroll <= 0 || maxThumbTop <= 0) return;
      const deltaY = e.clientY - dragStartY;
      scrollEl.scrollTop = dragStartScrollTop + (deltaY / maxThumbTop) * maxScroll;
    }

    function onPointerUp(e) {
      if (!dragging) return;
      dragging = false;
      thumb.classList.remove('is-dragging');
      if (thumb.releasePointerCapture) {
        try { thumb.releasePointerCapture(e.pointerId); } catch (_) {}
      }
    }

    function onTrackClick(e) {
      if (e.target === thumb || tex.contains(e.target)) return;
      const rect = track.getBoundingClientRect();
      const { maxScroll, thumbH, maxThumbTop } = getMetrics();
      if (maxScroll <= 0 || maxThumbTop <= 0) return;
      const clickY = e.clientY - rect.top - thumbH / 2;
      const ratio = Math.max(0, Math.min(1, clickY / maxThumbTop));
      scrollEl.scrollTop = ratio * maxScroll;
    }

    scrollEl.addEventListener('scroll', sync, { passive: true });
    thumb.addEventListener('pointerdown', onPointerDownThumb);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    track.addEventListener('pointerdown', onTrackClick);
    window.addEventListener('resize', sync);

    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(sync);
      ro.observe(scrollEl);
    }

    let mo = null;
    if (typeof MutationObserver === 'function') {
      mo = new MutationObserver(sync);
      mo.observe(scrollEl, { childList: true });
    }

    function setElement(element) {
      track.dataset.element = element || 'ALL';
      sync();
    }

    sync();

    return { sync, setElement, track, thumb };
  }

  function autoInit() {
    document.querySelectorAll('[data-sf-scrollbar]').forEach((el) => {
      const variant = el.dataset.sfScrollbar || 'static';
      attachScrollbar(el, { variant, element: el.dataset.element || 'ALL' });
    });
  }

  window.SpellForgeScrollbar = { attachScrollbar, autoInit };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInit);
  } else {
    autoInit();
  }
})();
