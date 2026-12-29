/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{html,ts}",
  ],
  theme: {
    extend: {
      screens: {
        xs: '420px',
      },
      colors: {
        'bg-paper': '#FCE9D8',
        'bg-card': '#FFFBF7',
        'ink': '#18353B',
        'muted': '#556D73',
        'accent': '#D46241',
        'accent-soft': '#FCEBE5',
        'teal-custom': '#246672',
        'teal-soft': '#E4F0F2',
        'petrol': '#183E46',
        'petrol-soft': '#E2EEF0',
        'marigold': '#EE9D2B',
        'marigold-soft': '#FEF0D4',
        'border-custom': '#EED3BC',
      },
      fontFamily: {
        serif: ['Fraunces', 'Georgia', 'serif'],
        'serif-display': ['Fraunces', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
