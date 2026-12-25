tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Tiro Bangla"', '"Newsreader"', 'Georgia', 'serif'],
        sans: ['"Hind Siliguri"', '"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        civic: {
          primary: '#057A55',
          dark: '#046C4E',
          deep: '#03543F',
          soft: '#F0FDF4',
          crimson: '#DC2626',
        }
      },
      boxShadow: {
        soft: '0 1px 3px rgba(15, 23, 42, 0.05), 0 1px 2px rgba(15, 23, 42, 0.03)',
        hover: '0 6px 18px -6px rgba(15, 23, 42, 0.10), 0 2px 6px -2px rgba(15, 23, 42, 0.05)',
        dropdown: '0 12px 28px -8px rgba(15, 23, 42, 0.14)',
      }
    }
  }
};
