import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './features/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // Tailwind 3.3 only ships 5/10/20/25/30/40/50/60/70/75/80/90/95: add the in-between steps the markup already uses (bg-black/85, text-white/65 ...).
      opacity: { 8: '0.08', 15: '0.15', 35: '0.35', 45: '0.45', 55: '0.55', 65: '0.65', 85: '0.85' },
      // Inter for body and UI; Barlow Condensed (--font-display) for brand text and headings. Legacy keys stay so old class names resolve.
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['var(--font-display)', 'Impact', 'Arial Narrow', 'sans-serif'],
        lora: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        oswald: ['var(--font-display)', 'Impact', 'Arial Narrow', 'sans-serif'],
        bodoni: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        archivo: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      // Inter runs 400 body, 500 products / prices, 600 UI. Headings get 700-800 from the shared CSS (Barlow Condensed has no lighter face).
      fontWeight: {
        thin: '400',
        extralight: '400',
        light: '400',
        normal: '400',
        medium: '500',
        semibold: '600',
        bold: '600',
        extrabold: '600',
        black: '600',
      },
      colors: {
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        chart: {
          '1': 'hsl(var(--chart-1))',
          '2': 'hsl(var(--chart-2))',
          '3': 'hsl(var(--chart-3))',
          '4': 'hsl(var(--chart-4))',
          '5': 'hsl(var(--chart-5))',
        },
        // KOVENIK chrome theme
        // Design system v3 (values live in design-system.css)
        ds: {
          ink: 'rgb(var(--ds-ink-rgb) / <alpha-value>)', bone: 'rgb(var(--ds-bone-rgb) / <alpha-value>)', paper: 'rgb(var(--ds-paper-rgb) / <alpha-value>)',
          concrete: 'var(--ds-concrete)', stone: 'var(--ds-stone)', mist: 'var(--ds-mist)', line: 'var(--ds-line)',
          signal: 'rgb(var(--ds-signal-rgb) / <alpha-value>)', 'signal-hover': 'var(--ds-signal-hover)', 'signal-bright': 'rgb(var(--ds-signal-bright-rgb) / <alpha-value>)',
        },
        // KOVENIK flat storefront (values live in globals.css :root)
        kv: {
          bg: 'var(--c-white)',
          band: 'var(--c-band)',
          footer: 'var(--c-footer)',
          img: 'var(--c-img)',
          line: 'var(--c-line)',
          ink: 'var(--c-ink)',
          sub: 'var(--c-sub)',
          gold: 'var(--c-gold)',
          'gold-text': 'var(--c-gold-text)',
          'gold-dark': 'var(--c-gold-on-dark)',
          mist: 'var(--c-mist)',
        },
        // Streetwear palette (values live in globals.css :root): black, white, two greys, one red.
        street: {
          black: 'var(--black)',
          white: 'var(--white)',
          grey: 'var(--grey)',
          line: 'var(--line)',
          red: 'var(--red)',
        },
        // Design tokens (values live in globals.css :root). Palette: black, white, one red, four greys.
        brand: {
          black: 'var(--black)',
          white: 'var(--white)',
          red: 'var(--red)',
          'grey-50': 'var(--grey-50)',
          'grey-200': 'var(--grey-200)',
          'grey-400': 'var(--grey-400)',
          'grey-800': 'var(--grey-800)',
        },
        // Legacy names, all mapped onto the palette above.
        store: {
          bg: 'var(--white)',
          alt: 'var(--grey-50)',
          text: 'var(--black)',
          sub: 'var(--grey-800)',
          line: 'var(--grey-200)',
          gold: 'var(--red)',
          sale: 'var(--red)',
        },
        ink: {
          DEFAULT: 'var(--black)',
          soft: 'var(--black)',
          muted: 'var(--grey-800)',
        },
        cream: {
          DEFAULT: 'var(--grey-50)',
          dark: 'var(--grey-200)',
        },
        sand: {
          DEFAULT: 'var(--grey-200)',
          dark: 'var(--grey-400)',
          light: 'var(--grey-50)',
        },
        olive: {
          DEFAULT: 'var(--grey-400)',
          dark: 'var(--grey-800)',
          light: 'var(--grey-400)',
        },
      },
      // Radius scale: 8 (inputs, tags, buttons) / 16 (cards, images) / 24 (hero, large containers) / pill.
      borderRadius: {
        none: '0px',
        sm: 'var(--r-sm)',
        DEFAULT: 'var(--r-sm)',
        md: 'var(--r-sm)',
        lg: 'var(--r-md)',
        xl: 'var(--r-md)',
        '2xl': 'var(--r-md)',
        '3xl': 'var(--r-lg)',
        full: 'var(--r-pill)',
      },
      boxShadow: {
        soft: 'var(--shadow-soft)',
        lift: 'var(--shadow-lift)',
      },
      maxWidth: {
        container: '1320px',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'marquee': {
          from: { transform: 'translateX(0)' },
          to: { transform: 'translateX(-50%)' },
        },
        'marquee-reverse': {
          from: { transform: 'translateX(-50%)' },
          to: { transform: 'translateX(0)' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(24px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'kv-fade-zoom': {
          from: { opacity: '0', transform: 'scale(1.08)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'kv-slide-up': {
          from: { opacity: '0', transform: 'translateY(40px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'kv-bounce': {
          '0%, 100%': { transform: 'scale(1)' },
          '30%': { transform: 'scale(1.25) translateY(-3px)' },
          '60%': { transform: 'scale(0.92)' },
        },
        'shimmer': {
          '0%': { backgroundPosition: '-1000px 0' },
          '100%': { backgroundPosition: '1000px 0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'marquee': 'marquee 30s linear infinite',
        'marquee-reverse': 'marquee-reverse 30s linear infinite',
        'fade-up': 'fade-up 0.6s ease-out forwards',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
export default config;
