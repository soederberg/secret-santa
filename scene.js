/* Bygger upp landskapet: stjärnor, granar, glitter, renar på marken och renar framför släden. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Stjärnor: de flesta statiska, några blinkar via två lager som tonas växelvis
  const stars = document.getElementById('stars');
  const twA = document.getElementById('twA'), twB = document.getElementById('twB');
  for (let i = 0; i < 140; i++) {
    const cx = rnd() * 1600, cy = rnd() * 520, r = rnd() * 1.8 + .4;
    const layer = cy < 380 && i % 3 === 0 ? (i % 2 ? twA : twB) : stars;
    el('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: (layer === stars ? r : r + .6).toFixed(2), fill: '#fff', opacity: (rnd() * .6 + .4).toFixed(2) }, layer);
  }

  // Gran med snö (och ibland ljusslinga)
  const LIGHTS = ['#ffd84a', '#ff5a5a', '#5ad1ff', '#7dff8a'];
  function tree(parent, x, y, s, shade, lights) {
    const g = el('g', { transform: `translate(${x} ${y}) scale(${s})` }, parent);
    el('rect', { x: -6, y: -14, width: 12, height: 18, fill: '#3b2a20' }, g);
    const tiers = [[0, 60], [-30, 50], [-58, 38], [-82, 26]];
    tiers.forEach(([ty, w], i) => {
      el('path', { d: `M${-w} ${ty - 4} L0 ${ty - 56} L${w} ${ty - 4} Z`, fill: shade }, g);
      el('path', { d: `M${-w * .55} ${ty - 30} L0 ${ty - 56} L${w * .55} ${ty - 30} Q ${w * .25} ${ty - 24} 0 ${ty - 32} Q ${-w * .25} ${ty - 24} ${-w * .55} ${ty - 30}Z`, fill: '#f4f8ff' }, g);
      el('path', { d: `M${-w} ${ty - 4} Q ${-w / 2} ${ty - 12} 0 ${ty - 6} Q ${w / 2} ${ty - 12} ${w} ${ty - 4} Q ${w / 2} ${ty + 2} 0 ${ty - 2} Q ${-w / 2} ${ty + 2} ${-w} ${ty - 4}Z`, fill: '#eaf0fb' }, g);
      if (lights) {
        for (let k = 0; k < 4; k++) {
          const bx = -w * .7 + (k / 3) * w * 1.4;
          const by = ty - 12 - Math.abs(bx) * .15;
          // ljusen läggs i blinklagren med absoluta koordinater
          const on = (k + i) % 2 ? twA : twB;
          el('circle', { cx: (x + bx * s).toFixed(1), cy: (y + by * s).toFixed(1), r: (4 * s).toFixed(1), fill: LIGHTS[(k + i) % 4] }, on);
          el('circle', { cx: (x + bx * s).toFixed(1), cy: (y + by * s).toFixed(1), r: (3 * s).toFixed(1), fill: LIGHTS[(k + i) % 4], opacity: .45 }, document.getElementById('treesFront'));
        }
      }
    });
    el('path', { d: 'M0 -150 l5 11 12 1 -9 8 3 12 -11 -7 -11 7 3 -12 -9 -8 12 -1z', fill: lights ? '#ffd84a' : 'none' }, g);
  }

  const back = document.getElementById('treesBack');
  [[60, 615, .45], [140, 605, .55], [230, 600, .4], [420, 596, .5], [500, 590, .42], [930, 570, .45],
   [1010, 575, .5], [1100, 582, .4], [1420, 578, .5], [1510, 585, .44]].forEach(([x, y, s]) => tree(back, x, y, s, '#1e4a4a'));

  const mid = document.getElementById('treesMid');
  [[40, 712, .8], [200, 690, 1], [330, 700, .75], [600, 688, .7], [700, 684, .9], [900, 676, .75],
   [1040, 668, .85], [1420, 690, .95], [1560, 692, .8]].forEach(([x, y, s]) => tree(mid, x, y, s, '#185038'));

  const front = document.getElementById('treesFront');
  [[90, 830, 1.5, true], [1500, 820, 1.6, true], [360, 812, 1.1], [1260, 806, 1.15]].forEach(([x, y, s, l]) => tree(front, x, y, s, '#14472f', l));

  // Glitter i snön
  for (let i = 0; i < 40; i++) {
    el('circle', { cx: (rnd() * 1600).toFixed(0), cy: (800 + rnd() * 95).toFixed(0), r: 1.8, fill: '#fff' }, i % 2 ? twA : twB);
  }

  // Renar framför släden (siluetter)
  const sleigh = document.getElementById('sleigh');
  for (let i = 0; i < 4; i++) {
    const g = el('g', { transform: `translate(${90 + i * 46} ${-12 - i * 4})`, stroke: 'none' }, sleigh);
    el('ellipse', { cx: 0, cy: 0, rx: 16, ry: 7 }, g);
    el('path', { d: 'M12 -3 L20 -16 L26 -15 L18 0Z' }, g);
    el('ellipse', { cx: 25, cy: -16, rx: 6, ry: 3.5 }, g);
    el('path', { d: 'M20 -19 l-3 -9 M20 -22 l-6 -3 M23 -19 l2 -9 M24 -24 l5 -2', stroke: '#1a1440', 'stroke-width': 1.6, fill: 'none' }, g);
    el('path', { d: 'M-10 4 l-8 10 M-6 4 l-2 12 M8 4 l6 10 M11 3 l10 6', stroke: '#1a1440', 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none' }, g);
  }

  // Renar på marken
  function reindeer(svg, scarf) {
    svg.innerHTML = `
      <g>
        <g class="tail"><ellipse cx="34" cy="104" rx="9" ry="12" fill="#f3ead8"/></g>
        <!-- bakre ben -->
        <rect x="52" y="128" width="11" height="62" rx="5" fill="#6b4226"/>
        <rect x="118" y="128" width="11" height="62" rx="5" fill="#6b4226"/>
        <rect x="51" y="184" width="13" height="10" rx="3" fill="#2b1d16"/>
        <rect x="117" y="184" width="13" height="10" rx="3" fill="#2b1d16"/>
        <!-- kropp -->
        <ellipse cx="90" cy="118" rx="62" ry="32" fill="#9a6435"/>
        <ellipse cx="94" cy="132" rx="44" ry="15" fill="#c79a6a"/>
        <!-- främre ben -->
        <rect x="66" y="132" width="12" height="62" rx="5" fill="#8a5a2f"/>
        <rect x="132" y="130" width="12" height="64" rx="5" fill="#8a5a2f"/>
        <rect x="65" y="188" width="14" height="10" rx="3" fill="#2b1d16"/>
        <rect x="131" y="188" width="14" height="10" rx="3" fill="#2b1d16"/>
        <!-- hals -->
        <path d="M128 104 Q 140 70 152 62 L170 74 Q 160 96 150 118Z" fill="#9a6435"/>
        <path d="M140 108 Q 150 84 160 74" stroke="#f3ead8" stroke-width="10" stroke-linecap="round" opacity=".7"/>
        <!-- halsduk -->
        <path d="M134 96 Q 150 104 166 90 L170 100 Q 152 116 132 106Z" fill="${scarf}"/>
        <path d="M150 104 l-4 26 l10 -2 l2 -24Z" fill="${scarf}"/>
        <circle cx="146" cy="110" r="6" fill="#ffcf3f" stroke="#c99a12" stroke-width="1.5"/>
        <!-- huvud -->
        <g class="head">
          <path d="M158 54 q-14 -24 -10 -46 M154 36 q-14 -6 -18 -20 M152 24 q-10 -4 -10 -14 M172 52 q4 -26 22 -38 M178 38 q12 -2 20 -14 M184 26 q2 -10 10 -14" stroke="#e5c89a" stroke-width="5" fill="none" stroke-linecap="round"/>
          <ellipse cx="150" cy="58" rx="8" ry="5" fill="#7a4b26" transform="rotate(-30 150 58)"/>
          <ellipse cx="178" cy="66" rx="24" ry="17" fill="#a96f3c"/>
          <ellipse cx="196" cy="74" rx="13" ry="10" fill="#d6b08a"/>
          <circle cx="205" cy="71" r="6" fill="#3a2418"/>
          <circle cx="203" cy="69" r="2" fill="#fff" opacity=".6"/>
          <ellipse class="eye" cx="178" cy="60" rx="3.5" ry="4.5" fill="#1d1a33"/>
          <circle cx="179" cy="58.5" r="1.2" fill="#fff"/>
          <path d="M194 82 q4 3 8 0" stroke="#3a2418" stroke-width="2" fill="none" stroke-linecap="round"/>
        </g>
      </g>`;
  }
  reindeer(document.getElementById('deerL'), '#2f9e5b');
  reindeer(document.getElementById('deerR'), '#d42a3a');
})();
