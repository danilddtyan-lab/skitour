// Original schematic drawings in millimetre-free coordinates. No model dimensions implied.
const repeat = (count, draw) => Array.from({ length: count }, (_, index) => draw(index)).join('');
const shell = (title, drawing, view = '0 0 600 372') => `<svg viewBox="${view}" class="lr-art" role="img" aria-label="${title}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="lr-grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M0 30V0H30" stroke="#709bb2" stroke-width="0.7" opacity=".35" fill="none"/></pattern>
    <pattern id="lr-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(26)"><path d="M0 0V6" stroke="#7195a9" stroke-width="2"/></pattern>
    <linearGradient id="lr-fabric" x1="0" y1="0" x2="1" y2=".35"><stop stop-color="#a5c5d5"/><stop offset=".48" stop-color="#d9e9ef"/><stop offset="1" stop-color="#8caebf"/></linearGradient>
    <linearGradient id="lr-silver" x1="0" y1="0" x2="0" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#b8cfd8"/></linearGradient>
    <linearGradient id="lr-orange" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#af3915"/><stop offset="1" stop-color="#f36f36"/></linearGradient>
    <linearGradient id="lr-ink" x1="0" y1="0" x2=".6" y2=".75"><stop stop-color="#44677b"/><stop offset="1" stop-color="#112c40"/></linearGradient>
    <marker id="lr-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="#c44117"/></marker>
  </defs>
  <rect width="100%" height="100%" fill="url(#lr-grid)"/>
  <g stroke="#112c40" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">${drawing}</g></svg>`;

const pack = `
  <g transform="translate(196 10)">
    <path d="M27 251Q-9 250 -37 269L-31 298Q-6 292 39 299M177 253Q217 247 251 270L243 301Q219 290 171 300" fill="url(#lr-ink)"/>
    <path d="M-10 270h50v14h-50zM174 268h56v14h-56z" fill="#7898a8"/>
    <path d="M41 35C-4 33-6 80 3 158Q10 217-4 267L14 271 34 169 59 48M153 34C207 4 224 75 211 143Q209 195 218 253L199 260 181 172Z" fill="url(#lr-ink)"/>
    <path d="M74 29Q91 -3 127 17L135 36H123L116 23Q96 12 84 36Z" fill="#304d5f"/>
    <path d="M29 65Q39 21 92 24L147 31Q193 34 196 77L209 256Q210 318 164 331L56 327Q9 315 10 268L13 130Z" fill="url(#lr-fabric)"/>
    <path d="M18 127Q59 128 81 123L134 55Q59 67 37 46Q19 74 18 127Z" fill="#d2e6f1" stroke="none"/>
    <path d="M31 69Q71 30 154 56Q186 69 181 112L179 273Q173 327 128 326" stroke-width="5" stroke="#385769"/>
    <path d="M34 69Q71 30 154 56Q186 69 181 112L179 273Q173 327 128 326" stroke="#ebf4f7" stroke-dasharray="1 3" stroke-width="1.8"/>
    <path d="M27 116Q26 89 43 84Q112 67 150 94L169 279Q170 305 140 314L62 311Q24 308 25 272Z" fill="url(#lr-fabric)"/>
    <path d="M29 111Q67 74 144 106L157 290M43 87Q110 94 146 112L154 238" stroke-width="1.1" stroke="#608697"/>
    <path d="M112 93Q134 97 141 104L151 220" stroke-width="4" stroke="#375a6d"/>
    <path d="M112 93Q134 97 141 104L151 220" stroke="#bbd4df" stroke-width="1.5" stroke-dasharray="1 3"/>
    <path d="M113 90l-7 2-3 7 11 2zM105 95l-8 12q-4 9 1 11l10-18" fill="#d95424"/>
    <path d="M37 82Q69 63 137 79M23 282Q103 304 195 280" stroke="#5a7888" stroke-dasharray="2 3" stroke-width="1.2"/>
    <path d="M14 259Q43 279 101 279Q161 279 206 249L207 277Q199 326 160 331L58 327Q11 316 14 259Z" fill="url(#lr-ink)"/>
    <path d="M24 278Q64 301 164 294L159 318Q66 324 40 308Z" fill="url(#lr-hatch)" stroke="none"/>
    <path d="M15 174Q31 196 33 211L15 226 11 218ZM178 200Q195 191 205 183L206 218 180 235Z" fill="#597b8e"/>
    <path d="M64 237L95 130Q111 124 128 139L88 254Q80 266 64 237Z" fill="#91b2bf" opacity=".22" stroke="none"/>
    <path d="M49 249l42-43 18 18 8-10 22 27" stroke="#487181" stroke-width="2.2"/>
    <path d="M12 110L54 128 49 140 10 122ZM164 135l37-18 2 16-34 17ZM14 227l43 18-5 12-41-16ZM169 249l37-23 2 17-34 18Z" fill="url(#lr-ink)"/>
    <g fill="#112c40" stroke="#62879c" stroke-width="1.5">${repeat(2, i => `
      <path transform="translate(46 ${122 + 116*i}) rotate(15)" d="M0 0H17V20H0ZM4 4V16H12V4Z" fill-rule="evenodd"/>
      <path transform="translate(149 ${134 + 113*i}) rotate(-19)" d="M0 0H17V20H0ZM4 4V16H12V4Z" fill-rule="evenodd"/>`)}</g>
    <g transform="translate(84 141)" stroke="#133951" stroke-width="4"><path d="M0 24 15 0 29 23H19L15 16 10 24Z"/></g>
    <path d="M62 47l22-5 27 3 22 4M150 58l10 8M137 80l15 9M35 293l6 7" stroke="#fbfcfc" stroke-width="2"/>
    <path d="M183 68l-4-9 8-5 5 6-7 9-2 20q-7 6-7-2Z" fill="#dd5726"/>
  </g>`;

const beacon = `<g transform="translate(59 96) rotate(-13 40 68)">
  <path d="M53 125q13 21 -22 36t-8 52q20 31 70 8" stroke-width="5" stroke="#526f7b"/>
  <path d="M9 5L63 1Q78 1 80 15L82 122Q81 135 70 136L15 136Q2 133 2 124L0 22Q0 6 9 5Z" fill="url(#lr-ink)"/>
  <rect x="6" y="6" width="69" height="122" rx="10" fill="#ff6e36"/>
  <rect x="12" y="14" width="57" height="69" rx="9" fill="#213c4f"/>
  <rect x="18" y="20" width="44" height="48" rx="5" fill="url(#lr-silver)"/>
  <path d="M33 34Q24 42 33 50M47 34Q56 42 47 50M29 29Q14 42 29 55M51 29Q66 42 51 55" stroke-width="2.5"/>
  <circle cx="40" cy="42" r="4" fill="#153546"/>
  <circle cx="40" cy="102" r="11" fill="#112c40"/>
  <path d="M35 102h10m-5-5v10M25 76h9m11 0h9" stroke="white"/>
  <path d="M5 97H0m76-1h6M7 112H0m76-1h6"/>
</g>`;

const spade = `<g transform="translate(442 34) rotate(7 55 150)">
  <path d="M32 10H78V20H32Z" fill="url(#lr-ink)"/>
  <path d="M36 19L49 43H61L75 19M52 26H59L57 31H54Z" fill="#819fac"/>
  <path d="M49 40H62V136H49Z" fill="url(#lr-silver)"/>
  <path d="M46 126H65V214H46Z" fill="url(#lr-ink)"/>
  <path d="M53 49V120M51 145V184" stroke="#f6f8f9"/>
  <path d="M13 207Q18 194 42 194L46 181H66L71 194Q98 196 101 207L113 287Q114 301 105 303L4 306Q-4 304-3 293Z" fill="url(#lr-silver)"/>
  <path d="M12 291Q52 284 99 291L87 213 70 206 64 269 47 270 40 207 22 212Z" fill="#a3bfcb" stroke="none"/>
  <path d="M15 289L23 215M101 288L87 215M40 208L45 270M70 206L65 269M5 297L108 294" stroke="#63889c"/>
  <path d="M45 187H65L62 221Q55 238 49 221Z" fill="#f05623"/>
  <circle cx="55" cy="211" r="3" fill="#f6f8f9"/>
</g>`;

export function packingArt() {
  return shell('Рюкзак для скитура, лавинный датчик и металлическая лопата', `
    <ellipse cx="308" cy="347" rx="133" ry="6" fill="#1a3d58" opacity=".09" stroke="none"/>${spade}${pack}${beacon}`);
}

const boot = `<g>
  <path d="M189 252H383L390 257V268H174Q166 264 169 257L177 252Z" fill="#273d4e"/>
  <path d="M171 261H389" stroke="#c1d7e1" stroke-width="2"/>
  <path d="M189 257Q179 239 202 230L242 215L278 183L282 138L278 119L344 108L368 124L360 184Q351 203 378 230L379 257Z" fill="url(#lr-silver)" stroke-width="2.6"/>
  <path d="M262 132L324 118L345 175L328 209L292 197L278 173Z" fill="#53788e"/>
  <path d="M289 165L268 112L261 68L313 56L342 70L354 128L341 168Z" fill="url(#lr-ink)"/>
  <path d="M287 93L260 80L259 57L269 54L280 84ZM311 61L319 31L331 31L332 68Z" fill="#203c50"/>
  <path d="M277 101L256 83L309 76L351 82L361 154L346 203L319 219L293 204L270 164Z" fill="url(#lr-fabric)" stroke-width="2.6"/>
  <path d="M269 107L313 102L348 99M272 113L285 155L326 144L315 107M326 109L337 144L350 139M278 162L324 151L343 169L326 202L304 198L293 181" stroke="#628ca3"/>
  <path d="M278 143L267 112M285 168L292 181M329 203L344 182" stroke="#fff" stroke-width="3"/>
  <path d="M259 87L313 82L350 87L351 103L264 108Z" fill="#3c5365"/>
  <path d="M285 87L315 84V102L286 104Z" fill="url(#lr-orange)"/>
  <path d="M322 86L328 100M333 87L338 102" stroke="#8dabb8"/>
  <path d="M350 119L364 113L371 143L362 163L354 188L345 189L351 151Z" fill="#213e50"/>
  <path d="M356 126L363 126L366 141L356 155Z" fill="#e85b29"/>
  <path d="M347 218L366 249L277 249Q290 223 306 220M195 248L213 233L248 226L285 209" stroke="#7394a7"/>
  <g stroke-width="1.5">${repeat(2, i => `<g transform="translate(${275 - i * 28} ${121 + i * 80}) rotate(${i ? 49 : -8})">
  <path d="M-8 0H60V12H-8Z" fill="url(#lr-silver)"/>
  <path d="M32 -3H61L65 13H40L33 5Z" fill="#193849"/>
  <rect x="11" y="-2" width="14" height="17" fill="#ec6430" rx="2"/>
  <path d="M-8 4H5M-8 8H5"/></g>`)}</g>
  <circle cx="317" cy="190" r="14" fill="#fff"/><circle cx="317" cy="190" r="9" fill="url(#lr-ink)"/><circle cx="317" cy="190" r="3" fill="white"/>
  <path d="M184 241L190 253L235 248L230 238L211 237Z" fill="#314f62"/>
  <path d="M251 238L283 215L295 222L268 239Z" fill="#668a9e" stroke-width="1"/>
</g>`;

const alpineToe = `<path d="M84 281L94 263L117 241L155 232L183 237L181 255L167 254L169 270L193 272L198 285H102Z" fill="url(#lr-ink)"/>
  <path d="M103 261L118 247L150 241L149 251L123 257L112 275H97Z" fill="#aac5d3"/>
  <path d="M153 231L167 230L179 240L171 249L155 245Z" fill="#748f9f"/><circle cx="129" cy="268" r="5" fill="#ec6634"/>`;
const alpineHeel = `<path d="M368 284V270L390 269L392 249L380 245L375 233L399 213L418 219L448 241L444 254L424 259L433 272L451 278V286Z" fill="url(#lr-ink)"/>
  <path d="M383 234L397 222L423 231L433 246H419L406 241L389 243Z" fill="#a9c9d8"/>
  <path d="M414 222L458 201L463 215L451 233L439 238Z" fill="#4a7287"/>
  <path d="M425 224L454 209L443 225Z" fill="#ff743e"/><circle cx="411" cy="253" r="10" fill="url(#lr-silver)"/><circle cx="411" cy="253" r="4" fill="#486075"/>`;
const pinToe = `<path d="M126 282L135 274L161 271L172 248L192 241L206 252L208 269L237 278V285H123Z" fill="url(#lr-ink)"/>
  <path d="M151 274L116 256L109 259L129 276H143ZM169 261L183 248L194 257L182 271L164 274Z" fill="url(#lr-silver)"/>
  <circle cx="184" cy="252" r="5" fill="#dc5625"/>`;
const pinHeel = `<path d="M361 284L378 275L396 268L396 241L430 245L432 275L443 281V286Z" fill="url(#lr-ink)"/><path d="M394 252L432 257L429 272H396Z" fill="#b6cfda"/>
  <path d="M403 251L403 234H418L427 251M389 255H403" fill="#909eae"/><circle cx="409" cy="264" r="4" fill="#e25324"/>`;
const ski = `<path d="M12 263Q44 281 84 282C191 285 222 285 285 285L516 284Q566 283 590 276L589 285Q557 293 507 293H94Q37 293 12 263Z" fill="url(#lr-silver)" stroke-width="2.5"/>
  <path d="M44 284Q57 295 111 295H521Q566 293 585 288" stroke="#112c40" stroke-width="4"/>`;
const curve = `<path d="M491 246Q482 196 461 176" stroke="#c44117" stroke-dasharray="4 6" stroke-width="4" marker-end="url(#lr-arrow)"/>`;
export function bootArt() {
  return shell('Наружная длина подошвы BSL измеряется от носка до пятки ботинка', `
    <g transform="translate(-27 -15) scale(1.16)">${boot}</g>
    <path d="M168 302V342M425 302V342M172 326H247M421 326H349" stroke="#c44117" stroke-width="2.5"/>
    <path d="M171 326H247M421 326H349" stroke="#c44117" stroke-width="3" marker-start="url(#lr-arrow)"/>
    <text x="297" y="334" font-size="25" fill="#112c40" stroke="none" text-anchor="middle">BSL</text>`);
}

export function bindingArt(mode, frame, label) {
  const up = mode === 'up';
  const useFrame = frame === 'frame';
  const useHybrid = frame === 'hybrid';
  const turn = useFrame ? 'rotate(-14 105 285)' : 'rotate(-17 184 252)';
  const pivot = useFrame ? [105, 285] : [184, 252];
  const contact = useFrame ? alpineToe + alpineHeel : '';
  const anchor = useFrame ? '' : ((useHybrid && !up) ? alpineToe : pinToe) + (useHybrid ? alpineHeel : pinHeel);
  return shell(label, `
    ${ski}
    ${up ? curve + '<path d="M65 300H545" stroke="#cc451d" stroke-width="6" stroke-dasharray="2 4"/>' : ''}
    <g transform="${up ? turn : ''}">${boot}${contact}
      ${useFrame ? '<rect width="354" height="10" x="100" y="276" rx="3" fill="#47637a"/><path d="M185 281H376" stroke="#b4c9d2" stroke-width="3"/>' : ''}
    </g>
    ${anchor}
    ${up ? `<circle cx="${pivot[0]}" cy="${pivot[1]}" r="14" stroke="#b44118" stroke-width="2.5" fill="#fff"/>
    <circle cx="${pivot[0]}" cy="${pivot[1]}" r="7" fill="#cf461d" stroke="none"/>
    <path d="M${pivot[0]} ${pivot[1] + 14}V328H241" stroke="#b44118"/>
    <text x="249" y="336" fill="#853210" stroke="none" font-size="23">Ось поворота</text>` : ''}`);
}
export function skinArt(direction) {
  const glide = direction === 'glide';
  const dx = glide ? 26 : 10;
  const dy = glide ? 15 : 33;
  return shell(glide ? 'Камус движется к носку лыжи. Ворс ложится к пятке' : 'При движении назад ворс приподнимается и цепляется за снег', `
    <g transform="translate(0 20) scale(1 .35)">
      <path d="M22 133Q29 57 71 70Q332 114 521 84Q568 80 578 112V242Q568 276 522 270Q312 230 74 278Q27 287 22 195Z" stroke-width="5" fill="#fff"/>
      <path d="M30 150Q33 83 72 89Q334 129 524 102Q565 100 569 128V227Q559 255 523 252Q314 215 73 257Q35 262 30 204Z" stroke-width="4" fill="url(#lr-orange)"/>
      <path d="M30 150Q33 83 72 89Q334 129 524 102Q565 100 569 128V227Q559 255 523 252Q314 215 73 257Q35 262 30 204Z" stroke-width="2" fill="url(#lr-hatch)" opacity=".45"/>
      <path d="M535 141H586V215H535V195H512V161H535Z" fill="url(#lr-ink)" stroke-width="3"/>
      <path d="M23 130H64V219H23M24 130Q7 164 24 219" stroke-width="5" fill="url(#lr-ink)"/>
      <path d="M20 164H28M541 173H567" stroke-width="10" stroke="silver"/>
    </g>
    <circle cx="285" cy="83" r="45" stroke-width="2.5" fill="#fff" fill-opacity=".29" stroke="#12374c"/>
    <path d="M242 100L40 200M328 100L552 200" stroke-width="1.5" stroke-dasharray="5 5" stroke="#668697"/>
    <path d="M${glide ? 366 : 208} 163H${glide ? 208 : 366}" stroke="#c44117" stroke-width="5" marker-end="url(#lr-arrow)"/>
    <path d="M41 205H559V238H41Z" fill="url(#lr-ink)"/><path d="M41 211H559V223H41Z" fill="url(#lr-fabric)"/>
    <path d="M41 239H559V249H41Z" fill="#ff7b3c"/>
    <path d="M22 ${248 + dy}${repeat(36, i=>`l7 ${6 - (i * 13) % 12} 8 ${-6 + (i * 13) % 12}`)}V330H22Z" fill="white" stroke="#8aaec1"/>
    ${repeat(80, i => `<path d="M${41 + i * 6.25} 250q${dx / 3} ${dy * 0.72} ${dx} ${dy + (i % 5) - 2}" stroke-width="3" stroke="${i % 3 ? '#c44117' : '#f37d4a'}"/>`)}
    ${repeat(70, i => `<circle cx="${32 + ((i * 39) % 530)}" cy="${290 + ((i * 13) % 32)}" r="${1 + i%3}" stroke="none" fill="#a2bed1"/>`)}
    <text x="23" y="27" fill="#31516a" stroke="none" font-size="21">Носок</text>
    <text x="579" y="27" fill="#31516a" stroke="none" font-size="21" text-anchor="end">Пятка</text>`);
}

export function skiArt(width) {
  const side = width === 'wide' ? 31 : 19;
  return shell('Вид лыжи снизу. Отметка показывает талию под ботинком', `
    <path d="M309 42V334M289 42V334" stroke="#648699" stroke-dasharray="5 6"/>
    <g transform="translate(301 185)"><path d="M-275 0Q-264 ${-side-36} -205 ${-side-19} Q-14 ${-side+21} 219 ${-side-13} Q259 ${-side-20} 267 ${-side+2}V${side-2}Q261 ${side+17} 218 ${side+14}Q-10 ${side-23} -205 ${side+20}Q-265 ${side+34} -275 0Z" fill="url(#lr-ink)"/>
    <path d="M-100 ${-side+2}L-11 ${side-2}L-40 ${-side-2}M-30 ${-side+2}L88 ${side-3}L66 ${-side+1}Z" fill="#6f96aa"/>
    <path d="M-246 1L-218 -17L-205 2L-199 -6L-183 9" stroke="#c4e3f0" stroke-width="4"/>
    <path d="M0 ${-side+2}V${side-2}" stroke="#fc6b30" stroke-width="11"/>
    <path d="M0 -87V${-side-7} M0 87V${side+7}" stroke="#c44117" stroke-width="3" marker-end="url(#lr-arrow)"/>
    <text x="0" y="-103" font-size="26" text-anchor="middle" stroke="none" fill="#143749">Талия</text>
    </g>`);
}

// Exact perpendicular cut through a simple hill. Its western slope is steeper.
export const altitude = (p) => Math.round(1800 + 100 * (p < 35 ? p / 35 : (100 - p) / 65));
export function terrainArt() {
  return shell('Учебный холм с вершиной 1900 м. Слева горизонтали расположены теснее, чем справа. Под схемой дан разрез по пунктиру.', `
    <g transform="translate(0 100)">
      ${repeat(10, i => {
        const west = 229 - (10 - i) * 35;
        const east = 229 + (10 - i) * 65;
        return `<ellipse cx="${(west + east) / 2}" cy="0" rx="${(east - west) / 2}" ry="${(10 - i) * 18}" fill="${i >= 5 ? '#b2d4e4' : 'none'}" fill-opacity=".56" stroke="${i === 5 ? '#224a66' : '#6c97aa'}" stroke-width="${i === 5 ? 2.5 : 1.2}"/>`;
      })}
      <path d="M54 0H554" stroke-dasharray="7 7" stroke="#132d42"/>
      <circle cx="229" cy="0" r="4" fill="#112c40"/>
      <text x="229" y="-27" fill="#102e40" stroke="none" font-size="20" text-anchor="middle">1 900 м</text>
    </g>
    <rect x="0" y="202" width="600" height="175" fill="#f0f5f7" stroke="none"/>
    <path d="M54 319L229 231L554 319Z" fill="url(#lr-fabric)"/>
    <path d="M54 100V319M554 100V319M229 100V231" stroke="#628699" stroke-width="1.6" stroke-dasharray="3 5"/>
    <text x="54" y="350" font-size="20" fill="#14374b" stroke="none">1 800 м</text>
    <text x="554" y="350" font-size="20" fill="#14374b" stroke="none" text-anchor="end">1 800 м</text>
    <g stroke="#b83d19" fill="#fff" stroke-width="4" data-marker>
      <path d="M229 100V231" stroke-width="2.5"/>
      <circle cx="229" cy="100" r="9"/><circle cx="229" cy="231" r="9"/>
    </g>`);
}

export function positionMarker(root, p) {
  const mark = root.querySelector('[data-marker]');
  const x = 54 + p * 5;
  const y = 319 - (altitude(p) - 1800) * .88;
  mark.querySelector('path').setAttribute('d', `M${x} 100V${y}`);
  mark.querySelectorAll('circle').forEach((circle, index) => {
    circle.setAttribute('cx', x);
    if (index) circle.setAttribute('cy', y);
  });
}
