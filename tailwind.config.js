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
        'bg-paper': '#F7F3EC',
        'bg-card': '#FFFDF9',
        'ink': '#1E1B18',
        'muted': '#6D655C',
        'accent': '#B84E29',
        'accent-soft': '#F5E6DF',
        'teal-custom': '#23534D',
        'border-custom': '#E6DDD2',
      },
      fontFamily: {
        serif: ['"Monoton"', '"Poiret One"', 'Georgia', 'sans-serif'],
        'serif-display': ['"Monoton"', '"Poiret One"', 'Georgia', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
