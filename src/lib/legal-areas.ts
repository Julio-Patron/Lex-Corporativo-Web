/**
 * Espejo canónico de `src/renderer/lib/legal-areas.ts`, `src/shared/legal-contracts.ts`
 * y `src/shared/byok-models.ts` del repositorio de Lex Corporativo Desktop (`main`).
 * Prohibido divergir de los códigos y colores definidos en la aplicación.
 */

export const LEGAL_AREAS = [
  'mercantil',
  'laboral',
  'fiscal',
  'comercio_exterior',
  'aduanal',
] as const;

export type LegalArea = (typeof LEGAL_AREAS)[number];

export interface LegalAreaInfo {
  id: LegalArea;
  label: string;
  shortLabel: string;
  laws: string;
  /** Etiqueta discreta: la materia se identifica por un punto de color, no por la paleta de la pantalla. */
  dot: string;
  tag: string;
  accentHex?: string;
}

export const LEGAL_AREA_INFO: Record<LegalArea, LegalAreaInfo> = {
  mercantil: {
    id: 'mercantil',
    label: 'Mercantil y corporativo',
    shortLabel: 'Mercantil',
    laws: 'Código de Comercio, Ley General de Sociedades Mercantiles y Ley General de Títulos y Operaciones de Crédito',
    dot: 'bg-blue-600',
    tag: 'border-blue-200 bg-blue-50 text-blue-900',
    accentHex: '#1E3A5F',
  },
  laboral: {
    id: 'laboral',
    label: 'Laboral',
    shortLabel: 'Laboral',
    laws: 'Ley Federal del Trabajo',
    dot: 'bg-amber-500',
    tag: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  fiscal: {
    id: 'fiscal',
    label: 'Fiscal',
    shortLabel: 'Fiscal',
    laws: 'Código Fiscal de la Federación, leyes y reglamentos del ISR y del IVA, y Resolución Miscelánea Fiscal',
    dot: 'bg-teal-600',
    tag: 'border-teal-200 bg-teal-50 text-teal-900',
    accentHex: '#1A3C34',
  },
  comercio_exterior: {
    id: 'comercio_exterior',
    label: 'Comercio exterior',
    shortLabel: 'Comercio exterior',
    laws: 'Ley de Comercio Exterior y su Reglamento',
    dot: 'bg-emerald-600',
    tag: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  },
  aduanal: {
    id: 'aduanal',
    label: 'Aduanal',
    shortLabel: 'Aduanal',
    laws: 'Ley Aduanera y su Reglamento, Ley de los Impuestos Generales de Importación y de Exportación, y Reglas Generales de Comercio Exterior',
    dot: 'bg-violet-600',
    tag: 'border-violet-200 bg-violet-50 text-violet-900',
  },
};

export const DEFAULT_BYOK_MODELS = {
  gemini: 'gemini-3.5-flash-lite',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-sonnet-4-20250514',
} as const;

export type ByokProvider = keyof typeof DEFAULT_BYOK_MODELS;

export const BYOK_PROVIDER_LABELS: Record<
  ByokProvider,
  { name: string; defaultModel: string; consoleName: string }
> = {
  gemini: {
    name: 'Google Gemini',
    defaultModel: DEFAULT_BYOK_MODELS.gemini,
    consoleName: 'Google AI Studio',
  },
  openai: {
    name: 'OpenAI',
    defaultModel: DEFAULT_BYOK_MODELS.openai,
    consoleName: 'OpenAI Platform',
  },
  anthropic: {
    name: 'Anthropic',
    defaultModel: DEFAULT_BYOK_MODELS.anthropic,
    consoleName: 'Anthropic Console',
  },
};
