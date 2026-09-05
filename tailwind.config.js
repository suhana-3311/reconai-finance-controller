/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F3F6FC",
        ink: {
          50: "#EEF1F5",
          100: "#D7DEE8",
          300: "#8C9BB5",
          500: "#4C5C78",
          700: "#243252",
          900: "#141E33",
        },
        // Razorpay-inspired primary blue, used for CTAs, active states & accents
        brand: {
          50: "#EAF2FF",
          100: "#D3E5FF",
          200: "#A6CCFF",
          300: "#78B2FF",
          400: "#4C98FF",
          500: "#2B7FFF",
          600: "#1C63E6",
          700: "#134DBA",
          800: "#0E3A8C",
          900: "#0A2456",
        },
        teal: {
          50: "#EAF3F2",
          200: "#A9CBC8",
          500: "#2A6F77",
          700: "#1B4F55",
        },
        coral: {
          50: "#FBEAE4",
          200: "#EFB19C",
          500: "#C1502E",
          700: "#8F3A20",
        },
        amber: {
          50: "#FBF3DD",
          200: "#EBCF7E",
          500: "#B98A0E",
          700: "#8A6807",
        },
        sage: {
          50: "#EBF1EA",
          200: "#B7CDB6",
          500: "#4C7A52",
          700: "#365939",
        },
      },
      fontFamily: {
        serif: ["'Source Serif 4'", "Georgia", "serif"],
        sans: ["'Inter'", "system-ui", "sans-serif"],
        mono: ["'IBM Plex Mono'", "ui-monospace", "monospace"],
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "10px",
        md: "14px",
        lg: "20px",
        xl: "28px",
      },
      boxShadow: {
        glass: "0 8px 32px -4px rgba(20, 30, 51, 0.10)",
        "glass-lg": "0 24px 64px -12px rgba(10, 36, 86, 0.28)",
        "glass-inset": "inset 0 1px 0 0 rgba(255,255,255,0.6)",
        glow: "0 0 0 1px rgba(255,255,255,0.5) inset, 0 8px 30px rgba(43,127,255,0.18)",
      },
      backdropBlur: {
        xs: "2px",
      },
      keyframes: {
        blob: {
          "0%, 100%": { transform: "translate(0px, 0px) scale(1)" },
          "33%": { transform: "translate(30px, -40px) scale(1.08)" },
          "66%": { transform: "translate(-20px, 25px) scale(0.95)" },
        },
        "fade-in-up": {
          "0%": { opacity: 0, transform: "translateY(8px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },
        "pop-in": {
          "0%": { opacity: 0, transform: "scale(0.94) translateY(6px)" },
          "100%": { opacity: 1, transform: "scale(1) translateY(0)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: 1 },
          "50%": { opacity: 0.55 },
        },
        typingDot: {
          "0%, 60%, 100%": { transform: "translateY(0)", opacity: 0.4 },
          "30%": { transform: "translateY(-3px)", opacity: 1 },
        },
      },
      animation: {
        blob: "blob 16s infinite ease-in-out",
        "fade-in-up": "fade-in-up 0.35s ease-out both",
        "pop-in": "pop-in 0.2s ease-out both",
        "pulse-soft": "pulse-soft 2.4s ease-in-out infinite",
        "typing-dot": "typingDot 1.1s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
