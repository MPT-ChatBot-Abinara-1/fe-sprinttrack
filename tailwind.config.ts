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
        base: '#07070B',
        app: '#0A0A10',
        surface: {
          1: '#0E0E15',
          2: '#12121A',
          3: '#171722',
        },
        accent: {
          DEFAULT: '#B9A6F7',
          glow: '#7C5CFF',
          ink: '#14102A',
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
        background: 'var(--bg-base)',
        foreground: 'var(--text-primary)',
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
    },
  },
  plugins: [],
};

export default config;
