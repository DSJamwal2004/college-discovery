/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: { DEFAULT: "#F5F1E8", 2: "#EDE7DA", 3: "#E3DBCA" },
        ink: { DEFAULT: "#17191E", 2: "#3A3D45", 3: "#686B73", 4: "#9A9CA2" },
        line: "#D8CFBE",
        pine: { 50: "#EAF2EE", 100: "#D3E5DC", 500: "#2E7358", 600: "#205C46", 700: "#174836", 800: "#0F3427" },
        ochre: { 50: "#FBF3E2", 100: "#F5E3BC", 500: "#B9821F", 600: "#946512", 700: "#6E4A0B" },
        brick: { 50: "#F9EAE6", 100: "#F1CFC6", 500: "#B4442C", 600: "#933520", 700: "#6F2817" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(23,25,30,0.04), 0 1px 2px rgba(23,25,30,0.06)",
        lift: "0 10px 30px -12px rgba(23,25,30,0.25)",
      },
      keyframes: {
        rise: { "0%": { opacity: "0", transform: "translateY(6px)" }, "100%": { opacity: "1", transform: "none" } },
      },
      animation: { rise: "rise .35s cubic-bezier(.2,.7,.2,1) both" },
    },
  },
  plugins: [],
};
