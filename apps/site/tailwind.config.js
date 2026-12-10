/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./index.tsx",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        chip: "8px",
      },
      spacing: {
        5.5: "1.375rem",
        6.5: "1.625rem",
        7.5: "1.875rem",
        105: "26.25rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(24, 24, 27, 0.05), 0 8px 24px rgba(24, 24, 27, 0.06)",
        raised: "0 4px 6px rgba(24, 24, 27, 0.04), 0 16px 40px rgba(24, 24, 27, 0.12)",
        hairline: "0 0 0 1px var(--kiwi-border)",
      },
      colors: {
        highlight: "#f59e0b",
        "text-primary": "#1f2937",
        "text-secondary": "#6b7280",
        background: "var(--background)",
        foreground: "var(--foreground)",
        surface: "var(--kiwi-surface)",
        field: "var(--kiwi-surface-muted)",
        hover: "var(--kiwi-hover)",
        ink: {
          DEFAULT: "var(--kiwi-text)",
          2: "var(--kiwi-text-secondary)",
          3: "var(--kiwi-text-faint)",
        },
        line: {
          DEFAULT: "var(--kiwi-border)",
          strong: "var(--kiwi-border-strong)",
        },
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
          ink: "var(--pb-accent-ink, #4f46e5)",
          tint: "var(--kiwi-active)",
        },
        destructive: "var(--destructive)",
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
      },
      fontFamily: {
        lato: ["Lato", "sans-serif"],
        serif: ["Lora", "Georgia", "serif"],
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { transform: "translateY(20px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        bounceSubtle: {
          "0%, 100%": { transform: "translateY(-3%)" },
          "50%": { transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-out",
        "slide-up": "slideUp 0.5s ease-out",
        "bounce-subtle": "bounceSubtle 2s infinite",
      },
    },
  },
  plugins: [],
}

