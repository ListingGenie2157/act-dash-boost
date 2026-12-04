import type { Config } from 'tailwindcss';
import tailwindcssAnimate from 'tailwindcss-animate';

export default {
  darkMode: ["class"],
  content: ['./index.html','./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Unbounded', 'system-ui', 'sans-serif'],
        sans: ['Atkinson Hyperlegible', 'system-ui', 'sans-serif'],
      },
      textColor: {
        // Orange is a fill colour; as text it needs the deeper ink to stay readable.
        primary: {
          DEFAULT: 'hsl(var(--primary-ink))',
          foreground: 'hsl(var(--primary-foreground))',
          glow: 'hsl(var(--primary-ink))',
        },
      },
      colors: {
        sky: {
          DEFAULT: 'hsl(var(--sky))',
          2: 'hsl(var(--sky-2))',
          3: 'hsl(var(--sky-3))',
        },
        navy: {
          DEFAULT: 'hsl(var(--navy))',
          2: 'hsl(var(--navy-2))',
        },
        contour: 'hsl(var(--contour))',
        trail: {
          DEFAULT: 'hsl(var(--orange))',
          soft: 'hsl(var(--orange-soft))',
          ink: 'hsl(var(--primary-ink))',
        },
        'ink-soft': 'hsl(var(--ink-soft))',
        'on-navy': 'hsl(var(--on-navy))',
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          glow: 'hsl(var(--primary-glow))'
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))'
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))'
        },
        success: {
          DEFAULT: 'hsl(var(--success))',
          foreground: 'hsl(var(--success-foreground))'
        },
        warning: {
          DEFAULT: 'hsl(var(--warning))',
          foreground: 'hsl(var(--warning-foreground))'
        },
        coral: {
          DEFAULT: 'hsl(var(--coral))',
          foreground: 'hsl(var(--coral-foreground))'
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))'
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))'
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))'
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))'
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar-background))',
          foreground: 'hsl(var(--sidebar-foreground))',
          primary: 'hsl(var(--sidebar-primary))',
          'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
          accent: 'hsl(var(--sidebar-accent))',
          'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
          border: 'hsl(var(--sidebar-border))',
          ring: 'hsl(var(--sidebar-ring))'
        }
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)'
      },
      boxShadow: {
        'card': 'var(--shadow-card)',
        'glass': 'var(--shadow-card)',
        'lift': 'var(--shadow-strong)',
        'glow-teal': 'var(--shadow-soft)',
        'glow-coral': 'var(--shadow-soft)',
      },
      backgroundImage: {
        'gradient-primary': 'linear-gradient(0deg, #FF6B1A, #FF6B1A)',
      },
    }
  },
  plugins: [tailwindcssAnimate]
} satisfies Config;
