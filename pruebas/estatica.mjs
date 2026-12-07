// Revisión del código sin abrir el navegador: archivos que faltan, enlaces rotos, identificadores perdidos,
// versiones desparejas, la capa de datos como única puerta al almacenamiento, etc.
import fs from "node:fs";
import path from "node:path";
import { RAIZ } from "./lib.mjs";

const leer = (f) => fs.readFileSync(path.join(RAIZ, f), "utf8");
const existe = (f) => fs.existsSync(path.join(RAIZ, f.split("?")[0].split("#")[0]));

export function revisar() {
    const problemas = [];
    const avisar = (tipo, donde, msg) => problemas.push(`[${tipo}] ${donde}: ${msg}`);
    const paginas = fs.readdirSync(RAIZ).filter((f) => f.endsWith(".html"));
    const jsDe = {}, idsHtml = {}, versiones = {}, textoJs = {};
    for (const f of fs.readdirSync(path.join(RAIZ, "js")).filter((x) => x.endsWith(".js"))) textoJs["js/" + f] = leer("js/" + f);

    for (const p of paginas) {
        const h = leer(p);
        const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
        const vistos = new Set();
        ids.forEach((i) => { if (vistos.has(i)) avisar("ID DUPLICADO", p, i); vistos.add(i); });
        idsHtml[p] = vistos;
        const scripts = [...h.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
        jsDe[p] = scripts.map((s) => s.split("?")[0]);
        scripts.forEach((s) => { if (!/^https?:/.test(s) && !existe(s)) avisar("ARCHIVO FALTANTE", p, "script " + s); });
        [...h.matchAll(/<link[^>]+href="([^"]+)"/g)].forEach((m) => { if (!/^https?:/.test(m[1]) && !existe(m[1])) avisar("ARCHIVO FALTANTE", p, "link " + m[1]); });
        [...h.matchAll(/<img[^>]+src="([^"<$]+)"/g)].forEach((m) => { if (!/^(https?:|data:)/.test(m[1]) && !existe(m[1])) avisar("IMAGEN FALTANTE", p, m[1]); });
        [...h.matchAll(/<a[^>]+href="([^"#?$][^"]*)"/g)].forEach((m) => {
            if (/^(https?:|mailto:|tel:|javascript:)/.test(m[1])) return;
            if (!existe(m[1])) avisar("ENLACE ROTO", p, m[1]);
        });
        [...h.matchAll(/(estilos\.css|js\/[a-z-]+\.js)\?v=(\d+)/g)].forEach((m) => { (versiones[m[1]] ||= new Set()).add(m[2]); });
        // orden de carga: config → almacen → comun
        const orden = jsDe[p].filter((s) => /js\/(config|almacen|comun)\.js$/.test(s)).map((s) => s.match(/js\/([a-z]+)/)[1]);
        if (orden.includes("comun") && orden.join(",") !== "config,almacen,comun") avisar("ORDEN DE CARGA", p, `se espera config, almacen, comun y hay: ${orden.join(", ")}`);
    }
    for (const [arch, vs] of Object.entries(versiones)) if (vs.size > 1) avisar("VERSIONES DISTINTAS", arch, [...vs].join(", "));

    // ids que busca el JS y no existen en ninguna página que lo carga
    const creados = new Set([...Object.values(textoJs).join("\n").matchAll(/id=\\?["']([^"'\\$ ]+)["']/g)].map((m) => m[1]));
    for (const [archivo, texto] of Object.entries(textoJs)) {
        const cargan = paginas.filter((p) => jsDe[p].includes(archivo));
        if (!cargan.length) { avisar("JS SIN USAR", archivo, "ninguna página lo carga"); continue; }
        const buscados = new Set([...texto.matchAll(/\$\("([A-Za-z0-9_-]+)"\)/g), ...texto.matchAll(/getElementById\("([A-Za-z0-9_-]+)"\)/g)].map((m) => m[1]));
        for (const id of buscados) if (!cargan.some((p) => idsHtml[p].has(id)) && !creados.has(id)) avisar("ID INEXISTENTE", archivo, `busca #${id}`);
    }

    // la capa de datos es la única puerta al almacenamiento
    for (const [archivo, texto] of Object.entries(textoJs)) {
        if (archivo === "js/almacen.js") continue;
        if (/\b(localStorage|sessionStorage)\b/.test(texto)) avisar("SALTA LA CAPA DE DATOS", archivo, "toca localStorage/sessionStorage directamente");
    }
    for (const p of paginas) if (/\b(localStorage|sessionStorage)\.(get|set|remove)Item/.test(leer(p))) avisar("SALTA LA CAPA DE DATOS", p, "script de la página toca el almacenamiento");

    // service worker y manifiesto
    const basicos = (leer("sw.js").match(/const BASICOS = \[([\s\S]*?)\];/) || [null, ""])[1];
    [...basicos.matchAll(/"([^"]+)"/g)].forEach((m) => { if (m[1] !== "./" && !existe(m[1])) avisar("SW: ARCHIVO FALTANTE", "sw.js", m[1]); });
    try {
        const man = JSON.parse(leer("manifest.webmanifest"));
        (man.icons || []).forEach((i) => { if (!existe(i.src)) avisar("MANIFEST: ÍCONO FALTANTE", "manifest.webmanifest", i.src); });
    } catch (e) { avisar("MANIFEST", "manifest.webmanifest", "no es JSON válido"); }
    [...leer("sitemap.xml").matchAll(/<loc>https?:\/\/[^/]+\/?([^<]*)<\/loc>/g)].forEach((m) => { if (m[1] && !existe(m[1])) avisar("SITEMAP", "sitemap.xml", m[1]); });

    // orden en la carpeta y CSS
    fs.readdirSync(RAIZ).filter((f) => /^_|\.tmp$|\.bak$/.test(f)).forEach((f) => avisar("ARCHIVO SOBRANTE", ".", f));
    if (!existe("musica/musicafondo.mp3")) avisar("MÚSICA", "musica/", "falta musicafondo.mp3");
    const css = leer("estilos.css");
    if ((css.match(/{/g) || []).length !== (css.match(/}/g) || []).length) avisar("CSS", "estilos.css", "llaves desbalanceadas");
    ["docs/BACKEND.md", "docs/esquema.sql"].forEach((f) => { if (!existe(f)) avisar("DOCUMENTO FALTANTE", f, "no existe"); });

    return { paginas: paginas.length, scripts: Object.keys(textoJs).length, problemas };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"))) {
    const r = revisar();
    console.log(`Páginas: ${r.paginas} · scripts: ${r.scripts}`);
    console.log(r.problemas.length ? r.problemas.join("\n") : "SIN PROBLEMAS");
    process.exit(r.problemas.length ? 1 : 0);
}
