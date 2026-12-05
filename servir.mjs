// Servidor local para probar FichaBall como app instalable (Paso 1).
// Uso: node servir.mjs   (o doble clic en servir-fichaball.bat)
// Abre http://localhost:8080 en la computadora. Desde un celular de tu misma red WiFi usa la dirección "En tu red".
// Ojo: Chrome solo permite instalar la app desde localhost o desde una dirección https (como la de Vercel).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(fileURLToPath(new URL(".", import.meta.url)));
const PUERTO = Number(process.env.PORT) || 8080;
const TIPOS = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
    ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon",
    ".xml": "application/xml", ".mp3": "audio/mpeg", ".txt": "text/plain; charset=utf-8",
};
// Carpetas y archivos que no se publican
const PRIVADO = /^\/(node_modules|\.git|\.env)/;

createServer(async (req, res) => {
    try {
        let ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
        if (ruta.endsWith("/")) ruta += "index.html";
        if (PRIVADO.test(ruta)) { res.writeHead(404); return res.end("No encontrado"); }
        const archivo = normalize(join(RAIZ, ruta));
        if (!archivo.startsWith(RAIZ)) { res.writeHead(403); return res.end("Prohibido"); }
        if (!(await stat(archivo)).isFile()) throw new Error("no es archivo");
        const cabeceras = {
            "Content-Type": TIPOS[extname(archivo).toLowerCase()] || "application/octet-stream",
            // sin guardar en el navegador: lo que cambies se ve al recargar
            "Cache-Control": "no-cache",
            "Service-Worker-Allowed": "/",
            "Accept-Ranges": "bytes",
        };
        const datos = await readFile(archivo);
        // la música se pide por trozos (Range) para poder saltar a cualquier segundo
        const rango = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
        if (rango && (rango[1] || rango[2])) {
            const ini = rango[1] === "" ? Math.max(datos.length - Number(rango[2]), 0) : Number(rango[1]);
            const fin = rango[1] === "" || rango[2] === "" ? datos.length - 1 : Math.min(Number(rango[2]), datos.length - 1);
            if (ini > fin || ini >= datos.length) { res.writeHead(416, { "Content-Range": "bytes */" + datos.length }); return res.end(); }
            res.writeHead(206, { ...cabeceras, "Content-Range": "bytes " + ini + "-" + fin + "/" + datos.length, "Content-Length": fin - ini + 1 });
            return res.end(datos.subarray(ini, fin + 1));
        }
        res.writeHead(200, { ...cabeceras, "Content-Length": datos.length });
        res.end(datos);
    } catch {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("No encontrado");
    }
}).listen(PUERTO, "0.0.0.0", () => {
    console.log(`\nFichaBall listo:\n  En esta computadora:  http://localhost:${PUERTO}`);
    Object.values(networkInterfaces()).flat().filter((i) => i.family === "IPv4" && !i.internal)
        .forEach((i) => console.log(`  En tu red (celular):  http://${i.address}:${PUERTO}`));
    console.log("\nPara cerrarlo presiona Ctrl + C.\n");
});
