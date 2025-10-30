import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/**/*.{js,ts,jsx,tsx}",
    "../../packages/shared/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        border: "hsl(var(--border) / <alpha-value>)",
        primary: "hsl(var(--primary) / <alpha-value>)",
        "primary-foreground": "hsl(var(--primary-foreground) / <alpha-value>)",
      },
      // Custom spacing untuk floating images
      spacing: {
        "13": "3.25rem", // 52px untuk -top-13
        "15": "3.75rem", // 60px untuk -left-15 / -right-15
        "17": "4.25rem", // 68px
        "18": "4.5rem", // 72px
        "19": "4.75rem", // 76px
      },
    },
  },
} satisfies Config;
