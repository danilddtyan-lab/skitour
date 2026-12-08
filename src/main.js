import './styles.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Plush } from './Plush.js';

gsap.registerPlugin(ScrollTrigger);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const low = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 4) <= 4;

const canvas = document.getElementById('gl');
if (!reduced) {
  const context = canvas.getContext('webgl2', { antialias: false, powerPreference: low ? 'low-power' : 'high-performance' });
  if (context?.getExtension('EXT_color_buffer_float')) {
    try {
      new Plush(canvas, { dpr: Math.min(devicePixelRatio || 1, low ? 1.45 : 1.65), low, context }).start();
      canvas.addEventListener('webglcontextlost', () => { delete canvas.dataset.ready; });
    } catch { delete canvas.dataset.ready; }
  }
}

if (!reduced) {
  const lenis = new Lenis({ lerp: 0.08 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

if (!reduced) gsap.utils.toArray('section').slice(1).forEach((el) => {
  gsap.from(el.children, {
    autoAlpha: 0,
    y: 28,
    duration: 1,
    stagger: 0.1,
    ease: 'power2.out',
    scrollTrigger: { trigger: el, start: 'top 65%', toggleActions: 'play none none reverse' },
  });
});
