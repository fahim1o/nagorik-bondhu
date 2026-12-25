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
          primary: '#006A4E',
          dark: '#00513B',
          deep: '#003B2B',
          soft: '#EEF6F3',
          crimson: '#C81E1E',
        }
      },
      boxShadow: {
        none: 'none',
        subtle: '0 1px 2px rgba(0, 0, 0, 0.06)',
        dropdown: '0 8px 20px rgba(0, 0, 0, 0.12)',
      }
    }
  }
};
