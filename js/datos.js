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
    // ---------------------------------------------------------------
    // Locales extra de PRUEBA (inventados) para probar los filtros:
    // 2 más por distrito, con deportes, superficies y precios distintos.
    // ---------------------------------------------------------------
    {
        id: "la-cantera-barranca",
        anticipacionMin: 0, // de prueba: se puede reservar la hora siguiente
        nombre: "La Cantera",
        distrito: "Barranca",
        direccion: "Jr. Zavala 310, Barranca",
        lat: -10.7512, lng: -77.7631,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Pedro S.",
        adelanto: 50,
        verificado: false,
        destacado: false,
        color: "#2e7d32",
        fotos: ["imagenes/modelo2.jpg"],
        descripcion: "Abierta las 24 horas: fútbol 6 con grass nuevo y una losa de básquet. A media cuadra del mercado.",
        servicios: ["Baños", "Venta de bebidas", "Alquiler de pelota y chalecos", "Tribuna"],
        politica: "Cancela hasta 6 horas antes y te devolvemos el adelanto.",
        videos: [],
        reservasMes: 96,
        canchas: [
            {
                id: "cantera-1", nombre: "Cancha 1", deportes: { "Fútbol": ["6 vs 6", "5 vs 5"] },
                superficie: "Grass sintético", techada: false, luz: true, abre: 0, cierra: 24, // abierta las 24 horas
                tarifas: [
                    { desde: 0, hasta: 8, precio: 40, promo: true },
                    { desde: 8, hasta: 17, precio: 50 },
                    { desde: 17, hasta: 24, precio: 75 },
                ],
            },
            {
                id: "cantera-2", nombre: "Cancha 2", deportes: { "Básquet": ["5 vs 5", "3 vs 3"] },
                superficie: "Losa de cemento", techada: false, luz: true, abre: 8, cierra: 22,
                tarifas: [{ desde: 8, hasta: 22, precio: 35 }],
            },
        ],
    },
    {
        id: "coliseo-norte-barranca",
        anticipacionMin: 0, // de prueba: se puede reservar la hora siguiente
        nombre: "Coliseo Norte",
        distrito: "Barranca",
        direccion: "Av. Lima 1020, Barranca",
        lat: -10.7465, lng: -77.7589,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Milagros V.",
        adelanto: 30,
        verificado: false,
        destacado: false,
        color: "#5e35b1",
        fotos: ["imagenes/modelo3.jpg"],
        descripcion: "Coliseo techado con piso de parquet para vóley y básquet. Ideal para entrenamientos y campeonatos.",
        servicios: ["Estacionamiento", "Vestuario / ducha", "Baños", "Tribuna"],
        politica: "Cancela hasta 12 horas antes para recibir la devolución.",
        videos: [],
        reservasMes: 63,
        canchas: [
            {
                id: "coliseo-norte-1", nombre: "Cancha principal", deportes: { "Vóley": ["6 vs 6"], "Básquet": ["5 vs 5"] },
                superficie: "Parquet", techada: true, luz: true, abre: 7, cierra: 23,
                tarifas: [
                    { desde: 7, hasta: 14, precio: 55 },
                    { desde: 14, hasta: 17, precio: 45, promo: true },
                    { desde: 17, hasta: 23, precio: 85 },
                ],
            },
        ],
    },
    {
        id: "estadio-chico-supe",
        anticipacionMin: 0, // de prueba: se puede reservar la hora siguiente
        nombre: "Estadio Chico",
        distrito: "Supe",
        direccion: "Av. Leoncio Prado 455, Supe",
        lat: -10.7988, lng: -77.7110,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Jorge C.",
        adelanto: 50,
        verificado: false,
        destacado: false,
        color: "#00838f",
        fotos: ["imagenes/modelo1.jpg"],
        descripcion: "Cancha de fútbol 7 con grass sintético y graderías. La favorita para las pichangas de fin de semana.",
        servicios: ["Estacionamiento", "Baños", "Venta de bebidas", "Tribuna"],
        politica: "Cancela con 8 horas de anticipación y te devolvemos el adelanto.",
        videos: [],
        reservasMes: 58,
        canchas: [
            {
                id: "estadio-chico-1", nombre: "Cancha 1", deportes: { "Fútbol": ["7 vs 7", "6 vs 6"] },
                superficie: "Grass sintético", techada: false, luz: true, abre: 8, cierra: 23,
                tarifas: [
                    { desde: 8, hasta: 16, precio: 60 },
                    { desde: 16, hasta: 23, precio: 90 },
                ],
            },
        ],
    },
    {
        id: "la-losa-supe",
        anticipacionMin: 0, // de prueba: se puede reservar la hora siguiente
        nombre: "La Losa del Barrio",
        distrito: "Supe",
        direccion: "Jr. Grau 132, Supe",
        lat: -10.7951, lng: -77.7152,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Karina L.",
        adelanto: 100,
        verificado: false,
        destacado: false,
        color: "#ef6c00",
        descripcion: "Losa de cemento para fútbol 5 y básquet 3 vs 3. Precios cómodos para jugar con los amigos.",
        servicios: ["Baños", "Venta de bebidas"],
        politica: "No hay devoluciones, pero puedes cambiar tu hora avisando con 24 horas.",
        videos: [],
        reservasMes: 27,
        canchas: [
            {
                id: "losa-barrio-1", nombre: "Cancha 1", deportes: { "Fútbol": ["5 vs 5"], "Básquet": ["3 vs 3"] },
                superficie: "Losa de cemento", techada: false, luz: true, abre: 9, cierra: 22,
                tarifas: [
                    { desde: 9, hasta: 15, precio: 25, promo: true },
                    { desde: 15, hasta: 22, precio: 35 },
                ],
            },
        ],
    },
    {
        id: "malecon-sport-puerto",
        anticipacionMin: 0, // de prueba: se puede reservar la hora siguiente
        nombre: "Malecón Sport",
        distrito: "Puerto Supe",
        direccion: "Av. Malecón 230, Puerto Supe",
        lat: -10.8021, lng: -77.7449,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Ricardo P.",
        adelanto: 50,
        verificado: false,
        destacado: false,
        color: "#0277bd",
        fotos: ["imagenes/modelo2.jpg"],
        descripcion: "Abierta las 24 horas: fútbol 6 con vista al mar, grass sintético y luces LED.",
        servicios: ["Estacionamiento", "Baños", "Venta de bebidas", "Alquiler de pelota y chalecos"],
        politica: "Cancela hasta 6 horas antes y te devolvemos el adelanto.",
        videos: [],
        reservasMes: 44,
        canchas: [
            {
                id: "malecon-1", nombre: "Cancha 1", deportes: { "Fútbol": ["6 vs 6", "5 vs 5"] },
                superficie: "Grass sintético", techada: false, luz: true, abre: 0, cierra: 24, // abierta las 24 horas
                tarifas: [
                    { desde: 0, hasta: 8, precio: 35, promo: true },
                    { desde: 8, hasta: 17, precio: 45 },
                    { desde: 17, hasta: 24, precio: 70 },
                ],
            },
        ],
    },
    {
        id: "el-muelle-puerto",
        anticipacionMin: 0, // de prueba: se puede reservar la hora siguiente
        nombre: "El Muelle",
        distrito: "Puerto Supe",
        direccion: "Jr. Callao 77, Puerto Supe",
        lat: -10.7984, lng: -77.7421,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Sofía D.",
        adelanto: 30,
        verificado: false,
        destacado: false,
        color: "#c62828",
        descripcion: "Losa techada para básquet y vóley. Se juega aunque haga sol o llueva.",
        servicios: ["Baños", "Tribuna"],
        politica: "Cancela con 4 horas de anticipación para la devolución.",
        videos: [],
        reservasMes: 19,
        canchas: [
            {
                id: "muelle-1", nombre: "Cancha 1", deportes: { "Básquet": ["5 vs 5", "3 vs 3"], "Vóley": ["6 vs 6"] },
                superficie: "Losa de cemento", techada: true, luz: true, abre: 8, cierra: 22,
                tarifas: [{ desde: 8, hasta: 22, precio: 40 }],
            },
        ],
    },
    {
        id: "los-andes-pativilca",
        anticipacionMin: 0, // de prueba: se puede reservar la hora siguiente
        nombre: "Complejo Los Andes",
        distrito: "Pativilca",
        direccion: "Av. Panamericana Norte km 200, Pativilca",
        lat: -10.6971, lng: -77.7812,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Óscar H.",
        adelanto: 50,
        verificado: false,
        destacado: false,
        color: "#558b2f",
        fotos: ["imagenes/modelo1.jpg"],
        descripcion: "Dos canchas de fútbol: una de 7 y una de 11 para campeonatos. Amplio estacionamiento.",
        servicios: ["Estacionamiento", "Vestuario / ducha", "Baños", "Venta de bebidas", "Tribuna"],
        politica: "Cancela hasta 24 horas antes y te devolvemos el adelanto.",
        videos: [],
        reservasMes: 38,
        canchas: [
            {
                id: "andes-1", nombre: "Cancha 7", deportes: { "Fútbol": ["7 vs 7"] },
                superficie: "Grass sintético", techada: false, luz: true, abre: 8, cierra: 23,
                tarifas: [
                    { desde: 8, hasta: 17, precio: 70 },
                    { desde: 17, hasta: 23, precio: 100 },
                ],
            },
            {
                id: "andes-2", nombre: "Cancha 11", deportes: { "Fútbol": ["11 vs 11"] },
                superficie: "Grass sintético", techada: false, luz: false, abre: 8, cierra: 18,
                tarifas: [{ desde: 8, hasta: 18, precio: 150 }],
            },
        ],
    },
    {
        id: "la-plaza-pativilca",
        anticipacionMin: 0, // de prueba: se puede reservar la hora siguiente
        nombre: "La Plaza Vóley",
        distrito: "Pativilca",
        direccion: "Jr. San Martín 60, Pativilca",
        lat: -10.7008, lng: -77.7770,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Lucía F.",
        adelanto: 100,
        verificado: false,
        destacado: false,
        color: "#ad1457",
        descripcion: "Cancha de vóley de arena junto a la plaza. Perfecta para jugar 4 vs 4 por la tarde.",
        servicios: ["Baños", "Venta de bebidas"],
        politica: "Cancela con 6 horas de anticipación y te devolvemos el adelanto.",
        videos: [],
        reservasMes: 22,
        canchas: [
            {
                id: "plaza-voley-1", nombre: "Cancha 1", deportes: { "Vóley": ["4 vs 4", "6 vs 6"] },
                superficie: "Arena", techada: false, luz: true, abre: 9, cierra: 21,
                tarifas: [
                    { desde: 9, hasta: 15, precio: 25, promo: true },
                    { desde: 15, hasta: 21, precio: 35 },
                ],
            },
        ],
    },
    {
        id: "el-ingenio-paramonga",
        anticipacionMin: 0, // de prueba: se puede reservar la hora siguiente
        nombre: "El Ingenio",
        distrito: "Paramonga",
        direccion: "Av. Ferrocarril 340, Paramonga",
        lat: -10.6702, lng: -77.8221,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Víctor A.",
        adelanto: 50,
        verificado: false,
        destacado: false,
        color: "#6d4c41",
        fotos: ["imagenes/modelo3.jpg"],
        descripcion: "Coliseo abierto las 24 horas con parquet para básquet y vóley, y una cancha de fútbol 5 al costado.",
        servicios: ["Estacionamiento", "Vestuario / ducha", "Baños", "Venta de bebidas"],
        politica: "Cancela hasta 8 horas antes y te devolvemos el adelanto.",
        videos: [],
        reservasMes: 35,
        canchas: [
            {
                id: "ingenio-1", nombre: "Coliseo", deportes: { "Básquet": ["5 vs 5"], "Vóley": ["6 vs 6"] },
                superficie: "Parquet", techada: true, luz: true, abre: 0, cierra: 24, // abierto las 24 horas
                tarifas: [
                    { desde: 0, hasta: 7, precio: 35, promo: true },
                    { desde: 7, hasta: 16, precio: 50 },
                    { desde: 16, hasta: 24, precio: 75 },
                ],
            },
            {
                id: "ingenio-2", nombre: "Cancha fútbol 5", deportes: { "Fútbol": ["5 vs 5"] },
                superficie: "Grass sintético", techada: false, luz: true, abre: 8, cierra: 23,
                tarifas: [{ desde: 8, hasta: 23, precio: 45 }],
            },
        ],
    },
    {
        id: "fortaleza-paramonga",
        anticipacionMin: 0, // de prueba: se puede reservar la hora siguiente
        nombre: "La Fortaleza",
        distrito: "Paramonga",
        direccion: "Jr. Túpac Amaru 215, Paramonga",
        lat: -10.6659, lng: -77.8268,
        whatsapp: "51941336811",
        yape: "941 336 811",
        yapeTitular: "Diana R.",
        adelanto: 30,
        verificado: false,
        destacado: false,
        color: "#f9a825",
        descripcion: "Fútbol 6 techado con grass sintético. Juega de día sin sol y de noche con buena luz.",
        servicios: ["Baños", "Venta de bebidas", "Alquiler de pelota y chalecos"],
        politica: "Cancela con 6 horas de anticipación para la devolución.",
        videos: [],
        reservasMes: 29,
        canchas: [
            {
                id: "fortaleza-1", nombre: "Cancha 1", deportes: { "Fútbol": ["6 vs 6", "5 vs 5"] },
                superficie: "Grass sintético", techada: true, luz: true, abre: 9, cierra: 24,
                tarifas: [
                    { desde: 9, hasta: 14, precio: 40, promo: true },
                    { desde: 14, hasta: 24, precio: 65 },
                ],
            },
        ],
    },
];

// Retos de ejemplo (RF-40, RF-41). diasDesdeHoy: 0 = hoy, 1 = mañana...
// foto: foto del equipo. Las de prueba son ilustraciones (public/retos/), no personas reales.
const RETOS = [
    { id: "r1", foto: "public/retos/r1.svg", equipo: "Los Tiburones", deporte: "Fútbol", formato: "6 vs 6", categoria: "Varones", distrito: "Paramonga", diasDesdeHoy: 2, hora: 20, apuesta: 50, pagaCancha: "Mitad y mitad", nivel: "Competitivo", comentario: "Buscamos equipo serio, puntualidad." },
    { id: "r2", foto: "public/retos/r2.svg", equipo: "Las Panteras", deporte: "Fútbol", formato: "5 vs 5", categoria: "Mujeres", distrito: "Barranca", diasDesdeHoy: 1, hora: 19, apuesta: 0, pagaCancha: "El que pierde", nivel: "Recreativo", comentario: "Pichanga tranquila, cualquier nivel." },
    { id: "r3", foto: "public/retos/r3.svg", equipo: "Voley Supe", deporte: "Vóley", formato: "6 vs 6", categoria: "Mixto", minMujeres: 2, distrito: "Supe", diasDesdeHoy: 3, hora: 21, apuesta: 30, pagaCancha: "Mitad y mitad", nivel: "Competitivo", comentario: "Mínimo 2 mujeres en cancha." },
    { id: "r4", foto: "public/retos/r4.svg", equipo: "Arcoíris FC", deporte: "Fútbol", formato: "6 vs 6", categoria: "Gay", distrito: "Barranca", diasDesdeHoy: 4, hora: 20, apuesta: 20, pagaCancha: "El creador", nivel: "Recreativo", comentario: "¡Ven a jugar con buena onda!" },
    { id: "r5", foto: "public/retos/r5.svg", equipo: "Los Halcones", deporte: "Básquet", formato: "5 vs 5", categoria: "Varones", distrito: "Pativilca", diasDesdeHoy: 5, hora: 18, apuesta: 40, pagaCancha: "El que pierde", nivel: "Competitivo", comentario: "" },
    // Retos extra de PRUEBA: uno por deporte
    { id: "r6", foto: "public/retos/r6.svg", equipo: "Puerto United", deporte: "Fútbol", formato: "7 vs 7", categoria: "Varones", distrito: "Puerto Supe", diasDesdeHoy: 1, hora: 21, apuesta: 40, pagaCancha: "Mitad y mitad", nivel: "Competitivo", comentario: "Jugamos en Malecón Sport. Traer camiseta oscura." },
    { id: "r7", foto: "public/retos/r7.svg", equipo: "Las Imparables", deporte: "Vóley", formato: "6 vs 6", categoria: "Mujeres", distrito: "Barranca", diasDesdeHoy: 2, hora: 19, apuesta: 0, pagaCancha: "El que pierde", nivel: "Recreativo", comentario: "Partido amistoso en el Coliseo Norte, todos los niveles." },
    { id: "r8", foto: "public/retos/r8.svg", equipo: "Paramonga Dunkers", deporte: "Básquet", formato: "3 vs 3", categoria: "Varones", distrito: "Paramonga", diasDesdeHoy: 3, hora: 20, apuesta: 30, pagaCancha: "El creador", nivel: "Competitivo", comentario: "3 vs 3 a 21 puntos en El Ingenio." },
];

// Eventos y campeonatos de ejemplo (RF-09, RF-24). imagen: afiche del torneo (los de prueba están en public/eventos/)
const EVENTOS = [
    { id: "e1", imagen: "public/eventos/e1.jpg", local: "la-bombonera", titulo: "Copa Bombonera Fútbol 6", deporte: "Fútbol", categoria: "Varones", diasDesdeHoy: 10, costo: 120, descripcion: "Campeonato relámpago de un día. Premio: S/ 500 y trofeo." },
    { id: "e2", imagen: "public/eventos/e2.jpg", local: "el-golazo-supe", titulo: "Torneo de Vóley Mixto", deporte: "Vóley", categoria: "Mixto", diasDesdeHoy: 7, costo: 60, descripcion: "Equipos de 6 con mínimo 2 mujeres. Inscripciones abiertas." },
    { id: "e3", imagen: "public/eventos/e3.jpg", local: "pativilca-sport", titulo: "Vóley Gay Pativilca", deporte: "Vóley", categoria: "Gay", diasDesdeHoy: 14, costo: 50, descripcion: "Primer campeonato de vóley gay de la provincia. ¡Todos bienvenidos!" },
    { id: "e4", imagen: "public/eventos/e4.jpg", local: "paramonga-fc", titulo: "Copa Femenina Paramonga", deporte: "Fútbol", categoria: "Mujeres", diasDesdeHoy: 12, costo: 80, descripcion: "Fútbol 7 femenino. Medallas para las 3 primeras." },
];
