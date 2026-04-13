/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'sans-serif',
        ],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        jb: {
          bg: '#f4f8ff',
          surface: 'rgba(255,255,255,0.7)',
          elevated: 'rgba(255,255,255,0.9)',
          border: 'rgba(148, 163, 184, 0.2)',
          muted: '#5f6f8f',
          accent: '#2f6df6',
          accent2: '#7bb8ff',
        },
      },
      backgroundImage: {
        'grid-fade':
          'radial-gradient(circle at 10% 10%, rgba(103,172,255,0.34), transparent 20%), radial-gradient(circle at 85% 15%, rgba(59,130,246,0.22), transparent 22%), radial-gradient(circle at 50% 100%, rgba(191,219,254,0.9), transparent 35%), linear-gradient(180deg, #fbfdff 0%, #eff5ff 58%, #edf4ff 100%)',
        'glow-line':
          'linear-gradient(90deg, transparent, rgba(47,109,246,0.3), transparent)',
      },
      boxShadow: {
        card: '0 24px 60px -30px rgba(52,87,156,0.3), 0 12px 24px -18px rgba(15,23,42,0.18), inset 0 1px 0 rgba(255,255,255,0.75)',
        glow: '0 18px 50px -24px rgba(47,109,246,0.45)',
      },
      animation: {
        'fade-in': 'fadeIn 0.35s ease-out forwards',
        shimmer: 'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeIn: {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
    },
  },
  corePlugins: {
    preflight: true,
  },
  plugins: [],
}
