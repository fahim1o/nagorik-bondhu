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
          crimson: '#c8102e',
          amber: '#d97706',
          surface: '#f4f7f6',
        }
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,0.05), 0 8px 24px -12px rgba(15,23,42,0.09)',
        cardHover: '0 14px 32px -12px rgba(4,120,87,0.22), 0 4px 10px -2px rgba(15,23,42,0.06)',
        hero: '0 16px 40px -18px rgba(4,120,87,0.18), 0 2px 6px rgba(15,23,42,0.04)',
        nav: '0 -4px 20px -6px rgba(15,23,42,0.12)',
      }
    }
  }
};
