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
        'teal-custom': '#23534D',
        'teal-soft': '#E7F0EE',
        'petrol': '#193E39',
        'petrol-soft': '#E4EFEC',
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
