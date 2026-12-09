// OMNIWARE hotspots: clickable regions on an `object-fit: cover` image,
// measured once as fractions of the image (u, v in 0..1) and re-mapped on resize.
//
//   const hs = createHotspots({ container: '#floors', image: { w: 2304, h: 1302 },
//     spots: [{ id: 7, u0: .33, v0: .41, u1: .66, v1: .47, label: 'Level 07' }],
//     onEnter: (s) => ..., onLeave: (s) => ..., onClick: (s) => ... });
//   film.onUpdate((t) => hs.live(t > 15 && t < 16.6));
import { $ } from './dom.js';

/** Map image fractions to viewport pixels for a cover-fitted image filling box (W x H). */
export function coverMap(imgW, imgH, u, v, W = window.innerWidth, H = window.innerHeight) {
  const s = Math.max(W / imgW, H / imgH);
  const dw = imgW * s, dh = imgH * s;
  return { x: (W - dw) / 2 + u * dw, y: (H - dh) / 2 + v * dh };
}

export function createHotspots({ container, image, spots, onEnter, onLeave, onClick, className = 'hotspot', box = null }) {
  const wrap = $(container);
  const els = spots.map((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.dataset.id = s.id;
    b.setAttribute('aria-label', s.label || String(s.id));
    if (s.label) b.innerHTML = `<span class="${className}__tag">${s.label}</span>`;
    b.addEventListener('mouseenter', () => onEnter?.(s, b));
    b.addEventListener('focus', () => onEnter?.(s, b));
    b.addEventListener('mouseleave', () => onLeave?.(s, b));
    b.addEventListener('blur', () => onLeave?.(s, b));
    b.addEventListener('click', () => onClick?.(s, b));
    wrap.appendChild(b);
    return b;
  });
  const size = () => (box ? { W: $(box).clientWidth, H: $(box).clientHeight } : { W: window.innerWidth, H: window.innerHeight });

  const api = {
    els,
    layout() {
      const { W, H } = size();
      els.forEach((b, i) => {
        const s = spots[i];
        const a = coverMap(image.w, image.h, s.u0, s.v0, W, H);
        const c = coverMap(image.w, image.h, s.u1, s.v1, W, H);
        Object.assign(b.style, { left: `${a.x}px`, top: `${a.y}px`, width: `${c.x - a.x}px`, height: `${c.y - a.y}px` });
      });
    },
    /** pointer events + highlight only while live */
    live(on) { wrap.classList.toggle('is-live', !!on); },
    /** viewport centre of a spot (e.g. for a zoom transform-origin) */
    center(id) {
      const s = spots.find((x) => x.id === id);
      const { W, H } = size();
      return coverMap(image.w, image.h, (s.u0 + s.u1) / 2, (s.v0 + s.v1) / 2, W, H);
    },
    setHot(id) { els.forEach((b) => b.classList.toggle('is-hot', b.dataset.id === String(id))); },
  };
  api.layout();
  return api;
}
