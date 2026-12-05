// =====================================================================
// DATOS DE EJEMPLO DE FICHABALL
// Estos locales, retos y eventos son inventados para probar la maqueta.
// Cuando exista la base de datos (Supabase) se reemplazan por los reales.
// Puedes cambiar nombres, precios, direcciones, etc. aquí mismo.
// =====================================================================

const DISTRITOS = ["Barranca", "Supe", "Puerto Supe", "Pativilca", "Paramonga"];

// Formatos y categorías válidos por deporte (RN-65)
const DEPORTES = {
    "Fútbol": { formatos: ["5 vs 5", "6 vs 6", "7 vs 7", "11 vs 11"], categorias: ["Varones", "Mujeres", "Gay"] },
    "Vóley": { formatos: ["6 vs 6", "4 vs 4"], categorias: ["Varones", "Mujeres", "Mixto", "Gay"] },
    "Básquet": { formatos: ["3 vs 3", "5 vs 5"], categorias: ["Varones", "Mujeres"] },
};

const SUPERFICIES = ["Grass sintético", "Losa de cemento", "Arena", "Parquet"];

const SERVICIOS = ["Estacionamiento", "Vestuario / ducha", "Baños", "Venta de bebidas", "Alquiler de pelota y chalecos", "Tribuna"];

// tarifas: franjas por hora. desde/hasta en horas (18 = 6 p. m.). promo: true = hora promo (RF-59)
const LOCALES = [
    {
        id: "la-bombonera",
        nombre: "Complejo La Bombonera",
        distrito: "Barranca",
        direccion: "Av. Gálvez 520, Barranca",
        lat: -10.7539, lng: -77.7606,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Juan P.",
        adelanto: 50,
        verificado: true,
        destacado: true,
        color: "#0b6b45",
        fotos: ["imagenes/modelo1.jpg"],
        descripcion: "Dos canchas de grass sintético con iluminación LED, a dos cuadras de la plaza de Barranca.",
        servicios: ["Estacionamiento", "Vestuario / ducha", "Baños", "Venta de bebidas", "Alquiler de pelota y chalecos"],
        politica: "Puedes cancelar hasta 6 horas antes y te devolvemos el adelanto por Yape. Después de eso no hay devolución.",
        videos: ["https://www.tiktok.com/@fichaball"],
        reservasMes: 128,
        canchas: [
            {
                id: "bombonera-1", nombre: "Cancha 1", deportes: { "Fútbol": ["5 vs 5", "6 vs 6"] },
                superficie: "Grass sintético", techada: false, luz: true, abre: 8, cierra: 24,
                tarifas: [
                    { desde: 8, hasta: 14, precio: 50 },
                    { desde: 14, hasta: 17, precio: 40, promo: true },
                    { desde: 17, hasta: 24, precio: 80 },
                ],
            },
            {
                id: "bombonera-2", nombre: "Cancha 2", deportes: { "Fútbol": ["7 vs 7"] },
                superficie: "Grass sintético", techada: false, luz: true, abre: 8, cierra: 24,
                tarifas: [
                    { desde: 8, hasta: 17, precio: 70 },
                    { desde: 17, hasta: 24, precio: 100 },
                ],
            },
        ],
    },
    {
        id: "el-golazo-supe",
        nombre: "El Golazo",
        distrito: "Supe",
        direccion: "Jr. Bolognesi 210, Supe",
        lat: -10.7969, lng: -77.7133,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Rosa M.",
        adelanto: 100,
        verificado: true,
        destacado: false,
        color: "#1d6fa5",
        fotos: ["imagenes/modelo2.jpg"],
        descripcion: "Losa techada multiuso: fútbol 5 y vóley. Ideal para jugar de noche o al mediodía sin sol.",
        servicios: ["Baños", "Venta de bebidas", "Tribuna"],
        politica: "Cancelaciones con 12 horas de anticipación. Escríbenos por WhatsApp para coordinar la devolución.",
        videos: [],
        reservasMes: 74,
        canchas: [
            {
                id: "golazo-1", nombre: "Cancha 1", deportes: { "Fútbol": ["5 vs 5"], "Vóley": ["6 vs 6", "4 vs 4"] },
                superficie: "Losa de cemento", techada: true, luz: true, abre: 9, cierra: 23,
                tarifas: [
                    { desde: 9, hasta: 18, precio: 45 },
                    { desde: 18, hasta: 23, precio: 60 },
                ],
            },
        ],
    },
    {
        id: "arena-puerto",
        nombre: "Arena Puerto",
        distrito: "Puerto Supe",
        direccion: "Malecón s/n, Puerto Supe",
        lat: -10.8000, lng: -77.7436,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Carlos T.",
        adelanto: 50,
        verificado: false,
        destacado: false,
        color: "#c08a2c",
        descripcion: "Cancha de vóley playa frente al mar. Arena fina y luces para jugar hasta tarde.",
        servicios: ["Baños", "Venta de bebidas"],
        politica: "No hay devoluciones, pero puedes cambiar tu hora una vez avisando con 24 horas.",
        videos: [],
        reservasMes: 31,
        canchas: [
            {
                id: "arena-1", nombre: "Cancha 1", deportes: { "Vóley": ["4 vs 4", "6 vs 6"] },
                superficie: "Arena", techada: false, luz: true, abre: 8, cierra: 22,
                tarifas: [
                    { desde: 8, hasta: 16, precio: 30 },
                    { desde: 16, hasta: 22, precio: 40 },
                ],
            },
        ],
    },
    {
        id: "pativilca-sport",
        nombre: "Pativilca Sport",
        distrito: "Pativilca",
        direccion: "Av. Bolívar 145, Pativilca",
        lat: -10.6997, lng: -77.7789,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Luis R.",
        adelanto: 30,
        verificado: true,
        destacado: false,
        color: "#7a3fa0",
        fotos: ["imagenes/modelo3.jpg"],
        descripcion: "Coliseo con parquet para básquet y vóley, y una cancha de fútbol 6 al aire libre.",
        servicios: ["Estacionamiento", "Vestuario / ducha", "Baños", "Tribuna"],
        politica: "Cancela hasta 4 horas antes y te devolvemos el adelanto.",
        videos: ["https://www.youtube.com/@fichaball"],
        reservasMes: 55,
        canchas: [
            {
                id: "pativilca-1", nombre: "Cancha 1", deportes: { "Básquet": ["5 vs 5", "3 vs 3"], "Vóley": ["6 vs 6"] },
                superficie: "Parquet", techada: true, luz: true, abre: 7, cierra: 23,
                tarifas: [
                    { desde: 7, hasta: 13, precio: 60 },
                    { desde: 13, hasta: 16, precio: 45, promo: true },
                    { desde: 16, hasta: 23, precio: 80 },
                ],
            },
            {
                id: "pativilca-2", nombre: "Cancha 2", deportes: { "Fútbol": ["6 vs 6", "5 vs 5"] },
                superficie: "Grass sintético", techada: false, luz: false, abre: 7, cierra: 18,
                tarifas: [{ desde: 7, hasta: 18, precio: 50 }],
            },
        ],
    },
    {
        id: "paramonga-fc",
        nombre: "Paramonga FC",
        distrito: "Paramonga",
        direccion: "Calle Real 88, Paramonga",
        lat: -10.6681, lng: -77.8244,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Ana G.",
        adelanto: 100,
        verificado: false,
        destacado: false,
        color: "#b5442c",
        descripcion: "Cancha de fútbol 7 techada con grass sintético nuevo. La más grande de Paramonga.",
        servicios: ["Estacionamiento", "Baños", "Venta de bebidas", "Alquiler de pelota y chalecos"],
        politica: "Si cancelas con 8 horas de anticipación te devolvemos el 100 %.",
        videos: [],
        reservasMes: 42,
        canchas: [
            {
                id: "paramonga-1", nombre: "Cancha 1", deportes: { "Fútbol": ["7 vs 7", "6 vs 6"] },
                superficie: "Grass sintético", techada: true, luz: true, abre: 8, cierra: 24,
                tarifas: [
                    { desde: 8, hasta: 18, precio: 60 },
                    { desde: 18, hasta: 24, precio: 90 },
                ],
            },
        ],
    },
];

// Retos de ejemplo (RF-40, RF-41). diasDesdeHoy: 0 = hoy, 1 = mañana...
const RETOS = [
    { id: "r1", equipo: "Los Tiburones", deporte: "Fútbol", formato: "6 vs 6", categoria: "Varones", distrito: "Paramonga", diasDesdeHoy: 2, hora: 20, apuesta: 50, pagaCancha: "Mitad y mitad", nivel: "Competitivo", comentario: "Buscamos equipo serio, puntualidad." },
    { id: "r2", equipo: "Las Panteras", deporte: "Fútbol", formato: "5 vs 5", categoria: "Mujeres", distrito: "Barranca", diasDesdeHoy: 1, hora: 19, apuesta: 0, pagaCancha: "El que pierde", nivel: "Recreativo", comentario: "Pichanga tranquila, cualquier nivel." },
    { id: "r3", equipo: "Voley Supe", deporte: "Vóley", formato: "6 vs 6", categoria: "Mixto", minMujeres: 2, distrito: "Supe", diasDesdeHoy: 3, hora: 21, apuesta: 30, pagaCancha: "Mitad y mitad", nivel: "Competitivo", comentario: "Mínimo 2 mujeres en cancha." },
    { id: "r4", equipo: "Arcoíris FC", deporte: "Fútbol", formato: "6 vs 6", categoria: "Gay", distrito: "Barranca", diasDesdeHoy: 4, hora: 20, apuesta: 20, pagaCancha: "El creador", nivel: "Recreativo", comentario: "¡Ven a jugar con buena onda!" },
    { id: "r5", equipo: "Los Halcones", deporte: "Básquet", formato: "5 vs 5", categoria: "Varones", distrito: "Pativilca", diasDesdeHoy: 5, hora: 18, apuesta: 40, pagaCancha: "El que pierde", nivel: "Competitivo", comentario: "" },
];

// Eventos y campeonatos de ejemplo (RF-09, RF-24)
const EVENTOS = [
    { id: "e1", local: "la-bombonera", titulo: "Copa Bombonera Fútbol 6", deporte: "Fútbol", categoria: "Varones", diasDesdeHoy: 10, costo: 120, descripcion: "Campeonato relámpago de un día. Premio: S/ 500 y trofeo." },
    { id: "e2", local: "el-golazo-supe", titulo: "Torneo de Vóley Mixto", deporte: "Vóley", categoria: "Mixto", diasDesdeHoy: 7, costo: 60, descripcion: "Equipos de 6 con mínimo 2 mujeres. Inscripciones abiertas." },
    { id: "e3", local: "pativilca-sport", titulo: "Vóley Gay Pativilca", deporte: "Vóley", categoria: "Gay", diasDesdeHoy: 14, costo: 50, descripcion: "Primer campeonato de vóley gay de la provincia. ¡Todos bienvenidos!" },
    { id: "e4", local: "paramonga-fc", titulo: "Copa Femenina Paramonga", deporte: "Fútbol", categoria: "Mujeres", diasDesdeHoy: 12, costo: 80, descripcion: "Fútbol 7 femenino. Medallas para las 3 primeras." },
];
