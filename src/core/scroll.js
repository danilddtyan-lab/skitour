import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { TURNS } from '../gl/Terrain.js';

gsap.registerPlugin(ScrollTrigger);

const TRAILHEAD = 1240;
const SUMMIT = 3412;

export function initScroll(stage, q) {
  if (!q.reduced) {
    const lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.85 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => stage.setAltitude(self.progress),
  });

  const altEl = document.querySelector('[data-alt]');
  const turnsEl = document.querySelector('[data-turns]');
  let shown = TRAILHEAD;
  let turns = 0;
  stage.onFrame = (a) => {
    const m = Math.round(TRAILHEAD + (SUMMIT - TRAILHEAD) * a);
    if (m !== shown) altEl.textContent = shown = m;
    const n = Math.min(TURNS, Math.floor(a * (TURNS + 1)));
    if (n !== turns) turnsEl.textContent = turns = n;
  };

  gsap.utils.toArray('.beat').forEach((el) => {
    gsap.from(el.children, {
      autoAlpha: 0,
      y: q.reduced ? 0 : 32,
      duration: 1.1,
      stagger: 0.12,
      ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 65%', toggleActions: 'play none none reverse' },
    });
  });
}
