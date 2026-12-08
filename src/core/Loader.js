import gsap from 'gsap';

// Прогресс считается по реальным шагам (шрифты, компиляция шейдеров, первый кадр),
// а не по таймеру. Альтиметр докручивается до высоты парковки.
const TRAILHEAD = 1240;

export class Loader {
  constructor(el) {
    this.el = el;
    this.value = el.querySelector('[data-loader-value]');
    this.bar = el.querySelector('[data-loader-bar]');
    this.step = el.querySelector('[data-loader-step]');
    this.state = { p: 0 };
  }

  async run(steps) {
    for (let i = 0; i < steps.length; i++) {
      const [label, task] = steps[i];
      this.step.textContent = label;
      await task();
      await this.#to((i + 1) / steps.length);
    }
    await gsap.to(this.el, { autoAlpha: 0, duration: 0.9, ease: 'power2.inOut' });
    this.el.remove();
  }

  #to(p) {
    return gsap.to(this.state, {
      p,
      duration: 0.55,
      ease: 'power2.out',
      onUpdate: () => {
        this.value.textContent = Math.round(this.state.p * TRAILHEAD);
        this.bar.style.transform = `scaleX(${this.state.p})`;
      },
    });
  }
}
