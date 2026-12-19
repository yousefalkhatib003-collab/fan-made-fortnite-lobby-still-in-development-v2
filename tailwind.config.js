/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: [
          '"Burbank Big Condensed"',
          '"Arial Narrow"',
          'Impact',
          '"Segoe UI"',
          'sans-serif',
        ],
        ui: [
          '"Burbank Big Condensed"',
          '"Segoe UI"',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
      colors: {
        lobby: {
          cyan: '#3ce8ff',
          'cyan-glow': '#00d2ff',
          yellow: '#ffea00',
          'yellow-hover': '#fff24d',
          navy: '#0b1e36',
          panel: 'rgba(10, 24, 46, 0.78)',
        },
      },
      boxShadow: {
        'cyan-glow': '0 0 24px rgba(60, 232, 255, 0.55)',
        'play-glow': '0 0 32px rgba(255, 234, 0, 0.45)',
      },
    },
  },
  plugins: [],
};
