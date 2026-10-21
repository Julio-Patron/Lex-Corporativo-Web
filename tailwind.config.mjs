/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        tinta: {
          DEFAULT: '#0F172A',
          soft: '#16213A',
          border: '#1E293B',
        },
        oro: {
          DEFAULT: '#C5A059',
          oscuro: '#8E6D2B',
          suave: '#F6F1E6',
          borde: '#D8BE87',
        },
        papel: '#FFFFFF',
        operativo: '#F8FAFC',
        secundario: '#576881',
        materia: {
          mercantil: '#1E3A5F',
          fiscal: '#1A3C34',
        },
      },
      // Escala tipográfica de la web (≈ tercera mayor). Ningún texto informativo baja de `nota` (13 px).
      fontSize: {
        nota: ['0.8125rem', { lineHeight: '1.25rem' }],
        apoyo: ['0.9375rem', { lineHeight: '1.5rem' }],
        cuerpo: ['1rem', { lineHeight: '1.65rem' }],
        entrada: ['1.125rem', { lineHeight: '1.85rem' }],
        'titulo-3': ['1.375rem', { lineHeight: '1.8rem', letterSpacing: '-0.005em' }],
        'titulo-2': ['clamp(1.75rem, 1.4rem + 1.4vw, 2.25rem)', { lineHeight: '1.15', letterSpacing: '-0.01em' }],
        'titulo-1': ['clamp(2.375rem, 1rem + 3vw, 3.5rem)', { lineHeight: '1.07', letterSpacing: '-0.015em' }],
      },
      // Ritmo vertical según la altura de la ventana: en laptops con escala de Windows al 125–150 %
      // (≈ 1280×650 px) la portada y cada sección deben caber sin perder el botón ni la captura.
      spacing: {
        portada: 'clamp(2.5rem, 7svh, 6rem)',
        seccion: 'clamp(4.5rem, 12svh, 7rem)',
      },
      fontFamily: {
        editorial: ['"Petrona Variable"', 'Petrona', 'Georgia', 'serif'],
        sans: ['"Manrope Variable"', 'Manrope', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
        elevated: '0 16px 40px -10px rgba(15, 23, 42, 0.16), 0 4px 12px -4px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
