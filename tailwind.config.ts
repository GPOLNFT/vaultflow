import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#07090F",
        surface: "#0E131F",
        border: "#1C2438",
        accent: "#6366F1",
        emerald: "#10B981",
      },
    },
  },
  plugins: [],
};

export default config;
