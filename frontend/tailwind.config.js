/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce6f4',
          200: '#bdd1eb',
          300: '#90b3dc',
          400: '#5d8bc7',
          500: '#396bae',
          600: '#275291',
          700: '#1f4176',
          800: '#16315b',
          900: '#0f2342',
          950: '#091529',
        },
        emerald: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(9, 21, 41, 0.04), 0 4px 16px rgba(9, 21, 41, 0.04)',
        elevated: '0 10px 30px -10px rgba(9, 21, 41, 0.14)',
        glow: '0 8px 28px -6px rgba(16, 185, 129, 0.35)',
      },
    },
  },
  plugins: [],
};
