module.exports = {
  mode: 'jit',
  content: ['./src/**/*.{js,ts,jsx,tsx,html}'],
  darkMode: 'class', // enable class‑based dark mode
  theme: {
    extend: {
      colors: {
        primary: 'hsl(200, 80%, 50%)',
        secondary: 'hsl(340, 70%, 45%)',
        accent: 'hsl(45, 90%, 55%)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
