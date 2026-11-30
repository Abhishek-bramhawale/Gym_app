/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#E0301E',
        app: {
          bg: '#F7F7F8',
          card: '#FFFFFF',
          text: '#1A1A1A',
          muted: '#6B7280',
          border: '#E5E7EB',
          chip: '#F0F0F3',
        },
        dark: {
          bg: '#000000',
          card: '#1A1A1A',
          elevated: '#242424',
          text: '#FFFFFF',
          muted: '#9CA3AF',
          border: '#2A2A2A',
          chip: '#2A2A2A',
        },
        status: {
          active: '#22C55E',
          expiring: '#F59E0B',
          expired: '#E0301E',
        },
      },
      borderRadius: {
        xl: '16px',
        '2xl': '20px',
        '3xl': '24px',
      },
    },
  },
  plugins: [],
};
