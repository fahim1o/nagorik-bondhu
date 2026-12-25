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
        canvas: {
          light: '#F8F9F6',
          dark: '#0B1110',
          surfaceDark: '#131D1B',
          borderDark: '#1F2E2B',
        },
        civic: {
          primary: '#065F46',
          dark: '#044E3A',
          deep: '#022C22',
          soft: '#ECFDF5',
          crimson: '#DC2626',
        }
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,0.04), 0 4px 16px -8px rgba(15,23,42,0.06)',
        cardHover: '0 10px 24px -12px rgba(6,95,70,0.20), 0 2px 6px rgba(15,23,42,0.04)',
        nav: '0 -4px 20px -6px rgba(15,23,42,0.12)',
      }
    }
  }
};
