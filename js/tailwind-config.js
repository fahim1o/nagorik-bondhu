tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Manrope"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        civic: {
          primary: '#047857',
          dark: '#065f46',
          deep: '#022c22',
          soft: '#ecfdf5',
          crimson: '#b91c1c',
        },
        noir: {
          0: '#000000',
          1: '#181818',
          2: '#1F1F1F',
          3: '#272727',
          4: '#313131',
          warm: '#131209',
        }
      },
      transitionTimingFunction: {
        weighted: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      boxShadow: {
        card: '0 1px 2px rgba(0, 0, 0, 0.04)',
        cardHover: '0 8px 24px -12px rgba(0, 0, 0, 0.14)',
        nav: '0 8px 30px -12px rgba(0, 0, 0, 0.14)',
      }
    }
  }
};
