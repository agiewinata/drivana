/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Raw design tokens
        ground:       "var(--ground)",
        ink:          "var(--ink)",
        soft:         "var(--soft)",
        surface:      "var(--surface)",
        "surface-2":  "var(--surface-2)",
        field:        "var(--field)",
        line:         "var(--line)",
        "line-2":     "var(--line-2)",
        "line-3":     "var(--line-3)",
        muted: {
          DEFAULT:    "var(--muted)",
          foreground: "var(--muted)",
        },
        faint:        "var(--faint)",
        orange:       "var(--orange)",
        "orange-hover": "var(--orange-hover)",
        ok:           "var(--ok)",
        "ok-ink":     "var(--ok-ink)",
        warn:         "var(--warn)",
        "warn-ink":   "var(--warn-ink)",
        err:          "var(--err)",
        "err-ink":    "var(--err-ink)",
        info:         "var(--info)",
        "info-ink":   "var(--info-ink)",
        // shadcn semantic aliases so existing class names still compile
        background:   "var(--ground)",
        foreground:   "var(--soft)",
        card: {
          DEFAULT:    "var(--surface)",
          foreground: "var(--soft)",
        },
        primary: {
          DEFAULT:    "var(--orange)",
          foreground: "var(--ink)",
        },
        secondary: {
          DEFAULT:    "var(--soft)",
          foreground: "var(--ink)",
        },
        accent: {
          DEFAULT:    "var(--surface-2)",
          foreground: "var(--soft)",
        },
        destructive: {
          DEFAULT:    "var(--err)",
          foreground: "var(--err-ink)",
        },
        popover: {
          DEFAULT:    "var(--surface)",
          foreground: "var(--soft)",
        },
        border:  "var(--line)",
        input:   "var(--line-2)",
        ring:    "var(--orange)",
      },
      borderRadius: {
        lg:   "var(--r-card)",
        md:   "var(--r-btn)",
        sm:   "var(--r-img)",
        full: "999px",
      },
      fontFamily: {
        sans: ['Geist', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'monospace'],
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to:   { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to:   { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up":   "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
