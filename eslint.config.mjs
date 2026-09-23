import tseslint from "typescript-eslint";
import pluginSecurity from "eslint-plugin-security";

export default tseslint.config(
  tseslint.configs.recommended,
  pluginSecurity.configs.recommended,
  {
    rules: {
      // Every flagged site is a lookup keyed by a closed union (locale, rule key,
      // route), never by user-controlled input.
      "security/detect-object-injection": "off",
    },
  },
  {
    ignores: ["dist/**", "node_modules/**", "coverage/**"],
  },
);
