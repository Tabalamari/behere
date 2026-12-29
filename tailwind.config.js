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
        'bg-paper': '#EAECE6',
        'bg-card': '#FAFAF6',
        'ink': '#1C2A24',
        'muted': '#55665E',
        'accent': '#C6371F',
        'accent-soft': '#FAE7E2',
        'teal-custom': '#3D6052',
        'teal-soft': '#E4ECE8',
        'cognac': '#6E3B23',
        'cognac-soft': '#F2E7E0',
        'caramel': '#C87A42',
        'caramel-soft': '#F7E9DB',
        'border-custom': '#CDD6CC',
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
