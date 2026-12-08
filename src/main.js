import './styles/main.css';
import { detectQuality } from './core/quality.js';
import { Loader } from './core/Loader.js';
import { initScroll } from './core/scroll.js';
import { Stage } from './gl/Stage.js';

const quality = detectQuality();
document.documentElement.classList.toggle('is-low', quality.low);

const stage = new Stage(document.getElementById('gl'), quality);
const loader = new Loader(document.getElementById('loader'));

loader
  .run([
    ['Едем к парковке', () => document.fonts.ready],
    ['Компилируем снег', () => stage.compile()],
    ['Надеваем налобник', () => stage.warmup()],
  ])
  .then(() => {
    stage.start();
    initScroll(stage, quality);
  });
