/* Side-profile car drawings. Every car faces right. viewBox 0 0 240 100, body sits on y=80, wheels centre on y=80. */
const TPL = {
  coupe: { body:'M14 72 C14 64 18 60 26 58 L52 54 C66 38 86 30 108 30 C128 30 140 36 152 48 L206 54 C222 56 230 62 230 70 L230 76 C230 79 228 80 225 80 L18 80 C15 80 14 78 14 74 Z',
    glass:'M62 54 C74 42 90 36 106 36 C122 36 132 41 142 51 Z', pillar:[104,36,53], door:'M146 53 L146 78 M100 56 L102 78',
    line:'M26 62 C90 57 160 56 222 62', head:[219,59,9,5], tail:[14,61,5,6], w:[60,188], r:16 },
  muscle: { body:'M10 76 L10 60 C10 56 13 54 18 54 L48 52 L66 36 C68 34 70 33 74 33 L122 33 C128 33 131 35 134 38 L148 52 L222 54 C228 54 231 58 231 62 L231 76 C231 79 229 80 226 80 L14 80 C11 80 10 79 10 76 Z',
    glass:'M72 52 L80 38 L104 38 L104 52 Z M109 52 L109 38 L126 38 C129 38 131 40 132 42 L140 52 Z', door:'M142 54 L142 78 M96 54 L96 78',
    line:'M14 60 L228 61', head:[222,57,8,6], tail:[10,58,4,8], w:[54,190], r:16, stripe:true },
  super: { body:'M12 72 C12 64 16 60 26 58 L70 54 C92 40 112 33 134 33 C152 33 166 40 180 50 C200 56 222 60 230 66 L230 76 C230 79 228 80 225 80 L16 80 C13 80 12 78 12 72 Z',
    glass:'M96 52 C108 42 120 38 134 38 C148 38 160 43 170 51 Z', intake:'M60 66 L94 58 L100 66 L90 72 Z', door:'M100 56 L108 76',
    line:'M20 64 C80 60 160 58 226 66', head:[212,62,13,4], tail:[12,62,7,4], w:[62,192], r:16 },
  hatch: { body:'M14 76 L14 56 C14 50 17 46 24 45 L30 44 L46 26 C48 24 50 23 54 23 L136 23 C144 23 148 26 152 31 L166 46 L208 50 C218 52 226 56 226 64 L226 76 C226 79 224 80 221 80 L18 80 C15 80 14 79 14 76 Z',
    glass:'M38 44 L52 28 L88 28 L88 44 Z M94 44 L94 28 L134 28 C140 28 144 30 146 34 L156 44 Z', door:'M92 46 L92 78 M158 47 L160 78',
    line:'M18 56 L222 58', head:[214,55,9,6], tail:[14,50,4,8], w:[52,186], r:15 },
  bug: { body:'M16 78 C12 70 14 58 24 50 C40 30 70 20 104 20 C140 20 162 30 178 46 C196 50 214 56 222 66 C226 72 224 80 218 80 L22 80 C18 80 17 79 16 78 Z',
    glass:'M58 46 C68 32 84 27 102 27 L102 46 Z M108 46 L108 27 C128 28 142 34 154 46 Z', door:'M106 48 L106 78',
    line:'M24 58 C80 52 160 52 218 62', head:[208,55,9,8], tail:[16,60,4,7], w:[58,186], r:15 },
  wagon: { body:'M12 78 L12 50 C12 46 14 44 18 44 L24 30 C25 28 27 27 30 27 L144 27 C150 27 154 29 157 33 L170 48 L218 52 C224 53 228 57 228 63 L228 76 C228 79 226 80 223 80 L16 80 C13 80 12 79 12 78 Z',
    glass:'M28 46 L32 32 L76 32 L76 46 Z M82 46 L82 32 L116 32 L116 46 Z M122 46 L122 32 L144 32 C148 32 150 34 152 36 L160 46 Z', door:'M80 48 L80 78 M120 48 L120 78',
    line:'M14 56 L224 58', head:[220,56,7,6], tail:[12,50,4,10], w:[50,190], r:15 },
  sedan: { body:'M12 76 L12 60 C12 55 15 53 20 52 L56 50 L76 32 C78 30 80 29 84 29 L140 29 C146 29 150 31 154 35 L172 50 L216 54 C224 55 228 60 228 66 L228 76 C228 79 226 80 223 80 L16 80 C13 80 12 79 12 76 Z',
    glass:'M82 50 L92 35 L118 35 L118 50 Z M124 50 L124 35 L144 35 C148 35 150 37 152 39 L162 50 Z', door:'M122 52 L122 78 M80 52 L82 78',
    line:'M16 60 L224 62', head:[218,58,8,5], tail:[12,58,4,7], w:[54,190], r:16, wing:'M16 44 L42 44 L40 49 L20 50 Z' },
  suv: { body:'M10 80 L10 44 C10 38 13 34 18 33 L36 30 L50 14 C52 12 54 11 58 11 L162 11 C168 11 172 13 175 17 L186 32 L222 38 C228 39 231 44 231 50 L231 76 C231 79 229 80 226 80 L14 80 C11 80 10 79 10 80 Z',
    glass:'M44 31 L54 17 L98 17 L98 31 Z M104 31 L104 17 L140 17 L140 31 Z M146 31 L146 17 L164 17 C168 17 170 19 172 22 L178 31 Z', door:'M102 34 L102 78 M144 34 L144 78',
    line:'M12 50 L228 52', head:[222,44,8,7], tail:[10,40,4,12], w:[52,190], r:18 },
  truck: { body:'M8 78 L8 46 L122 46 L124 22 C124 18 127 16 131 16 L170 16 C175 16 178 18 180 22 L192 42 L222 46 C228 47 232 52 232 58 L232 76 C232 79 230 80 227 80 L12 80 C9 80 8 79 8 78 Z',
    glass:'M130 40 L130 22 L160 22 L160 40 Z M166 40 L166 22 L172 22 C175 22 177 24 178 26 L186 40 Z', door:'M164 44 L164 78',
    bed:'M8 46 L122 46 L122 50 L8 50 Z', line:'M10 57 L230 57', head:[224,52,7,7], tail:[8,52,4,10], w:[50,194], r:17 },
  cyber: { body:'M8 78 L8 54 L128 16 L232 48 L232 76 C232 79 230 80 227 80 L12 80 C9 80 8 79 8 78 Z',
    glass:'M112 30 L128 22 L178 37 L170 41 Z', door:'M118 40 L118 78 M160 40 L160 78',
    line:'M8 62 L232 60', head:[196,47,34,2], tail:[8,55,4,4], w:[52,192], r:17, steel:true },
  conv: { body:'M12 76 C12 68 14 62 22 60 L60 56 L88 54 L96 50 L118 50 L132 36 L136 36 L134 52 L208 56 C220 57 230 62 230 70 L230 76 C230 79 228 80 225 80 L16 80 C13 80 12 79 12 76 Z',
    glass:'M120 50 L132 38 L134 38 L132 50 Z', seat:'M86 54 C86 42 98 40 102 46 L104 52 Z', door:'M108 55 L110 78',
    line:'M16 62 C80 58 160 58 226 64', head:[220,62,9,5], tail:[12,64,5,6], w:[60,190], r:16 },
};
let ART_N = 0;
const hsl = (h,s,l) => `hsl(${h} ${Math.max(0,Math.min(100,s)).toFixed(0)}% ${Math.max(0,Math.min(100,l)).toFixed(0)}%)`;

function wheelSVG(x, r, era, id){
  const cy = 80;
  let s = `<circle cx="${x}" cy="${cy}" r="${r+3.5}" fill="#06080b"/><circle cx="${x}" cy="${cy}" r="${r}" fill="#15181c"/>` +
          `<circle cx="${x}" cy="${cy}" r="${r-1.6}" fill="none" stroke="#262b31" stroke-width="1.2"/>`;
  if (era === 'classic'){
    s += `<circle cx="${x}" cy="${cy}" r="${r*.6}" fill="url(#${id}c)"/><circle cx="${x}" cy="${cy}" r="${r*.6}" fill="none" stroke="#7d8792" stroke-width="1"/>` +
         `<circle cx="${x}" cy="${cy}" r="${r*.24}" fill="#f1f4f7" stroke="#9aa3ad" stroke-width=".8"/>`;
  } else if (era === 'modern'){
    s += `<circle cx="${x}" cy="${cy}" r="${r*.66}" fill="#2a2f36"/>`;
    for (let k=0;k<5;k++){ const a = k*72*Math.PI/180 - Math.PI/2; s += `<line x1="${x}" y1="${cy}" x2="${(x+Math.cos(a)*r*.64).toFixed(1)}" y2="${(cy+Math.sin(a)*r*.64).toFixed(1)}" stroke="#b5bec8" stroke-width="${(r*.2).toFixed(1)}" stroke-linecap="round"/>`; }
    s += `<circle cx="${x}" cy="${cy}" r="${r*.66}" fill="none" stroke="#b5bec8" stroke-width="1.4"/><circle cx="${x}" cy="${cy}" r="${r*.17}" fill="#dde3e9"/>`;
  } else {
    s += `<circle cx="${x}" cy="${cy}" r="${r*.72}" fill="#1c2026"/><rect x="${x-r*.62}" y="${cy-r*.5}" width="${r*.3}" height="${r*.62}" rx="2" fill="#e0301e"/>`;
    for (let k=0;k<10;k++){ const a = k*36*Math.PI/180; s += `<line x1="${x}" y1="${cy}" x2="${(x+Math.cos(a)*r*.7).toFixed(1)}" y2="${(cy+Math.sin(a)*r*.7).toFixed(1)}" stroke="#8d97a2" stroke-width="1.3"/>`; }
    s += `<circle cx="${x}" cy="${cy}" r="${r*.72}" fill="none" stroke="#9aa3ad" stroke-width="1.2"/><circle cx="${x}" cy="${cy}" r="${r*.14}" fill="#c9d0d7"/>`;
  }
  return s;
}

/* car: entry from CARS; paint: index into PAINTS; c: condition 0..1 */
function carSVG(car, paint, c){
  const t = TPL[car.body], id = 'cg' + (++ART_N);
  let P = PAINTS[(paint|0) % PAINTS.length];
  if (t.steel) P = {h:210, s:6, l:70};
  const sat = P.s * (0.4 + 0.6*c), L = P.l - (1-c)*5;
  const hi = hsl(P.h, sat, L+16), mid = hsl(P.h, sat, L), lo = hsl(P.h, sat, L-16), edge = hsl(P.h, sat, Math.max(4, L-26));
  let wear = '';
  if (c < 0.45){
    const n = c < 0.2 ? 8 : 4, seed = (car.id.length*37 + (paint|0)*11);
    for (let i=0;i<n;i++){
      const x = 24 + ((seed*(i+3)*13) % 190), y = 50 + ((seed*(i+7)*7) % 26), rx = 4 + (i%4)*2.5, ry = 2.5 + (i%3)*1.5;
      wear += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#6e3a1c" opacity=".55"/><ellipse cx="${x+1}" cy="${y}" rx="${rx*.5}" ry="${ry*.5}" fill="#4a2410" opacity=".6"/>`;
    }
    wear += `<rect x="0" y="62" width="240" height="20" fill="url(#${id}d)"/>`;
  }
  const shine = c >= 0.88 ? .55 : c >= 0.65 ? .32 : .14;
  const lights = (t.head ? `<rect x="${t.head[0]}" y="${t.head[1]}" width="${t.head[2]}" height="${t.head[3]}" rx="2" fill="#fff4d6"/>` : '') +
                 (t.tail ? `<rect x="${t.tail[0]}" y="${t.tail[1]}" width="${t.tail[2]}" height="${t.tail[3]}" rx="1.5" fill="#d8262e"/>` : '');
  const wheels = t.w.map(x => wheelSVG(x, t.r, car.era, id)).join('');
  return `<svg viewBox="0 0 240 100" role="img" aria-label="${car.name}">
<defs>
 <linearGradient id="${id}p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
 <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8aa6bd"/><stop offset=".38" stop-color="#2c4054"/><stop offset=".46" stop-color="#4b647c"/><stop offset=".54" stop-color="#1b2a39"/><stop offset="1" stop-color="#0b131b"/></linearGradient>
 <linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3a22" stop-opacity="0"/><stop offset="1" stop-color="#5a3a22" stop-opacity=".7"/></linearGradient>
 <radialGradient id="${id}c" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#c3cbd4"/><stop offset="1" stop-color="#7b8590"/></radialGradient>
 <clipPath id="${id}k"><path d="${t.body}"/></clipPath>
</defs>
<ellipse cx="120" cy="97" rx="104" ry="3.5" fill="#000" opacity=".45"/>
${t.wing ? `<path d="${t.wing}" fill="${edge}"/>` : ''}
<path d="${t.body}" fill="url(#${id}p)" stroke="${edge}" stroke-width="1"/>
<g clip-path="url(#${id}k)">
 ${t.bed ? `<path d="${t.bed}" fill="${edge}"/>` : ''}
 ${t.stripe ? `<rect x="0" y="64" width="240" height="3" fill="#fff" opacity=".7"/>` : ''}
 ${t.intake ? `<path d="${t.intake}" fill="#0b0e12" opacity=".85"/>` : ''}
 <path d="${t.door}" stroke="${edge}" stroke-width="1" fill="none" opacity=".8"/>
 ${wear}
 <path d="${t.line}" stroke="#fff" stroke-width="1.6" fill="none" opacity="${shine}"/>
</g>
${t.seat ? `<path d="${t.seat}" fill="#1b1e23"/>` : ''}
<path d="${t.glass}" fill="url(#${id}g)"/>
${t.pillar ? `<line x1="${t.pillar[0]}" y1="${t.pillar[1]}" x2="${t.pillar[0]}" y2="${t.pillar[2]}" stroke="${mid}" stroke-width="3"/>` : ''}
${lights}
${wheels}
</svg>`;
}
