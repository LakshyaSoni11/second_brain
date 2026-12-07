import type { Config } from "tailwindcss";

const channel = (name: string) => `rgb(var(--${name}-rgb) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: channel("bg"),
        surface: channel("surface"),
        "surface-hover": channel("surface-hover"),
        border: channel("border"),
        "border-strong": channel("border-strong"),
        text: channel("text"),
        "text-muted": channel("text-muted"),
        "text-faint": channel("text-faint"),
        accent: channel("accent"),
        "accent-hover": channel("accent-hover"),
        "accent-text": channel("accent-text"),
      },
      fontFamily: {
        sans: ["Geist", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        mono: ["Geist Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        card: "var(--shadow-card)",
        lift: "var(--shadow-lift)",
        modal: "var(--shadow-modal)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(16px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in": {
          from: { transform: "translateX(-100%)" },
          to: { transform: "translateX(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) both",
        "fade-up": "fade-up 0.7s cubic-bezier(0.16, 1, 0.3, 1) both",
        "slide-in": "slide-in 0.25s ease-out",
      },
    },
  },
  plugins: [],
} satisfies Config;
