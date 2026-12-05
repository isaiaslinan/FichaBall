// Recorre todas las pantallas con cada tipo de cuenta, en celular (390 px) y escritorio (1200 px).
// Falla si hay errores de JavaScript, recursos que no cargan, pantallas vacías o que se salen del ancho.
import { esperar } from "./lib.mjs";

export async function recorrer(h) {
    const resultado = { total: 0, malas: [] };
    const visitar = async (rol, ruta) => {
        for (const w of [390, 1200]) {
            await h.tamano(w);
            await h.ir(ruta, 1600);
            if (ruta.includes("#")) await h.recargar(1600);
            const info = JSON.parse((await h.ev(`(()=>{const W=innerWidth; const culpables=[...document.querySelectorAll("body *")].filter(e=>{const r=e.getBoundingClientRect(); return r.width>0 && r.right>W+2 && getComputedStyle(e).position!=="fixed" && getComputedStyle(e.parentElement).overflowX==="visible"}).slice(0,3).map(e=>e.tagName.toLowerCase()+(e.id?"#"+e.id:"")); return JSON.stringify({texto:document.body.innerText.length, desborda:document.documentElement.scrollWidth>W+1, culpables})})()`)) || "{}");
            resultado.total++;
            const p = [];
            if (h.errores.length) p.push("errores: " + h.errores.slice(0, 2).join(" | "));
            if (!(info.texto > 150) && ruta !== "sin-conexion.html") p.push(`casi vacía (${info.texto} caracteres)`);
            if (info.desborda) p.push("se sale del ancho por " + (info.culpables || []).join(", "));
            if (p.length) resultado.malas.push(`${rol} · ${ruta} · ${w}px → ${p.join("; ")}`);
        }
    };
    const publicas = ["index.html", "canchas.html", "canchas.html?distrito=Barranca", "local.html?id=la-bombonera", "local.html?id=el-golazo-supe", "local.html?id=arena-puerto", "local.html?id=pativilca-sport", "local.html?id=paramonga-fc", "retos.html", "eventos.html", "ayuda.html", "contacto.html", "terminos.html", "privacidad.html", "reclamaciones.html", "ingresar.html", "sin-conexion.html"];
    console.log("  visitante…"); await h.ir("index.html"); await h.salir();
    for (const r of publicas) await visitar("visitante", r);
    console.log("  cliente…"); await h.entrar("cliente@fichaball.pe", "cliente1234");
    for (const r of ["cuenta.html", "equipos.html", "index.html", "local.html?id=la-bombonera", "retos.html"]) await visitar("cliente", r);
    console.log("  dueño de La Bombonera…"); await h.entrar("dueno@fichaball.pe", "dueno1234");
    for (const s of ["agenda", "pendientes", "local", "canchas", "eventos", "ingresos", "bloqueos", "retos", "suscripcion", "encargados"]) await visitar("dueño", "panel.html#" + s);
    console.log("  dueño de El Golazo…"); await h.entrar("golazo@fichaball.pe", "golazo1234");
    for (const s of ["agenda", "pendientes", "ingresos", "retos"]) await visitar("dueño golazo", "panel.html#" + s);
    console.log("  encargado…"); await h.entrar("encargado@fichaball.pe", "encargado1234");
    for (const s of ["resumen", "agenda", "pendientes", "bloqueos", "retos"]) await visitar("encargado", "panel.html#" + s);
    console.log("  administrador…"); await h.entrar("admin@fichaball.pe", "admin1234");
    for (const r of ["admin.html#locales", "admin.html#suscripciones", "admin.html#reportes", "panel.html?local=la-bombonera#agenda", "panel.html?local=la-bombonera#ingresos"]) await visitar("admin", r);
    await h.tamano(1200);
    return resultado;
}
