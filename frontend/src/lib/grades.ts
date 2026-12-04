export const CLASS_LABELS = ['Magra', 'Escassa', 'Mediana', 'Uniforme', 'Excessiva']

export const CLASS_DESC = [
  'Gordura ausente ou traços',
  'Gordura escassa, músculo visível em grande parte',
  'Cobertura parcial, músculo parcialmente visível',
  'Cobertura uniforme sobre a superfície',
  'Cobertura espessa e excedente',
]

export const classColor = (k: number) => `var(--c${Math.min(5, Math.max(1, k))})`

// Cor de texto legível sobre o preenchimento da classe.
export const classInk = (k: number) => `var(--c${Math.min(5, Math.max(1, k))}-ink)`

export const LOW_CONFIDENCE = 0.55
