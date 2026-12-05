// Analizador de código (ESLint). Se usa con:  npm install   y luego   npm run lint
// Los scripts del sitio son clásicos y comparten lo que declaran arriba de todo (config.js, almacen.js, comun.js…),
// así que aquí se leen esos nombres para que «no-undef» avise solo de lo que de verdad no existe en ninguna parte.
import js from "@eslint/js";
import globals from "globals";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const compartidos = {};
for (const f of fs.readdirSync(path.join(RAIZ, "js")).filter((x) => x.endsWith(".js"))) {
    const t = fs.readFileSync(path.join(RAIZ, "js", f), "utf8");
    for (const m of t.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) compartidos[m[1]] = "writable";
    for (const m of t.matchAll(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) compartidos[m[1]] = "writable";
    for (const m of t.matchAll(/^(?:const|let|var)\s+\[([^\]]+)\]/gm)) m[1].split(",").forEach((n) => (compartidos[n.trim()] = "writable"));
    for (const m of t.matchAll(/^(?:const|let|var)\s+\{([^}]+)\}/gm)) m[1].split(",").forEach((n) => (compartidos[n.trim().split(":").pop().trim()] = "writable"));
}

export default [
    js.configs.recommended,
    {
        files: ["js/**/*.js"],
        languageOptions: { ecmaVersion: 2023, sourceType: "script", globals: { ...globals.browser, ...compartidos } },
        rules: {
            "no-unused-vars": "off",          // los nombres compartidos entre archivos parecen «sin usar» dentro de cada uno
            "no-redeclare": "off",
            "no-empty": ["error", { allowEmptyCatch: true }],
            "no-inner-declarations": "off",
            "no-useless-escape": "off",
            "no-prototype-builtins": "off",
            "no-cond-assign": "off",
        },
    },
    { files: ["sw.js"], languageOptions: { ecmaVersion: 2023, sourceType: "script", globals: { ...globals.serviceworker } }, rules: { "no-unused-vars": "off" } },
    { files: ["servir.mjs", "pruebas/**/*.mjs"], languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...globals.node, ...globals.browser } }, rules: { "no-unused-vars": "off" } },
];
