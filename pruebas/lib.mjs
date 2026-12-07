// Base común de las pruebas: abre un navegador real (Edge o Chrome) sin ventana y lo maneja por el protocolo
// de depuración (CDP). No necesita instalar nada: usa el navegador que ya tienes.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Si no lo encuentra, indica la ruta con la variable NAVEGADOR (por ejemplo NAVEGADOR="C:/…/chrome.exe").
export function buscarNavegador() {
    const candidatos = [
        process.env.NAVEGADOR,
        "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
        "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
        "C:/Program Files/Google/Chrome/Application/chrome.exe",
        "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
        "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    ].filter(Boolean);
    const ruta = candidatos.find((c) => fs.existsSync(c));
    if (!ruta) throw new Error("No encontré Edge ni Chrome. Indica la ruta con la variable NAVEGADOR.");
    return ruta;
}

export async function abrir({ puerto, depuracion = 9300 + (puerto % 500), ancho = 1200, alto = 1400 }) {
    const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "fichaball-prueba-"));
    const proceso = spawn(buscarNavegador(), ["--headless=new", "--disable-gpu", `--remote-debugging-port=${depuracion}`, `--user-data-dir=${perfil}`, "about:blank"], { stdio: "ignore" });
    let lista;
    for (let i = 0; i < 40 && !lista; i++) {
        await esperar(500);
        try { lista = await (await fetch(`http://127.0.0.1:${depuracion}/json`)).json(); } catch { /* todavía no arranca */ }
    }
    if (!lista) throw new Error("El navegador no arrancó.");
    const ws = new WebSocket(lista.find((t) => t.type === "page").webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));

    let id = 0; const pendientes = new Map();
    const h = { errores: [], U: `http://localhost:${puerto}/` };
    ws.onmessage = (m) => {
        const d = JSON.parse(m.data);
        if (d.method === "Runtime.exceptionThrown") h.errores.push("JS: " + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).split("\n")[0]);
        if (d.method === "Log.entryAdded" && d.params.entry.level === "error") h.errores.push("LOG: " + d.params.entry.text.slice(0, 80) + " " + (d.params.entry.url || "").slice(-45));
        if (d.id && pendientes.has(d.id)) { pendientes.get(d.id)(d); pendientes.delete(d.id); }
    };
    h.cmd = (method, params = {}) => new Promise((r) => { const i = ++id; pendientes.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    h.ev = async (e) => (await h.cmd("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
    await h.cmd("Page.enable"); await h.cmd("Runtime.enable"); await h.cmd("Log.enable"); await h.cmd("DOM.enable");
    h.tamano = (w, a = alto) => h.cmd("Emulation.setDeviceMetricsOverride", { width: w, height: a, deviceScaleFactor: 1, mobile: w < 600 });
    await h.tamano(ancho);

    // ir a una página y esperar a que esté lista
    h.ir = async (ruta, ms = 1800) => {
        h.errores.length = 0;
        await h.cmd("Page.navigate", { url: h.U + ruta });
        await esperar(ms);
        for (let k = 0; k < 20 && (await h.ev("document.readyState")) !== "complete"; k++) await esperar(300);
        await esperar(400);
        await h.ev("window.confirm=()=>true; window.alert=()=>{}; 1");
    };
    h.recargar = async (ms = 1800) => { await h.cmd("Page.reload"); await esperar(ms); await h.ev("window.confirm=()=>true; window.alert=()=>{}; 1"); };
    h.salir = () => h.ev(`localStorage.removeItem("fichaball_sesion"); 1`);
    h.entrar = async (correo, clave) => {
        await h.ir("ingresar.html", 2200);
        await h.salir();
        await h.ir("ingresar.html", 2200);
        await h.ev(`document.getElementById("i-correo").value=${JSON.stringify(correo)}; document.getElementById("i-clave").value=${JSON.stringify(clave)}; document.getElementById("form-ingresar").requestSubmit(); 1`);
        for (let k = 0; k < 20 && (await h.ev("location.pathname")) === "/ingresar.html"; k++) await esperar(300);
        await esperar(1000);
    };
    h.subir = async (selector, rutas) => {
        const doc = await h.cmd("DOM.getDocument", { depth: 0 });
        const nodo = await h.cmd("DOM.querySelector", { nodeId: doc.result.root.nodeId, selector });
        await h.cmd("DOM.setFileInputFiles", { nodeId: nodo.result.nodeId, files: rutas });
        await h.ev(`document.querySelector(${JSON.stringify(selector)}).dispatchEvent(new Event("change",{bubbles:true})); 1`);
    };
    h.reservas = async () => JSON.parse((await h.ev(`localStorage.getItem("fichaball_reservas")||"[]"`)) || "[]");
    h.cerrar = () => { try { proceso.kill(); } catch { /* ya cerrado */ } try { fs.rmSync(perfil, { recursive: true, force: true }); } catch { /* en uso */ } };
    return h;
}

// anota los resultados de una prueba
export function contador(titulo) {
    const c = { ok: 0, mal: 0, lineas: [] };
    c.titulo = (t) => console.log(`\n${t}`);
    c.verificar = (nombre, condicion, detalle = "") => {
        if (condicion) c.ok++; else { c.mal++; c.lineas.push(nombre); }
        console.log(`  ${condicion ? "✓" : "✗"} ${nombre}${detalle ? "  → " + String(detalle).slice(0, 140) : ""}`);
    };
    return c;
}
