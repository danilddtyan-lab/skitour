import { elevation, metresAt, clamp, ease } from './tracks.js';

// CSS layout controls the stops. A chapter can be taller than one screen when
// text is enlarged, so scroll position cannot be divided by viewport height.
export function progressAt(y, stops) {
  let n = 0;
  while (n < stops.length - 1 && y >= stops[n + 1]) n++;
  if (n === stops.length - 1) return n;
  return n + clamp((y - stops[n]) / Math.max(1, stops[n + 1] - stops[n]));
}

export function atmosphere(p) {
  const winding = ease((p - 2.1) / 1.8);
  const sweep = Math.sin(winding * Math.PI * 3);
  const powder = ease((p - 6) / .75) * (1 - ease((p - 7.2) / .8));
  return {
    dawn: ease((p - .8) / 2.25),
    day: ease((p - 3.85) / 1.4),
    zoom: 1.06 + .08 * (1 - ease(p/4.75)) + .025 * powder,
    pan: sweep * 3.6 - 1.4 + 3 * ease((p - 4.4) / .85) + powder * Math.sin((p - 6) * 7),
    shift: -1 + 3 * ease(p / 5) - 3 * ease((p - 6) / 2),
    forest: 1 - ease((p - 1.9) / .9) + ease((p - 7.2) / .8),
    scale: .8 + .83 * ease(p / 2) - 1.13 * ease((p - 2) / .7) + .45 * ease((p - 7) / .95),
    lamp: 1 - ease((p - 1.6) / .75),
    trail: winding,
    powder,
    sweep,
    // Light increases monotonically, even as we lose height on the way down.
    light: ease((p - .55) / 4.65),
    travel: (metresAt(p) - 1240) / 2172,
  };
}

export function initScroll(sound, quality) {
  const scenes = Array.from(document.querySelectorAll('.beat'));
  const jump = document.querySelector('.next');
  const menu = document.querySelector('.contents');
  const list = document.querySelector('#list');
  const links = Array.from(list.querySelectorAll('a'));
  const alt = document.querySelector('[data-alt]');
  const view = document.querySelector('.vista');
  const pointer = document.querySelector('.profile circle');
  const graph = document.querySelector('.graph-active');
  const trail = document.querySelector('#up-line');
  const dot = document.querySelector('#heading-dot');
  const turnLength = trail.getTotalLength();
  const profileY = elevation.map(m => Math.round(40*(3412-m)/2172));
  const staticY = elevation.map((m, i) => [i*30, profileY[i]]);
  const edges = staticY.map(([x,y], i) => (i?'L':'M') + x + ' ' + y);
  document.querySelector('.profile path').setAttribute('d', edges.join(''));
  let stops, pending, stage, active = -1, lastAlt, previous = -1;
  function render() {
    pending = null;
    const progress = progressAt(scrollY, stops);
    const n = Math.round(progress);
    if (active !== n) {
      active = n;
      const j = (n + 1) % scenes.length;
      jump.href = '#' + scenes[j].id;
      jump.setAttribute('aria-label', j ? 'Дальше. ' + links[j].firstChild.textContent : 'В начало тура');
      links.forEach((link,i)=>link.setAttribute('aria-current',String(i === n)));
    }
    const metres = metresAt(progress);
    if (lastAlt !== metres) {
      lastAlt = metres;
      alt.textContent = metres;
    }
    const i = Math.min(scenes.length - 2, Math.floor(progress));
    const y = profileY[i] + (profileY[i+1] - profileY[i]) * (progress - i);
    pointer.setAttribute('cx', progress * 30);
    pointer.setAttribute('cy', y);
    graph.setAttribute('d', edges.slice(0,i+1).join('') + 'L' + progress*30 + ' ' + y);
    // Reduced motion swaps stills at fixed chapter boundaries. No pan, zoom,
    // graphics context, animated path or simulated inertia in this mode.
    const a = atmosphere(quality.reduced ? n : progress);
    const css = view.style;
    css.setProperty('--dawn', quality.reduced ? +(n>=2) : a.dawn);
    css.setProperty('--day', quality.reduced ? +(n>=5) : a.day);
    css.setProperty('--forest', a.forest);
    css.setProperty('--lamp', a.lamp);
    if (!quality.reduced) {
      css.setProperty('--pan', a.pan + 'vw');
      css.setProperty('--shift', a.shift + 'vh');
      css.setProperty('--zoom', a.zoom);
      css.setProperty('--scale', a.scale);
    }
    const amount = quality.reduced ? 1 : a.trail;
    const tip = trail.getPointAtLength(turnLength * amount);
    dot.setAttribute('cx', tip.x);
    dot.setAttribute('cy', tip.y);
    trail.style.setProperty('--trail', 1 - amount);
    stage?.setChapter(a);
    sound.change(progress, previous, a);
    previous = progress;
  }
  function schedule() {
    if (pending == null) pending = requestAnimationFrame(render);
  }
  function measure() {
    const height = document.documentElement.clientHeight;
    const bottom = Math.max(0,document.documentElement.scrollHeight-height);
    stops = scenes.map((el,i) => {
      if(i===0)return 0;
      if(i===scenes.length-1)return bottom;
      return Math.min(bottom, Math.max(0,el.offsetTop + Math.min(0, (el.offsetHeight-height)*.5)));
    });
    schedule();
  }
  function hideMenu() {
    list.hidden=true;
    menu.setAttribute('aria-expanded','false');
  }
  menu.addEventListener('click', () => {
    if (!list.hidden) { hideMenu(); return; }
    list.hidden=false;
    menu.setAttribute('aria-expanded','true');
    links[active >= 0 ? active : 0].focus({preventScroll:true});
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !list.hidden) {
      hideMenu();
      menu.focus({preventScroll:true});
    }
  });
  function closeOutside(e) {
    if (!list.hidden && !list.contains(e.target) && !menu.contains(e.target)) hideMenu();
  }
  document.addEventListener('pointerdown',closeOutside);
  document.addEventListener('focusin',closeOutside);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
    const target = document.getElementById(a.hash.slice(1));
    if (!scenes.includes(target)) return;
    e.preventDefault();
    hideMenu();
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start',behavior:quality.reduced ? 'instant' : 'smooth'});
  });
  // Native wheel/touch and keyboard scrolling also works during GPU startup.
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',measure);
  new ResizeObserver(measure).observe(document.querySelector('#track'));
  measure();
  return { setStage(next) { stage = next; schedule(); } };
}
