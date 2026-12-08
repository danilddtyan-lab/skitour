import './styles.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Plush } from './Plush.js';

gsap.registerPlugin(ScrollTrigger);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const low = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 4) <= 4;

new Plush(document.getElementById('gl'), { dpr: Math.min(devicePixelRatio || 1, low ? 1.5 : 2), low }).start();

if (!reduced) {
  const lenis = new Lenis({ lerp: 0.08 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

gsap.utils.toArray('section').forEach((el) => {
  gsap.from(el.children, {
    autoAlpha: 0,
    y: reduced ? 0 : 28,
    duration: 1,
    stagger: 0.1,
    ease: 'power2.out',
    scrollTrigger: { trigger: el, start: 'top 65%', toggleActions: 'play none none reverse' },
  });
});
