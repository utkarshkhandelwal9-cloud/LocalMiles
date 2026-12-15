import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: { DEFAULT: "1rem", sm: "1.5rem", lg: "2rem" }, screens: { "2xl": "1280px" } },
    extend: {
      colors: {
        paper: "#F5F1EA",
        sand: { DEFAULT: "#E9E1D4", dark: "#D8CCB8" },
        ink: { DEFAULT: "#1B1D1A", soft: "#3A3C37", muted: "#6E6C64" },
        forest: { DEFAULT: "#1F3A32", light: "#2D5246", dark: "#152923" },
        clay: { DEFAULT: "#B9502F", light: "#D7714F", soft: "#F3DED4" },
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        brand: ["var(--font-brand)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: { xl: "0.875rem", "2xl": "1.25rem" },
    },
  },
  plugins: [],
};

export default config;
