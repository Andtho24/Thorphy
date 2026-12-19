/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#07090d',
          900: '#0b0f14',
          850: '#0f141b',
          800: '#131a22',
          750: '#18202a',
          700: '#1e2733',
          600: '#2a3542',
        },
      },
      fontFamily: {
        logo: ['"Russo One"', 'Sora', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      keyframes: {
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        popIn: {
          from: { opacity: 0, transform: 'translateY(12px) scale(.985)' },
          to: { opacity: 1, transform: 'none' },
        },
      },
      animation: {
        'fade-in': 'fadeIn .18s ease-out',
        'pop-in': 'popIn .24s cubic-bezier(.2,.8,.2,1)',
      },
    },
  },
  plugins: [],
};
