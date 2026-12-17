/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#087E8B",
          hover: "#065F69",
          dark: "#065F69",
          light: "#E6F4F5",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#FFFFFF",
          soft: "#E6F4F5",
          hover: "#D5ECEE",
          dark: "#065F69",
          foreground: "#087E8B",
          border: "#087E8B",
        },
        aquapure: {
          primary: "#087E8B",
          dark: "#065F69",
          accent: "#18A6A6",
          light: "#E6F4F5",
          bg: "#F5F8FA",
          text: "#1F2937",
        },
      },
      keyframes: {
        fadeIn: {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fadeIn 180ms ease-out forwards",
      },
    },
  },
  plugins: [],
};
