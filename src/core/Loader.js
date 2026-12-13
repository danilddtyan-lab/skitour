// Inform about slow GPU preparation without ever covering the interactive story.
export class Loader {
  constructor(el) {
    this.el = el;
    this.bar = el.querySelector('[data-loader-bar]');
    this.step = el.querySelector('[data-loader-step]');
  }

  async run(steps) {
    const note=setTimeout(()=>{ this.el.hidden=false; },550);
    let timeout;
    try {
      const limit = new Promise((_,reject)=>{
        timeout=setTimeout(()=>reject(new Error('GPU startup timed out')),8500);
      });
      for(let i=0;i<steps.length;i++){
        const [name,start]=steps[i];
        this.step.textContent=name;
        await Promise.race([start(),limit]);
        this.bar.style.transform='scaleX('+((i+1)/steps.length)+')';
      }
    } finally {
      clearTimeout(note);
      clearTimeout(timeout);
      this.el.remove();
    }
  }
}
