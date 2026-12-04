import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--canvas) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        raised: "rgb(var(--raised) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        brand: { DEFAULT: "#0E7C86", 50: "#E6F6F7", 100: "#C8ECEF", 500: "#0E7C86", 600: "#0B6670", 700: "#09535B", 900: "#05383E" },
        accent: "#2D6BFF",
        danger: "#D93A4A",
        warn: "#C77D0A",
        good: "#12805C"
      },
      fontFamily: { sans: ["var(--font-sans)"], mono: ["var(--font-mono)"] },
      boxShadow: {
        card: "0 1px 2px rgba(12,20,33,.04), 0 8px 24px -12px rgba(12,20,33,.12)",
        pop: "0 18px 50px -12px rgba(12,20,33,.32)"
      },
      borderRadius: { xl: "14px", "2xl": "18px" },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        "slide-in": { from: { transform: "translateX(100%)" }, to: { transform: "translateX(0)" } },
        "scale-in": { from: { opacity: "0", transform: "scale(.97)" }, to: { opacity: "1", transform: "scale(1)" } }
      },
      animation: {
        "fade-in": "fade-in .25s ease-out both",
        "slide-in": "slide-in .28s cubic-bezier(.32,.72,0,1) both",
        "scale-in": "scale-in .18s ease-out both"
      }
    }
  },
  plugins: []
};
export default config;
