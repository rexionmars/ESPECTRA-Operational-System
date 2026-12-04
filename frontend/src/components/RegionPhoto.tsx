import {useId} from 'react'
import {Photo} from '../lib/photos'
import {INFERNO_STOPS} from './TissueImage'
import type {Modality} from './TissueImage'

interface Props {
  photo: Photo
  region: number
  modality: Modality
  // Reflectâncias de referência da banda exibida (NIR/MSI).
  muscleR: number
  fatR: number
  wavelength: number
  overlay?: boolean
  className?: string
}

// Canal da foto VIS usado como aproximação de cada banda. NIR e MSI são
// simulados a partir do VIS: a foto do acervo tem só três canais.
function channelRow(wl: number) {
  if (wl <= 480) return [0.1, 0.2, 0.7]
  if (wl <= 560) return [0.15, 0.7, 0.15]
  if (wl <= 680) return [0.75, 0.2, 0.05]
  return [0.5, 0.35, 0.15]
}

const table = (i: number) => INFERNO_STOPS.map(h => (parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255).toFixed(3)).join(' ')

// Recorte da região de inspeção sobre a fotografia real.
export function RegionPhoto({photo, region, modality, muscleR, fatR, wavelength, overlay, className}: Props) {
  const id = useId().replace(/:/g, '')
  const {w: W, h: H, regions} = photo.info
  const r = regions[region]
  const L = H / 1.06
  const ch = L * 0.2
  const cw = ch * (4 / 3)

  // Calibração por foto: o cinza médio da gordura vai para a reflectância de
  // referência da gordura na banda, e o do músculo para a do músculo. Assim a
  // escala de cor corresponde ao valor R mostrado no HUD e no gráfico.
  const row = channelRow(modality === 'nir' ? 850 : wavelength)
  const [a, b, c] = row
  const dot = (v: number[]) => a * v[0] + b * v[1] + c * v[2]
  let gFat = dot(photo.info.fatRgb ?? [0, 0, 0]), gMuscle = dot(photo.info.muscleRgb ?? [0, 0, 0])
  if (gFat - gMuscle < 0.05) {
    // Sem calibração válida no manifesto: faixa típica das fotos do acervo.
    gFat = 0.55
    gMuscle = 0.35
  }
  const slope = (fatR - muscleR) / (gFat - gMuscle)
  const intercept = muscleR - slope * gMuscle
  const gray = `${a} ${b} ${c} 0 0`
  // A área filtrada é só o recorte visível: filtrar a foto inteira ampliada
  // passa do limite de superfície do WebKit e a imagem some.
  const area = {x: r.cx - cw, y: r.cy - ch, width: cw * 2, height: ch * 2}
  const filter = modality === 'vis' ? undefined : `url(#band${id})`

  return (
    <svg className={className} viewBox={`${r.cx - cw / 2} ${r.cy - ch / 2} ${cw} ${ch}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <filter id={`band${id}`} filterUnits="userSpaceOnUse" {...area} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={`${gray}  ${gray}  ${gray}  0 0 0 1 0`}/>
          <feComponentTransfer>
            <feFuncR type="linear" slope={slope} intercept={intercept}/>
            <feFuncG type="linear" slope={slope} intercept={intercept}/>
            <feFuncB type="linear" slope={slope} intercept={intercept}/>
          </feComponentTransfer>
          {modality === 'msi' && (
            <feComponentTransfer>
              <feFuncR type="table" tableValues={table(0)}/>
              <feFuncG type="table" tableValues={table(1)}/>
              <feFuncB type="table" tableValues={table(2)}/>
            </feComponentTransfer>
          )}
        </filter>
        <filter id={`seg${id}`} filterUnits="userSpaceOnUse" {...area}>
          <feMorphology in="SourceAlpha" operator="erode" radius="1.6" result="e"/>
          <feComposite in="SourceAlpha" in2="e" operator="out" result="edge"/>
          <feFlood floodColor="#5cf08e" floodOpacity="0.2" result="fc"/>
          <feComposite in="fc" in2="SourceAlpha" operator="in" result="fill"/>
          <feFlood floodColor="#5cf08e" result="lc"/>
          <feComposite in="lc" in2="edge" operator="in" result="line"/>
          <feMerge>
            <feMergeNode in="fill"/>
            <feMergeNode in="line"/>
          </feMerge>
        </filter>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill="#0a0a0c"/>
      <image href={photo.full} width={W} height={H} filter={filter} preserveAspectRatio="none"/>
      {overlay && photo.fat && <image href={photo.fat} width={W} height={H} filter={`url(#seg${id})`} preserveAspectRatio="none"/>}
    </svg>
  )
}
