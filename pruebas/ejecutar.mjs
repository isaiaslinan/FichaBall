// Ejecuta TODAS las pruebas con un solo comando:  npm test
//   1) revisión del código   2) todas las pantallas con cada cuenta   3) recorridos de punta a punta
// Levanta su propio servidor local y navegador, y los cierra al terminar. Sale con error si algo falla.
//   Opciones:  --solo=estatica|pantallas|flujos   ·   variables NAVEGADOR=ruta/al/chrome y PUERTO=8899
import { spawn } from "node:child_process";
import path from "node:path";
import { RAIZ, abrir, contador, esperar } from "./lib.mjs";
import { revisar } from "./estatica.mjs";
import { recorrer } from "./pantallas.mjs";
import { flujos } from "./flujos.mjs";

const PUERTO = Number(process.env.PUERTO || 8899);
const SOLO = (process.argv.find((a) => a.startsWith("--solo=")) || "").slice(7) || process.env.SOLO || "";
let fallos = 0;

console.log("1) REVISIÓN DEL CÓDIGO");
if (!SOLO || SOLO === "estatica") {
    const r = revisar();
    console.log(`  ${r.paginas} páginas, ${r.scripts} scripts`);
    console.log(r.problemas.length ? r.problemas.map((p) => "  ✗ " + p).join("\n") : "  ✓ sin problemas");
    fallos += r.problemas.length;
}
if (SOLO === "estatica") process.exit(fallos ? 1 : 0);

const servidor = spawn(process.execPath, [path.join(RAIZ, "servir.mjs")], { cwd: RAIZ, env: { ...process.env, PORT: String(PUERTO) }, stdio: "ignore" });
await esperar(1500);
let h;
try {
    if (!SOLO || SOLO === "pantallas") {
        console.log("\n2) PANTALLAS (celular y escritorio, con cada cuenta)");
        h = await abrir({ puerto: PUERTO });
        const r = await recorrer(h);
        console.log(`  ${r.total} pantallas revisadas · ${r.malas.length} con problemas`);
        r.malas.forEach((m) => console.log("  ✗ " + m));
        fallos += r.malas.length;
        h.cerrar(); h = null;
    }
    if (!SOLO || SOLO === "flujos") {
        console.log("\n3) RECORRIDOS DE PUNTA A PUNTA");
        h = await abrir({ puerto: PUERTO, depuracion: 9301 });
        const c = contador();
        await flujos(h, c);
        console.log(`\n  ${c.ok} comprobaciones correctas · ${c.mal} con problemas`);
        fallos += c.mal;
    }
} catch (e) {
    console.log("\n  ✗ La prueba se interrumpió: " + e.message);
    fallos++;
} finally {
    h?.cerrar();
    servidor.kill();
}
console.log(fallos ? `\nRESULTADO: ${fallos} problema(s)` : "\nRESULTADO: TODO EN ORDEN");
process.exit(fallos ? 1 : 0);
