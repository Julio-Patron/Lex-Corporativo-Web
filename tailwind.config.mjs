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
