const paths: Record<string, string> = {
  operacao: 'M3 12h4l3-8 4 16 3-8h4',
  inspecao: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 12h8M12 8v8',
  certificados: 'M12 3l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.8 2.6-2.7-.1L12 21l-2.2-1.6-2.7.1-.8-2.6-2.2-1.6.9-2.6-.9-2.6 2.2-1.6.8-2.6 2.7.1zM9 12l2 2 4-4',
  historico: 'M4 6h16M4 12h16M4 18h10',
  sistema: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  play: 'M8 5v14l11-7z',
  pause: 'M8 5h3v14H8zM13 5h3v14h-3z',
  check: 'M5 12l5 5 9-10',
  alert: 'M12 4l9 16H3zM12 10v4M12 17v.5',
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  robot: 'M5 20h8M9 20v-5l6-5 3 3M15 10l-2-4M18 13h2',
  key: 'M14 10a4 4 0 1 0-3 3.9L13 16h2v2h2v2h3v-3l-6-7z',
  layers: 'M12 4l9 5-9 5-9-5zM3 14l9 5 9-5',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
}

export function Icon({name, size = 18, className}: {name: string; size?: number; className?: string}) {
  const fill = name === 'play' || name === 'pause' || name === 'bolt'
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
         fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'}
         strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]}/>
    </svg>
  )
}
