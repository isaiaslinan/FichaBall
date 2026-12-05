// Recorridos completos de punta a punta, como los haría una persona de verdad:
// reservar, pagar, confirmar, cancelar, devolver, ofertas, fotos, encargados… más las reglas de la capa de datos.
import path from "node:path";
import { RAIZ, esperar } from "./lib.mjs";

const FOTO = (n) => path.join(RAIZ, "imagenes", n).replace(/\\/g, "/");

export async function flujos(h, c) {
    const { ev, ir, entrar, salir, subir, reservas } = h;
    const verificar = c.verificar;

    // ---------- Capa de datos y reglas de la reserva (lo que mañana será el servidor) ----------
    c.titulo("CAPA DE DATOS Y REGLAS DE RESERVA");
    await ir("local.html?id=la-bombonera", 2200);
    verificar("La capa de datos registra las 20 colecciones", (await ev(`Object.keys(Almacen.colecciones).length`)) === 20);
    verificar("Sesión, cookies y música son del equipo (no irán al servidor)", (await ev(`Object.entries(Almacen.colecciones).filter(([,v])=>v.tipo==="dispositivo").map(([k])=>k).sort().join(",")`)) === "fichaball_contacto,fichaball_cookies,fichaball_musica,fichaball_musica_t,fichaball_sesion");
    verificar("Un controlador incompleto se rechaza", (await ev(`(()=>{try{Almacen.usarControlador({leer(){}});return false}catch(e){return /guardar/.test(e.message)}})()`)) === true);
    const regla = (expr) => ev(`(()=>{const local=buscarLocal("la-bombonera"); const cancha=local.canchas[0]; const f=sumarDias(hoyISO(),3); const v=(${expr}); return JSON.stringify(v === undefined ? null : v)})()`).then((x) => JSON.parse(x));
    // se eligen horas que de verdad estén libres ese día (hay horas de ejemplo ya ocupadas)
    const libresDia = await regla(`horasLibres(cancha, f)`);
    const horaAM = libresDia.find((x) => x < 12), noche = [...libresDia].reverse().find((x) => x >= 19);
    const otras = libresDia.filter((x) => x !== horaAM && x !== noche);
    verificar("Hay horas libres para probar las reglas", horaAM !== undefined && noche !== undefined && otras.length >= 3, JSON.stringify(libresDia));
    verificar("Sin horas elegidas no se aparta nada", (await regla(`apartarReserva({local,cancha,fecha:f,horas:[],nombre:"Prueba Uno",celular:"955111000"}).motivo`)) === "sin_horas");
    const a1 = await regla(`(()=>{const r=apartarReserva({local,cancha,fecha:f,horas:[${horaAM},${noche}],nombre:"Prueba Uno",celular:"955111000"}); return {ok:r.ok, horas:r.reserva?.horas, total:r.reserva?.total, estado:r.reserva?.estado}})()`);
    verificar("Aparta dos horas separadas con su total y queda «apartada»", a1.ok && JSON.stringify(a1.horas) === JSON.stringify([horaAM, noche]) && a1.estado === "apartada" && a1.total > 0, JSON.stringify(a1));
    verificar("No deja apartar la misma hora dos veces (doble reserva)", (await regla(`apartarReserva({local,cancha,fecha:f,horas:[${noche}],nombre:"Prueba Dos",celular:"955222000"}).motivo`)) === "hora_ocupada");
    verificar("Una segunda reserva del mismo celular sí se permite", (await regla(`apartarReserva({local,cancha,fecha:f,horas:[${otras[0]}],nombre:"Prueba Uno",celular:"955111000"}).ok`)) === true);
    verificar("Un celular no puede tener más de 2 reservas sin confirmar", (await regla(`apartarReserva({local,cancha,fecha:f,horas:[${otras[1]}],nombre:"Prueba Uno",celular:"955111000"}).motivo`)) === "limite_pendientes");
    await ev(`(()=>{const b=leerBloqueos(); b.push({localId:"la-bombonera",celular:"955333000",motivo:"prueba",automatico:false,activo:true,fecha:Date.now(),por:"prueba"}); guardarBloqueos(b)})(); 1`);
    verificar("Un celular bloqueado no puede reservar en ese local", (await regla(`apartarReserva({local,cancha,fecha:f,horas:[${otras[2]}],nombre:"Prueba Tres",celular:"955333000"}).motivo`)) === "celular_bloqueado");
    await ev(`localStorage.removeItem("fichaball_reservas"); localStorage.removeItem("fichaball_bloqueos"); 1`);

    // ---------- Flujo 1: oferta → reserva con horas separadas → pago → confirmación ----------
    c.titulo("FLUJO 1 · de la oferta del dueño a la confirmación");
    await entrar("dueno@fichaball.pe", "dueno1234");
    await ir("panel.html#agenda", 2600);
    await ev(`document.querySelectorAll("#agenda-dias .dia")[1].click(); 1`); await esperar(500);
    const hOferta = Number(await ev(`document.querySelector("[data-oferta]").dataset.oferta`));
    await ev(`document.querySelector("[data-oferta]").click(); 1`); await esperar(400);
    await ev(`document.getElementById("o-precio").value="20"; document.getElementById("form-oferta").requestSubmit(); 1`); await esperar(600);
    verificar("El dueño pone una oferta de S/ 20", (await ev(`document.querySelector(".agenda-fila .etiqueta-promo")?.textContent`)) === "OFERTA DEL DÍA", "hora " + hOferta);

    await salir();
    await ir("local.html?id=la-bombonera", 2600);
    await ev(`document.querySelectorAll("#dias .dia")[1].click(); 1`); await esperar(500);
    const libres = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll(".hora.libre")].map(b=>({h:Number(b.dataset.h),p:Number(b.querySelector("span").textContent.replace(/[^0-9.]/g,"")),promo:!!b.querySelector(".etiqueta-promo")})))`));
    const tarde = [...libres].reverse().find((x) => x.h >= 19 && x.h !== hOferta);
    const oferta = libres.find((x) => x.h === hOferta);
    verificar("El cliente ve esa hora con PROMO y S/ 20", oferta?.promo && oferta.p === 20, JSON.stringify(oferta));
    await ev(`document.querySelector('.hora[data-h="${hOferta}"]').click(); document.querySelector('.hora[data-h="${tarde.h}"]').click(); 1`); await esperar(400);
    const resumen = await ev(`document.getElementById("resumen").textContent.replace(/\\s+/g," ")`);
    verificar("Elige dos horas separadas (mañana y noche)", resumen.includes(" y "), resumen.slice(0, 90));
    await ev(`document.getElementById("r-nombre").value="Cliente Prueba"; document.getElementById("r-celular").value="955000111"; document.getElementById("r-terminos").checked=true; document.getElementById("form-reserva").requestSubmit(); 1`);
    await esperar(2500);
    const codigo = ((await ev("location.search")).match(/codigo=([A-Z0-9-]+)/i) || [])[1];
    let r = (await reservas()).find((x) => x.codigo === codigo);
    verificar("Se crea la reserva y pasa a la pantalla de pago", !!r && r.estado === "apartada", codigo);
    verificar("Guarda las dos horas y el total (oferta + precio normal)", r && JSON.stringify(r.horas) === JSON.stringify([hOferta, tarde.h]) && r.total === 20 + tarde.p, `${JSON.stringify(r?.horas)} · S/ ${r?.total}`);
    verificar("La pantalla de pago deja copiar el número y el monto", (await ev(`document.querySelectorAll("[data-copiar]").length`)) === 2);
    verificar("Explica cómo pagar (4 pasos) y da un consejo según el aparato", (await ev(`document.querySelectorAll(".guia-yape li").length`)) === 4 && (await ev(`document.getElementById("pago-consejo").textContent.length`)) > 20);
    verificar("No dibuja un QR falso si el local no subió el suyo", (await ev(`document.querySelectorAll(".qr").length`)) === 0);
    await subir("#captura", [FOTO("modelo1.jpg")]);
    await ev(`document.getElementById("operacion").value="99887766"; document.getElementById("form-pago").requestSubmit(); 1`); await esperar(2500);
    r = (await reservas()).find((x) => x.codigo === codigo);
    verificar("Sube su captura de Yape y queda por confirmar", r?.estado === "pendiente" && !!r.captura);
    const ancho = await ev(`new Promise((res) => { const l = JSON.parse(localStorage.getItem("fichaball_reservas")).find((x) => x.codigo === "${codigo}"); const i = new Image(); i.onload = () => res(i.naturalWidth); i.onerror = () => res(0); i.src = l.captura; })`);
    verificar("El comprobante se guarda en buen tamaño (el dueño lee los números)", ancho >= 700, ancho + " px");
    await ev(`window.__abierto = ""; window.open = (u) => { window.__abierto = u; }; document.getElementById("enviar-whatsapp").click(); 1`); await esperar(700);
    const wa = (await ev("window.__abierto")) || "";
    verificar("Puede enviar el comprobante al WhatsApp del local con el mensaje listo", /wa\.me\/51941336811/.test(wa) && decodeURIComponent(wa).includes(codigo) && /operaci/i.test(decodeURIComponent(wa)), decodeURIComponent(wa).slice(0, 90));
    await entrar("dueno@fichaball.pe", "dueno1234");
    await ir("panel.html#pendientes", 2600);
    verificar("El dueño la ve en Pendientes", (await ev(`document.getElementById("chip-pendientes").textContent`)) === "1" && (await ev(`!!document.querySelector('[data-confirmar="${codigo}"]')`)));
    await ev(`document.querySelector('[data-confirmar="${codigo}"]').click(); 1`); await esperar(900);
    r = (await reservas()).find((x) => x.codigo === codigo);
    verificar("El dueño la confirma", r?.estado === "confirmada");
    await ir("panel.html#agenda", 2600);
    await ev(`document.querySelectorAll("#agenda-dias .dia")[1].click(); 1`); await esperar(500);
    const filas = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll(".agenda-fila")].map(f=>f.className))`));
    verificar("La agenda marca solo esas dos horas (las del medio siguen libres)", filas.filter((x) => x.includes("agenda-confirmada")).length === 2 && filas.some((x) => x.includes("agenda-libre")));
    await ir("panel.html#ingresos", 2600);
    const yaRecibido = await ev(`[...document.querySelectorAll(".kpi")].find(k=>k.textContent.includes("Ya recibido"))?.querySelector("strong").textContent`);
    verificar("Su pago aparece en «Ya recibido por Yape» (el adelanto real de la reserva)", Number(String(yaRecibido).replace(/[^0-9.]/g, "")) === Number(r.adelanto), `${yaRecibido} (adelanto ${r.adelanto})`);
    await salir();
    await ir("reserva.html?codigo=" + codigo, 2400);
    const vista = await ev(`document.getElementById("contenido").innerText.replace(/\\s+/g," ")`);
    verificar("El cliente ve su reserva confirmada con las dos horas", /confirmada/i.test(vista) && vista.includes(" y "));

    // ---------- Flujo 2: el cliente cancela ----------
    c.titulo("FLUJO 2 · el cliente cancela (la devolución la decide la política del local)");
    await ev(`document.getElementById("cancelar-reserva").click(); 1`); await esperar(900);
    r = (await reservas()).find((x) => x.codigo === codigo);
    verificar("El cliente cancela su reserva", r?.estado === "cancelada" && r.canceladoPorCliente === true);
    verificar("El dueño recibe el aviso", /canceló su reserva/.test(await ev(`localStorage.getItem("fichaball_avisos")||""`)));
    await entrar("dueno@fichaball.pe", "dueno1234");
    await ir("panel.html#agenda", 2600);
    await ev(`document.querySelectorAll("#agenda-dias .dia")[1].click(); 1`); await esperar(500);
    verificar("Las horas vuelven a quedar libres", (await ev(`document.querySelectorAll(".agenda-confirmada").length`)) === 0);

    // ---------- Flujo 3: el dueño cancela una reserva pagada → devolución ----------
    c.titulo("FLUJO 3 · el dueño cancela una reserva pagada y se devuelve el dinero");
    const manana = await ev(`sumarDias(hoyISO(),1)`);
    await ev(`(()=>{const l=JSON.parse(localStorage.getItem("fichaball_reservas")||"[]"); l.push({codigo:"DEV1",localId:"la-bombonera",canchaId:"bombonera-1",canchaNombre:"Cancha 1",fecha:"${manana}",desde:12,hasta:13,total:100,adelanto:50,saldo:50,porcentaje:50,nombre:"Cliente DEV1",celular:"955000222",correo:"cliente@fichaball.pe",estado:"confirmada",creada:Date.now()}); localStorage.setItem("fichaball_reservas",JSON.stringify(l))})(); 1`);
    await ir("panel.html#agenda", 2600);
    await ev(`document.querySelectorAll("#agenda-dias .dia")[1].click(); 1`); await esperar(600);
    await ev(`document.querySelector('[data-detalle="DEV1"]').click(); 1`); await esperar(500);
    await ev(`document.getElementById("d-cancelar").click(); 1`); await esperar(300);
    await ev(`document.getElementById("d-motivo").value="Corte de luz en la zona"; document.getElementById("form-motivo").requestSubmit(); 1`); await esperar(800);
    r = (await reservas()).find((x) => x.codigo === "DEV1");
    verificar("Cancela con motivo y queda la devolución pendiente", r?.estado === "cancelada" && r.devolucion === "pendiente");
    await ir("panel.html#pendientes", 2600);
    verificar("Aparece en «Devoluciones por hacer»", (await ev(`document.getElementById("chip-devoluciones").textContent`)) === "1");
    await ev(`document.querySelector('[data-devuelta="DEV1"]').click(); 1`); await esperar(800);
    verificar("«Ya la devolví» cierra la devolución", (await reservas()).find((x) => x.codigo === "DEV1")?.devolucion === "devuelta");
    await entrar("cliente@fichaball.pe", "cliente1234");
    await ir("reserva.html?codigo=DEV1", 2600);
    verificar("El cliente ve el motivo y puede confirmar que recibió su dinero", /Corte de luz/i.test(await ev(`document.getElementById("contenido").innerText`)) && (await ev(`!!document.getElementById("dev-recibi")`)));
    await ev(`document.getElementById("dev-recibi").click(); 1`); await esperar(800);
    verificar("El cliente confirma «Sí, lo recibí»", (await reservas()).find((x) => x.codigo === "DEV1")?.devolucion === "recibida");

    // ---------- Flujo 4: portada ----------
    c.titulo("FLUJO 4 · el dueño sube fotos y elige la portada");
    await entrar("golazo@fichaball.pe", "golazo1234");
    await ir("panel.html#local", 2600);
    await subir("#l-subir-fotos", [FOTO("modelo1.jpg"), FOTO("modelo3.jpg")]); await esperar(2500);
    verificar("Sube dos fotos", Number(await ev(`document.querySelectorAll("#l-fotos figure").length`)) >= 3);
    await ev(`[...document.querySelectorAll("[data-portada]")].pop().click(); 1`); await esperar(800);
    verificar("Con la estrella ★ cambia la portada", (await ev(`JSON.parse(localStorage.getItem("fichaball_locales")||"{}")["el-golazo-supe"]?.fotos?.[0]?.slice(0,10)`)) === "data:image");
    await subir("#l-qr", [FOTO("modelo2.jpg")]); await esperar(1500);
    await salir();
    await ir("index.html", 2600);
    verificar("El cliente ve esa portada en el inicio", (await ev(`[...document.querySelectorAll(".tarjeta")].find(t=>t.textContent.includes("El Golazo"))?.querySelector("img")?.src.slice(0,10)`)) === "data:image");

    const cod2 = await ev(`(() => { const l = buscarLocal("el-golazo-supe"); const f = sumarDias(hoyISO(), 4); const h = horasLibres(l.canchas[0], f)[0]; const r = apartarReserva({ local: l, cancha: l.canchas[0], fecha: f, horas: [h], nombre: "Con QR", celular: "955444000" }); return r.ok ? r.reserva.codigo : "FALLO " + r.motivo; })()`);
    await ir("reserva.html?codigo=" + cod2, 2400);
    verificar("Si el local subió su QR: se muestra y se puede guardar", (await ev(`document.querySelectorAll("img.qr").length`)) === 1 && (await ev(`!!document.querySelector("a[download]")`)));

    // ---------- Flujo 5: encargado nuevo ----------
    c.titulo("FLUJO 5 · un encargado nuevo");
    await entrar("dueno@fichaball.pe", "dueno1234");
    await ir("panel.html#encargados", 2600);
    await ev(`document.getElementById("e-nombre").value="Luis Flores"; document.getElementById("e-correo").value="luis@fichaball.pe"; document.getElementById("e-clave").value="luis12345"; document.getElementById("form-encargado").requestSubmit(); 1`); await esperar(1500);
    await entrar("luis@fichaball.pe", "luis12345");
    await ir("panel.html", 2800);
    verificar("Entra a «Mi turno»", (await ev(`document.querySelector("#panel-pestanas [aria-current]")?.dataset.seccion`)) === "resumen" && (await ev(`document.querySelector(".turno-saludo")?.textContent.includes("Luis")`)));
    verificar("No ve ingresos ni cambia precios", !(await ev(`!!document.querySelector('[data-seccion="ingresos"]')`)) && !(await ev(`!!document.querySelector("[data-oferta]")`)) && (await ev(`getComputedStyle(document.getElementById("btn-precios")).display`)) === "none");

    // ---------- Flujo 6: dueño nuevo creado por el administrador ----------
    c.titulo("FLUJO 6 · un dueño nuevo (creado por el administrador)");
    await entrar("admin@fichaball.pe", "admin1234");
    await ir("admin.html#locales", 2800);
    await ev(`(()=>{const v=(i,x)=>{document.getElementById(i).value=x}; v("n-nombre","Arena Norte"); v("n-direccion","Jr. Sol 45, Barranca"); v("n-dueno","Ana Torres"); v("n-celular","955111222"); v("n-correo","norte@fichaball.pe"); v("n-clave","norte12345"); document.getElementById("form-local-nuevo").requestSubmit(); return 1})()`); await esperar(1500);
    await entrar("norte@fichaball.pe", "norte12345");
    await ir("panel.html#ingresos", 2800);
    verificar("Ve el dashboard completo (tarjetas, gráficos y consulta)", (await ev(`document.querySelectorAll(".kpi").length`)) === 5 && (await ev(`document.querySelectorAll(".grafico-svg").length`)) === 2 && (await ev(`!!document.getElementById("q-resultado")`)));
    await ir("panel.html#agenda", 2800);
    verificar("Puede ocupar horas y poner ofertas", (await ev(`document.querySelectorAll("[data-bloquear]").length`)) > 0 && (await ev(`document.querySelectorAll("[data-oferta]").length`)) > 0);
}
