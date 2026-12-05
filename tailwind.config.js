/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Never fall back to Georgia/Times — that is what made live look “different”
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Fraunces', '"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: { DEFAULT: '#F5F6F8', soft: '#EBEEF3', wash: '#EEF1F6' },
        ink: { DEFAULT: '#0F172A', muted: '#64748B', soft: '#94A3B8' },
        navy: {
          DEFAULT: '#0B1F3A',
          900: '#071526',
          800: '#12294A',
          700: '#1B3A66',
          100: '#D8E0EC',
          50: '#EEF2F8',
        },
        gold: {
          DEFAULT: '#C4A35A',
          dark: '#9A7B3A',
          soft: '#F6F0E4',
          line: '#E4D6B4',
          muted: '#B8954A',
        },
        line: '#E2E6ED',
        success: { DEFAULT: '#1F6B4F', soft: '#E8F3EE' },
        danger: { DEFAULT: '#9B3A45', soft: '#F7EBEC' },
      },
      boxShadow: {
        card: '0 1px 0 rgba(15,23,42,0.03), 0 8px 24px rgba(11,31,58,0.05)',
        soft: '0 2px 8px rgba(11,31,58,0.04)',
        pop: '0 16px 40px rgba(11,31,58,0.12)',
        inset: 'inset 0 1px 0 rgba(255,255,255,0.06)',
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.25rem',
      },
      backgroundImage: {
        'sidebar-lux':
          'linear-gradient(175deg, #0E2748 0%, #0B1F3A 42%, #071526 100%)',
        'canvas-lux':
          'radial-gradient(ellipse 90% 55% at 100% -10%, rgba(196,163,90,0.09), transparent 55%), radial-gradient(ellipse 70% 45% at -5% 105%, rgba(11,31,58,0.05), transparent 50%), linear-gradient(180deg, #F7F8FA 0%, #F1F3F7 100%)',
        'stat-sheen':
          'linear-gradient(145deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.72) 100%)',
      },
      keyframes: {
        'rise-in': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'bar-grow': {
          '0%': { transform: 'scaleX(0)' },
          '100%': { transform: 'scaleX(1)' },
        },
      },
      animation: {
        'rise-in': 'rise-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) both',
        'bar-grow': 'bar-grow 0.7s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
