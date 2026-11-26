/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#080A0D',
        surface: '#10151B',
        elevated: '#151C24',
        borderSubtle: '#222B35',
        borderActive: '#314050',
        lime: '#B5F36B',
        cyan: '#55C7FF',
        violet: '#A78BFA',
        amber: '#F59E0B',
        crimson: '#EF4444',
      },
      fontFamily: {
        sans: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'IBM Plex Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
