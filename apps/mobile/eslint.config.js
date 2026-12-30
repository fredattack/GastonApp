const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

module.exports = defineConfig([
    expo,
    { ignores: ["dist/*", ".expo/*"] },
    {
        files: ["app/**/*.{ts,tsx}", "src/**/*.{ts,tsx}"],
        rules: {
            "no-restricted-imports": [
                "error",
                { paths: [{ name: "expo-router", importNames: ["useFocusEffect"], message: "Son événement se perd après la connexion sur iOS : utiliser useWhileFocused (src/ui)." }] },
            ],
        },
    },
]);
