module.exports = {
  content: ['./studio/index.html'],
  theme: {
    extend: {
      colors: {
        paper: '#F7F5EE',
        paperCard: '#FDFCF8',
        paperMuted: '#ECE8DC',
        ink: '#181815',
        inkMuted: '#58564E',
        borderWarm: '#DCD7C9',
        limeAccent: '#D3F94F',
        limeHover: '#C2EB38'
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif']
      },
      borderRadius: { card: '16px' }
    }
  }
};
