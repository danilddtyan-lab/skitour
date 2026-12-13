// Первая лыжа видна сверху, вторая — со стороны скользяка.
// Геометрия иллюстративная, ни одна деталь не задаёт монтажный размер.
const surface = 'M16 55Q16 29 46 25Q68 22 142 29Q298 39 419 35Q613 30 677 24Q735 17 739 52Q738 84 682 81Q602 75 422 70Q238 68 136 78Q84 83 46 82Q17 80 16 55Z';

function illustration(id) {
  return `<svg class="ski" aria-hidden="true" viewBox="0 0 756 324" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${id}edge" x2="0" y2="1">
        <stop stop-color="#f6ffff"/><stop offset=".3" stop-color="#9fb7d0"/><stop offset=".9" stop-color="#52687f"/><stop offset="1" stop-color="#d2dee3"/>
      </linearGradient>
      <linearGradient id="${id}steel" x2=".23" y2="1">
        <stop stop-color="#8a9cae"/><stop offset=".29" stop-color="#e9fafc"/><stop offset=".5" stop-color="#93acbe"/><stop offset=".73" stop-color="#647589"/><stop offset="1" stop-color="#b2c9d3"/>
      </linearGradient>
      <linearGradient id="${id}board" x2="0" y2="1">
        <stop stop-color="#eaf4ff"/><stop offset=".45" stop-color="#c2d4e2"/><stop offset=".7" stop-color="#d5e6f7"/><stop offset=".96" stop-color="#8496b7"/>
      </linearGradient>
      <linearGradient id="${id}nap" x2="0" y2="1">
        <stop stop-color="#f3b1a6"/><stop offset=".45" stop-color="#bd6659"/><stop offset="1" stop-color="#f3b1a6"/>
      </linearGradient>
      <linearGradient id="${id}underside" x2="0" y2="1">
        <stop stop-color="#0b1529"/><stop offset=".32" stop-color="#1c3347"/><stop offset=".56" stop-color="#2a3d52"/><stop offset="1" stop-color="#0f1b2f"/>
      </linearGradient>
      <pattern id="${id}bristles" width="7" height="6" patternUnits="userSpaceOnUse">
        <path d="M0 0l6 2m-4 1 6 2" stroke="#f6dacc" opacity=".63" stroke-width=".9"/>
        <path d="M0 1l6 2m-4 1 6 2" stroke="#822c20" opacity=".64" stroke-width=".7"/>
      </pattern>
      <pattern id="${id}wax" width="4" height="3" patternUnits="userSpaceOnUse">
        <path d="M0 1h4" stroke="#9fc3e8" opacity=".28" stroke-width=".5"/>
      </pattern>
      <pattern id="${id}spring" width="4" height="10" patternUnits="userSpaceOnUse">
        <path d="M1 -1l2 12" stroke="#99acc2" stroke-width="2"/>
      </pattern>
      <path id="${id}outline" d="${surface}"/>
      <clipPath id="${id}trim"><use href="#${id}outline"/></clipPath>
      <clipPath id="${id}mask"><rect data-layer width="0" height="100"/></clipPath>
      <g id="${id}bolt"><circle r="3.6" fill="#0a0f24"/><circle r="2.8" fill="url(#${id}steel)"/><path d="M-1.6 0h3.2M0-1.6v3.2" stroke="#0a0f24"/></g>
      <g id="${id}jaw">
        <path d="M-28-9H7L21-37L30-36Q38-32 35-20L22-11L17 0H-33Z" fill="#111b26" stroke="#324560" stroke-width="2"/>
        <path d="M-13-9H5L20-32H25L31-28L17-14L12-3H-15Z" fill="url(#${id}steel)"/>
        <rect x="-27" y="-18" width="36" height="12" rx="6" fill="#101828"/>
        <rect x="-24" y="-16" width="31" height="8" rx="4" fill="url(#${id}spring)"/>
        <path d="M25-23H37L31-8Z" fill="url(#${id}edge)" stroke="#33415f"/>
        <path d="M16-30L20-35H30L35-29L26-25Z" fill="#d98275"/>
        <use href="#${id}bolt" x="26" y="-30"/><use href="#${id}bolt" x="-19" y="-5"/>
      </g>
    </defs>
    <g transform="translate(0 18)">
      <use href="#${id}outline" fill="#0b1529" stroke="url(#${id}edge)" stroke-width="3" y="4"/>
      <use href="#${id}outline" fill="url(#${id}board)" stroke="#0a0f24" stroke-width="2"/>
      <g clip-path="url(#${id}trim)">
        <path d="M0 17H177L117 96H0ZM663 19H762V94H590Z" fill="#152748"/>
        <path d="M110 3H152L99 90H66ZM650 0H682L604 100H570Z" fill="#273e68"/>
        <path d="M565 88L615 10M570 88L620 10M575 88L625 10M123 96L183 17M128 96L188 17" stroke="#f3b1a6" stroke-width="2"/>
        <path d="M36 68V42H74Q86 40 112 55L84 57L92 61L52 54L65 61Z" fill="#d2e5f6"/>
        <path d="M647 69l10-28 11 15 8-15 15 28h-4l-11-21-8 15-10-14-7 20Z" fill="#d2e5f6"/>
        <path d="M308 47H440M308 58H440" fill="none" stroke="#142936" opacity=".38"/>
        <text x="208" y="58" font-family="system-ui" font-weight="700" font-size="15" letter-spacing="1" fill="#112c40">Высота</text>
      </g>
      <use href="#${id}outline" stroke="url(#${id}edge)" fill="none" stroke-width="1.4"/>
      <g transform="translate(320 53)">
        <path fill="#334155" d="M-40-18H19V18H-40Q-54 0-40-18"/>
        <use href="#${id}jaw"/><use href="#${id}jaw" transform="scale(1 -1)"/>
        <path d="M-45-8L-17-6V6L-45 8L-50 0Z" fill="#111b29" stroke="#657486"/>
        <path d="M-41-5L-29-4V4L-41 5Z" fill="#d98275"/>
      </g>
      <g transform="translate(470 53)">
        <rect x="-26" y="-17" width="79" height="34" rx="6" fill="url(#${id}steel)" stroke="#0a0f24" stroke-width="2"/>
        <path d="M-11-10H48V10H-11ZM-1-15H38M-1 15H38" fill="#0a0f24" stroke="#43546a" stroke-width="2"/>
        <path d="M-1-6H44V6H-1Z" fill="url(#${id}spring)"/>
        <use href="#${id}bolt" x="46" y="-11"/><use href="#${id}bolt" x="46" y="11"/>
        <g data-heel>
          <path d="M-16-8H-37M-16 8H-37" stroke="#101c28" stroke-width="5.8"/>
          <path d="M-16-8H-37M-16 8H-37" stroke="#dae7eb" stroke-width="3.2"/>
          <path d="M-21-20H9L20-8V8L9 20H-21L-25 12V-12Z" fill="#111b26" stroke="#5d7284" stroke-width="2"/>
          <circle r="15" fill="#253244" stroke="url(#${id}steel)" stroke-width="3"/>
          <path d="M-22-10Q-11-24 5-16L10-12H-13V12H10L5 16Q-11 24-22 10Z" fill="#d98275"/>
          <use href="#${id}bolt"/>
        </g>
      </g>
    </g>
    <g transform="translate(0 127)">
      <use href="#${id}outline" fill="url(#${id}underside)" stroke="url(#${id}edge)" stroke-width="4"/>
      <use href="#${id}outline" fill="url(#${id}wax)"/>
      <path d="M304 43H398L387 60H291Z" fill="#8eb5d514"/>
      <text x="348" y="59" text-anchor="middle" font-family="system-ui" font-size="19" font-weight="700" letter-spacing="2" fill="#9fc3e89c">Высота</text>
      <g clip-path="url(#${id}mask)">
        <use href="#${id}outline" fill="url(#${id}nap)"/>
        <use href="#${id}outline" fill="url(#${id}bristles)" stroke="#673d44" stroke-width="4"/>
        <use href="#${id}outline" fill="none" stroke="url(#${id}edge)" stroke-width="2"/>
        <path d="M12 41H49L71 54L49 67H12Z" fill="#142737" stroke="url(#${id}steel)" stroke-width="2"/>
        <use href="#${id}bolt" x="46" y="54"/>
      </g>
    </g>
    <g transform="translate(0 275)">
      <path d="M37 0H719" stroke="#d4e6f399" stroke-width="2"/>
      <path data-rail d="M37 0H719" stroke="#f3b1a6" stroke-width="4"/>
      <g data-thumb>
        <circle r="24" fill="#e9f3fc" stroke="#0a0f24" stroke-width="2"/>
        <path d="M-4-7L-11 0L-4 7M4-7L11 0L4 7" fill="none" stroke="#0a0f24" stroke-width="2.6"/>
      </g>
    </g>
  </svg>`;
}

export function initEquipment(sound) {
  for (const box of document.querySelectorAll('[data-gear]')) {
    const id = box.dataset.gear;
    const attach = id === 'attach';
    const verb = attach ? 'Наклеить' : 'Снять';
    const prompt = attach ? 'Протяни камус от носка к пятке' : 'Потяни камус от пятки к носку';
    box.innerHTML = `<div class="skin-control">${illustration(id)}
      <input type="range" min="0" max="100" value="${attach ? 0 : 100}" aria-label="${verb} камус">
    </div><p role="status"></p><button type="button"></button>`;
    const slider = box.querySelector('input');
    const caption = box.querySelector('p');
    const button = box.querySelector('button');
    const rail = box.querySelector('[data-rail]');
    const thumb = box.querySelector('[data-thumb]');
    const layer = box.querySelector('[data-layer]');
    const heel = box.querySelector('[data-heel]');
    let done = false;
    function update(interactive) {
      const t = slider.valueAsNumber / 100;
      const x = 37 + 682 * t;
      thumb.setAttribute('transform', 'translate(' + x + ' 0)');
      layer.setAttribute('width', String(756 * t));
      rail.setAttribute('d', 'M' + (attach ? 37 : 719) + ' 0H' + x);
      heel.setAttribute('transform', 'rotate(' + (t * -90) + ')');
      slider.setAttribute('aria-valuetext', 'Покрыто ' + slider.value + ' % лыжи');
      const wasDone = done;
      done = attach ? t === 1 : t === 0;
      if (interactive) sound.skin(done && !wasDone);
      caption.textContent = done ? (attach ? 'Камус на лыже. Пятка свободна.' : 'Камус снят. Пятка зафиксирована.') : prompt;
      button.textContent = done ? 'Повторить' : verb + ' камус';
    }
    slider.addEventListener('input', () => update(true));
    button.addEventListener('click', () => {
      slider.value = (done === attach) ? 0 : 100;
      update(true);
    });
    update(false);
  }
}
