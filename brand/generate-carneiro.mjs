// Gera o logo ESPECTRA em brand/: cabeça de carneiro (ruminante) varrida por
// seis faixas de espectro, do visível ao NIR. Caixa do símbolo: 200 × 200.
import {writeFileSync} from 'node:fs'
const OUT = new URL('.', import.meta.url).pathname
const BANDS = ['#3d6bff', '#22b8c8', '#4fd67a', '#f2c94c', '#f2703c', '#c7334d']

function ram(id) {
  const y0 = 28, y1 = 176, gap = 3.2, h = (y1 - y0 - gap * 5) / 6
  const rects = [`<rect y="0" width="200" height="${(y0 + h).toFixed(2)}" fill="${BANDS[0]}"/>`,
    ...BANDS.map((c, i) => `<rect y="${(y0 + i * (h + gap)).toFixed(2)}" width="200" height="${(h + (i === 5 ? 40 : 0)).toFixed(2)}" fill="${c}"/>`)].join('')
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
    <g fill="#fff">
      <path d="M72 64 C72 45 86 37 100 37 C114 37 128 45 128 64 L123 120 C121 149 113 170 100 174 C87 170 79 149 77 120 Z"/>
      <path d="M78 104 C64 104 50 110 42 120 C56 124 70 120 80 112 Z"/>
      <path d="M122 104 C136 104 150 110 158 120 C144 124 130 120 120 112 Z"/>
      <g fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round">
        <path d="M82 52 C70 30 36 28 27 55 C19 81 43 101 61 89 C75 79 67 61 53 67"/>
        <path d="M118 52 C130 30 164 28 173 55 C181 81 157 101 139 89 C125 79 133 61 147 67"/>
      </g>
      <g fill="#000"><ellipse cx="88" cy="95" rx="4.2" ry="5"/><ellipse cx="112" cy="95" rx="4.2" ry="5"/></g>
    </g>
  </mask>
  <g mask="url(#${id})">${rects}</g>`
}

// Coloca o símbolo com centro (cx, cy) e largura w.
const place = (id, cx, cy, w) => {
  const k = w / 176
  return `<g transform="translate(${(cx - 100 * k).toFixed(2)} ${(cy - 104 * k).toFixed(2)}) scale(${k.toFixed(4)})">${ram(id)}</g>`
}

function hex(cx, cy, R, r) {
  const pts = Array.from({length: 6}, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2
    return [cx + R * Math.cos(a), cy + R * Math.sin(a)]
  })
  let d = ''
  pts.forEach((p, i) => {
    const prev = pts[(i + 5) % 6], next = pts[(i + 1) % 6], t = r / R
    const a = [p[0] + (prev[0] - p[0]) * t, p[1] + (prev[1] - p[1]) * t]
    const b = [p[0] + (next[0] - p[0]) * t, p[1] + (next[1] - p[1]) * t]
    d += `${i ? 'L' : 'M'}${a[0].toFixed(2)} ${a[1].toFixed(2)}Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${b[0].toFixed(2)} ${b[1].toFixed(2)}`
  })
  return d + 'Z'
}

// Selo hexagonal com base "3D", como o badge do VisionBeef.
function mark(variant, id = 'm') {
  const face = variant === 'dark' ? '#151518' : '#ffffff'
  const edge = variant === 'dark' ? '#050506' : '#dcdce2'
  return `<path d="${hex(256, 268, 236, 40)}" fill="${edge}"/>
  <path d="${hex(256, 250, 236, 40)}" fill="${face}"/>
  ${place(id, 256, 262, 300)}`
}

const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="ESPECTRA">
<title>ESPECTRA</title>
${body}
</svg>
`
const FONT = `font-family="Inter, 'Helvetica Neue', Arial, sans-serif"`
const lockup = (text, sub) => svg(1720, 520, `<g transform="translate(0 4)">${mark('light', 'l')}</g>
  <text x="560" y="276" ${FONT} font-size="164" font-weight="700" letter-spacing="6" fill="${text}">ESPECTRA</text>
  <text x="566" y="360" ${FONT} font-size="46" font-weight="400" letter-spacing="1" fill="${sub}">Fusão espectral multi-vista</text>
  <text x="566" y="418" ${FONT} font-size="46" font-weight="400" letter-spacing="1" fill="${sub}">para qualidade de carcaças</text>`)

writeFileSync(`${OUT}/espectra-mark-light-carneiro.svg`, svg(512, 520, mark('light')))
writeFileSync(`${OUT}/espectra-mark-dark-carneiro.svg`, svg(512, 520, mark('dark')))
writeFileSync(`${OUT}/espectra-logo-carneiro.svg`, lockup('#17171a', '#55555c'))
writeFileSync(`${OUT}/espectra-logo-white-carneiro.svg`, lockup('#ffffff', '#c9c9cf'))
writeFileSync(`${OUT}/espectra-symbol-carneiro.svg`, svg(200, 200, ram('s')))
