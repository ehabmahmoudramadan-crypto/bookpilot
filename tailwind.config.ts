import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--canvas)',
        surface: 'var(--surface)',
        charcoal: 'var(--charcoal)',
        primary: { DEFAULT: 'var(--primary)', soft: 'var(--primary-soft)', ink: 'var(--primary-ink)' },
        lavender: 'var(--lavender)',
        mint: 'var(--mint)',
        accent: 'var(--accent)',
        line: 'var(--line)',
        muted: 'var(--muted)',
        subtle: 'var(--subtle)',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'var(--font-dm-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-dm-sans)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
        arabic: ['var(--font-arabic)', 'sans-serif'],
      },
      borderRadius: {
        card: 'var(--radius-card)',
        btn: '12px',
        modal: '16px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(36,36,36,0.04), 0 8px 24px -18px rgba(36,36,36,0.18)',
        lift: '0 2px 6px rgba(36,36,36,0.06), 0 18px 40px -24px rgba(36,36,36,0.28)',
        panel: '-24px 0 60px -30px rgba(36,36,36,0.35)',
      },
      transitionDuration: { micro: '150ms', dialog: '220ms', page: '260ms' },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-up': { from: { opacity: '0', transform: 'translateY(10px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'slide-in-right': { from: { transform: 'translateX(24px)', opacity: '0' }, to: { transform: 'translateX(0)', opacity: '1' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'pulse-dot': { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.35' } },
      },
      animation: {
        'fade-in': 'fade-in 260ms ease-out both',
        'slide-up': 'slide-up 260ms cubic-bezier(0.22,1,0.36,1) both',
        'slide-in-right': 'slide-in-right 220ms cubic-bezier(0.22,1,0.36,1) both',
        shimmer: 'shimmer 1.6s infinite',
        'pulse-dot': 'pulse-dot 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
export default config;
