import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--background, #F5F6F1)',
        canvas: {
          DEFAULT: 'var(--canvas-alabaster, #F5F6F1)',
          alabaster: 'var(--canvas-alabaster, #F5F6F1)',
        },
        surface: {
          DEFAULT: 'var(--surface-elevated, #FFFFFF)',
          elevated: 'var(--surface-elevated, #FFFFFF)',
          sage: 'var(--surface-sage, #EBF0EC)',
          rail: 'var(--surface-rail, #FAFBF8)',
        },
        'canvas-alabaster': 'var(--canvas-alabaster, #F5F6F1)',
        'surface-elevated': 'var(--surface-elevated, #FFFFFF)',
        'surface-sage': 'var(--surface-sage, #EBF0EC)',
        'surface-rail': 'var(--surface-rail, #FAFBF8)',
        'brand-cypress': 'var(--brand-cypress, #043927)',
        'brand-cypress-hover': 'var(--brand-cypress-hover, #064E3B)',
        'trust-emerald': 'var(--trust-emerald, #059669)',
        'ink-primary': 'var(--ink-primary, #0C1712)',
        'ink-muted': 'var(--ink-muted, #4B5E54)',
        'border-hairline': 'var(--border-hairline, rgba(4, 57, 39, 0.12))',
        'status-danger': 'var(--status-danger, #BE123C)',
        ink: {
          primary: 'var(--ink-primary, #0C1712)',
          muted: 'var(--ink-muted, #4B5E54)',
        },
        charcoal: '#0C1712',
        sage: {
          50: '#F4F8F5',
          100: '#EEF5F0',
          200: '#DCE9E0',
        },
        mint: {
          50: '#ECFDF5',
          100: '#D1FAE5',
        },
        forest: {
          600: '#047857',
          700: '#065F46',
          800: '#064E3B',
          900: '#022C22',
        },
        leaf: {
          500: '#10B981',
          600: '#059669',
        },
        coral: {
          50: '#FFF1F2',
          500: '#F43F5E',
          600: '#E11D48',
        },
        border: {
          subtle: 'var(--border-hairline, rgba(4, 57, 39, 0.12))',
          hover: '#CBD5E1',
          hairline: 'var(--border-hairline, rgba(4, 57, 39, 0.12))',
        },
        brand: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
          800: '#065F46',
          900: '#043927',
          cypress: 'var(--brand-cypress, #043927)',
          'cypress-hover': 'var(--brand-cypress-hover, #064E3B)',
        },
        trust: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
          800: '#065F46',
          emerald: 'var(--trust-emerald, #059669)',
        },
        navy: {
          800: '#1E293B',
          900: '#0F172A',
          950: '#0A0F1D',
        },
      },
      fontFamily: {
        sans: [
          'var(--font-sans)',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'var(--font-mono)',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
        xs: '0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
        subtle: '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.06)',
        elevated: '0 10px 25px -3px rgba(15, 23, 42, 0.08), 0 4px 6px -4px rgba(15, 23, 42, 0.03)',
      },
      borderRadius: {
        xs: '0.125rem',
      },
      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      backdropBlur: {
        xs: '2px',
      },
      scale: {
        '102': '1.02',
      },
      rotate: {
        '35': '35deg',
      },
      spacing: {
        '84': '21rem',
      },
    },
  },
  plugins: [],
};

export default config;
