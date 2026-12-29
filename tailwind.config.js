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
        'bg-paper': '#F6F1D3',
        'bg-card': '#FFFDF4',
        'ink': '#432619',
        'muted': '#6E6962',
        'accent': '#D63826',
        'accent-soft': '#FCE9E4',
        'clover': '#5D8C37',
        'clover-soft': '#ECF4E3',
        'plum': '#5F2B7C',
        'plum-soft': '#F1E8F7',
        'acorn': '#C95B2B',
        'teal-custom': '#5D8C37',
        'border-custom': '#E1D8AD',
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
