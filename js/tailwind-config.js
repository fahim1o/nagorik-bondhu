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
        paper: {
          DEFAULT: '#F7F6F2',
          surface: '#FFFFFF',
          border: '#E5E3DC',
          dark: '#121211',
          darkSurface: '#1A1A18',
          darkBorder: '#2A2A26',
        },
        ink: {
          DEFAULT: '#161614',
          muted: '#57564F',
          subtle: '#78776E',
        },
        civic: {
          primary: '#0F5132',
          dark: '#0A3B24',
          deep: '#072919',
          soft: '#F0F5F2',
          crimson: '#B91C1C',
        }
      },
      boxShadow: {
        none: 'none',
        subtle: '0 1px 2px rgba(22, 22, 20, 0.04)',
        dropdown: '0 8px 24px rgba(22, 22, 20, 0.10)',
      }
    }
  }
};
