// Gera o logo ESPECTRA em brand/: o ícone original da interface (carcaça
// pendurada em traço, com as marcas de varredura) dentro de um selo hexagonal.
// A versão alternativa com a cabeça de carneiro está em generate-carneiro.mjs.
import {writeFileSync} from 'node:fs'
const OUT = new URL('.', import.meta.url).pathname

// Traço da interface (caixa 28 × 28), refinado: haste do gancho e perna num
// traço contínuo e simétrico, com o degrau do jarrete, fundo arredondado e
// marcas de varredura afastadas do contorno.
const HOOKS = ''
const BODY = 'M10 6V9.2C10 10 9.2 10.4 9.2 11.8C9.2 13.6 10.2 14.8 11.1 16.4C12.3 18.6 12.8 22.2 14 22.2C15.2 22.2 15.7 18.6 16.9 16.4C17.8 14.8 18.8 13.6 18.8 11.8C18.8 10.4 18 10 18 9.2V6'
const SCAN = 'M4.8 14.6H8M20 14.6H23.2'

const THEMES = {
  light: {face: '#ffffff', edge: '#dcdce2', ink: '#17171a', scan: '#12a150'},
  dark: {face: '#151518', edge: '#050506', ink: '#e9e9eb', scan: '#5cf08e'},
}

// Glifo centrado em (cx, cy) com escala k (o traço ocupa x 6–22, y 6–22).
function glyph(t, cx, cy, k, sw = 1.4) {
  return `<g transform="translate(${cx - 14 * k} ${cy - 14 * k}) scale(${k})" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${HOOKS}${BODY}" stroke="${t.ink}" stroke-width="${sw}"/>
    <path d="${SCAN}" stroke="${t.scan}" stroke-width="${sw + 0.2}"/>
  </g>`
}

function hex(cx, cy, R, r) {
  const pts = Array.from({length: 6}, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2
    return [cx + R * Math.cos(a), cy + R * Math.sin(a)]
  })
  let d = ''
  pts.forEach((p, i) => {
    const prev = pts[(i + 5) % 6], next = pts[(i + 1) % 6], q = r / R
    const a = [p[0] + (prev[0] - p[0]) * q, p[1] + (prev[1] - p[1]) * q]
    const b = [p[0] + (next[0] - p[0]) * q, p[1] + (next[1] - p[1]) * q]
    d += `${i ? 'L' : 'M'}${a[0].toFixed(2)} ${a[1].toFixed(2)}Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${b[0].toFixed(2)} ${b[1].toFixed(2)}`
  })
  return d + 'Z'
}

// Selo hexagonal com base "3D", como o badge do VisionBeef.
function mark(name) {
  const t = THEMES[name]
  return `<path d="${hex(256, 268, 236, 40)}" fill="${t.edge}"/>
  <path d="${hex(256, 250, 236, 40)}" fill="${t.face}"/>
  ${glyph(t, 256, 262, 15.5)}`
}

const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="ESPECTRA">
<title>ESPECTRA</title>
${body}
</svg>
`
const FONT = `font-family="Inter, 'Helvetica Neue', Arial, sans-serif"`
const lockup = (badge, text, sub) => svg(1720, 520, `<g transform="translate(0 4)">${mark(badge)}</g>
  <text x="560" y="276" ${FONT} font-size="164" font-weight="700" letter-spacing="6" fill="${text}">ESPECTRA</text>
  <text x="566" y="360" ${FONT} font-size="46" font-weight="400" letter-spacing="1" fill="${sub}">Fusão espectral multi-vista</text>
  <text x="566" y="418" ${FONT} font-size="46" font-weight="400" letter-spacing="1" fill="${sub}">para qualidade de carcaças</text>`)

writeFileSync(`${OUT}/espectra-mark-light.svg`, svg(512, 520, mark('light')))
writeFileSync(`${OUT}/espectra-mark-dark.svg`, svg(512, 520, mark('dark')))
writeFileSync(`${OUT}/espectra-logo.svg`, lockup('dark', '#17171a', '#55555c'))
writeFileSync(`${OUT}/espectra-logo-white.svg`, lockup('light', '#ffffff', '#c9c9cf'))
writeFileSync(`${OUT}/espectra-symbol.svg`, svg(28, 28, glyph(THEMES.light, 14, 14, 1)).replace('viewBox="0 0 28 28" width="28" height="28"', 'viewBox="4 4 20 20" width="512" height="512"'))
