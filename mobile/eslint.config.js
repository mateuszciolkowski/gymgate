const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");
const prettier = require("eslint-config-prettier/flat");

module.exports = defineConfig([
  expo,
  prettier,
  // Domain code is copied verbatim from the PWA, which uses Array<T>; keep it identical.
  { rules: { "@typescript-eslint/array-type": "off" } },
  {
    files: ["src/**/*.{ts,tsx}", "app/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: `Literal[value=/[\\u2013\\u2014]/]`, message: `No long dashes in texts (owner, 2026-12-27): use a comma, a colon, "do" or a hyphen in ranges.` },
        { selector: `JSXText[value=/[\\u2013\\u2014]/]`, message: `No long dashes in texts (owner, 2026-12-27): use a comma, a colon, "do" or a hyphen in ranges.` },
        { selector: `TemplateElement[value.raw=/[\\u2013\\u2014]/]`, message: `No long dashes in texts (owner, 2026-12-27): use a comma, a colon, "do" or a hyphen in ranges.` },
      ],
    },
  },
  { ignores: ["dist/*", "ios/*", "android/*", ".expo/*", "docs/*", "tools/*"] },
]);
