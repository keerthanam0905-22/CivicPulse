/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4ff',
          100: '#dce8ff',
          200: '#b9d0fe',
          300: '#8ab4fd',
          400: '#5c8dfa',
          500: '#3b6ef5',
          600: '#2850e0',
          700: '#1e3dbd',
          800: '#182f97',
          900: '#102376',
          950: '#0a1550',
        },
        emerald: {
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
