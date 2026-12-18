const { light } = require("./src/palettes.json");
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: Object.fromEntries(
        Object.keys(light).map((key) => [key, "var(--theme-" + key + ")"]),
      ),
      borderRadius: { panel: "6px" },
      fontSize: { body: ["14px", "21px"], meta: ["12px", "17px"] },
    },
  },
};
