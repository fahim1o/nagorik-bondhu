tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Hind Siliguri"', '"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        civic: {
          primary: '#047857',
          dark: '#065f46',
          deep: '#022c22',
          soft: '#ecfdf5',
          crimson: '#b91c1c',
        }
      },
      boxShadow: {
        card: '0 1px 3px rgba(15,23,42,0.06), 0 6px 20px -10px rgba(15,23,42,0.08)',
        cardHover: '0 10px 28px -12px rgba(4,120,87,0.22), 0 2px 6px rgba(15,23,42,0.05)',
        nav: '0 -4px 20px -6px rgba(15,23,42,0.12)',
      }
    }
  }
};
