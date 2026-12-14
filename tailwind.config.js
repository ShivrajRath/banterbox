/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'rgb(var(--ink) / <alpha-value>)',
        panel: 'rgb(var(--panel) / <alpha-value>)',
        panel2: 'rgb(var(--panel2) / <alpha-value>)',
        coral: 'rgb(var(--coral) / <alpha-value>)',
        amber: 'rgb(var(--amber) / <alpha-value>)',
        'amber-deep': 'rgb(var(--amber-deep) / <alpha-value>)',
        mint: 'rgb(var(--mint) / <alpha-value>)',
        'mint-deep': 'rgb(var(--mint-deep) / <alpha-value>)',
      },
      fontFamily: {
        display: ['"Arial Black"', '"Trebuchet MS"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body: ['ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
      },
      keyframes: {
        pop: {
          '0%': { transform: 'scale(.92)', opacity: '0' },
          '60%': { transform: 'scale(1.03)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(14px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        floaty: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        pulseRing: {
          '0%': { boxShadow: '0 0 0 0 rgba(251,113,133,.45)' },
          '100%': { boxShadow: '0 0 0 14px rgba(251,113,133,0)' },
        },
      },
      animation: {
        pop: 'pop .35s ease-out both',
        slideUp: 'slideUp .35s ease-out both',
        floaty: 'floaty 3.5s ease-in-out infinite',
        pulseRing: 'pulseRing 1.8s ease-out infinite',
      },
    },
  },
  plugins: [],
}
