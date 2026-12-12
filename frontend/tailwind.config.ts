import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#FF385C", dark: "#E31C5F", deeper: "#D70466" },
        ink: { DEFAULT: "#222222", soft: "#717171" },
        line: "#DDDDDD",
        wash: "#F7F7F7",
      },
      fontFamily: {
        sans: [
          "Circular", "-apple-system", "BlinkMacSystemFont", "Roboto", "Helvetica Neue", "Inter", "system-ui", "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 6px 16px rgba(0,0,0,0.12)",
        search: "0 3px 12px rgba(0,0,0,0.1)",
        pop: "0 2px 16px rgba(0,0,0,0.18)",
      },
      keyframes: {
        slideUp: { from: { transform: "translateY(12px)", opacity: "0" }, to: { transform: "translateY(0)", opacity: "1" } },
        fadeIn: { from: { opacity: "0" }, to: { opacity: "1" } },
      },
      animation: { slideUp: "slideUp .2s ease-out", fadeIn: "fadeIn .15s ease-out" },
    },
  },
  plugins: [],
};

export default config;
