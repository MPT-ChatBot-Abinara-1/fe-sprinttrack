import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/registry/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        base: 'var(--bg-base)',
        app: 'var(--bg-app)',
        surface: {
          1: 'var(--surface-1)',
          2: 'var(--surface-2)',
          3: 'var(--surface-3)',
        },
        accent: {
          DEFAULT: 'var(--accent-primary)',
          glow: 'var(--accent-glow)',
          ink: 'var(--accent-primary-text)',
        },
        status: {
          todo: '#6D5BFF',
          progress: '#F5C518',
          review: '#F59E42',
          done: '#34D058',
        },
        priority: {
          high: '#F0615E',
          medium: '#F2C94C',
          low: '#4ADE80',
        },
        background: 'var(--color-background)',
        foreground: 'var(--text-primary)',
        border: 'var(--color-border)',
      },
      borderRadius: {
        sm: '6px',
        md: '10px',
        lg: '14px',
        xl: '18px',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'var(--font-jakarta)', 'system-ui', '-apple-system', 'sans-serif'],
      },
      keyframes: {
        meteor: {
          '0%': {
            transform: 'rotate(var(--meteor-angle, 215deg)) translateX(0)',
            opacity: '1',
          },
          '70%': { opacity: '1' },
          '100%': {
            transform: 'rotate(var(--meteor-angle, 215deg)) translateX(-950px)',
            opacity: '0',
          },
        },
      },
      animation: {
        meteor: 'meteor 5s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
