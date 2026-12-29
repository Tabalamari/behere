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
        'bg-paper': '#F5F1EA',
        'bg-card': '#FDFBF7',
        'ink': '#3C2B22',
        'muted': '#7A6A5E',
        'accent': '#A67C46',
        'accent-soft': '#F4EBDD',
        'sage': '#6E7F6B',
        'sage-soft': '#EAF0E8',
        'cocoa': '#5A4032',
        'cocoa-soft': '#EFE7DF',
        'champagne': '#9A744B',
        'teal-custom': '#6E7F6B',
        'border-custom': '#DFD5C7',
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
