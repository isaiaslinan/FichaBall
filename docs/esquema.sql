-- =====================================================================
-- FICHABALL · ESQUEMA DE BASE DE DATOS (PostgreSQL / Supabase)
-- Punto de partida: sale de los datos reales que guarda la maqueta (ver js/almacen.js → colecciones).
-- Nota: este archivo es una propuesta y NO se ha ejecutado todavía contra una base de datos;
-- pruébalo primero en un proyecto vacío. Detalles y orden de migración: docs/BACKEND.md
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Tipos ----------
create type rol_usuario      as enum ('cliente', 'encargado', 'dueno', 'admin');
create type estado_reserva   as enum ('apartada', 'pendiente', 'confirmada', 'rechazada', 'cancelada', 'no_show', 'bloqueo_manual');
create type estado_devolucion as enum ('pendiente', 'devuelta', 'recibida', 'reportada');
create type estado_reto      as enum ('abierto', 'confirmado', 'jugado', 'cancelado', 'expirado');
create type estado_local     as enum ('activo', 'suspendido', 'oculto', 'eliminado');
create type plan_local       as enum ('basico', 'pro');

-- ---------- Personas ----------
-- La contraseña NO está aquí: la guarda Supabase Auth (auth.users). Esta tabla es el perfil.
create table perfiles (
    id               uuid primary key references auth.users (id) on delete cascade,
    nombre           text not null,
    correo           text not null unique,
    celular          text,
    nacimiento       date,                              -- RN-59: solo mayores de 18
    rol              rol_usuario not null default 'cliente',
    local_id         uuid,                              -- dueños y encargados: su local (FK abajo)
    estado           text not null default 'activo',    -- 'pausado' = encargado sin acceso (RN-42)
    correo_verificado boolean not null default false,
    terminos_version text,                              -- RN-45
    terminos_fecha   timestamptz,
    creado_por       uuid references perfiles (id),
    creado           timestamptz not null default now()
);

-- ---------- Locales, canchas y precios ----------
create table locales (
    id            uuid primary key default gen_random_uuid(),
    slug          text not null unique,
    nombre        text not null,
    distrito      text not null,
    direccion     text not null,
    lat           double precision, lng double precision,
    whatsapp      text, yape text, yape_titular text, yape_qr_url text,
    adelanto      smallint not null default 100 check (adelanto between 0 and 100),   -- % que se paga por Yape (RN-12)
    plan          plan_local not null default 'basico',
    estado        estado_local not null default 'activo',
    verificado    boolean not null default false,
    destacado     boolean not null default false,
    color         text,
    descripcion   text not null default '',
    servicios     text[] not null default '{}',
    politica      text not null default '',             -- política de cancelación, la define el local (RN-13)
    videos        text[] not null default '{}',
    contenido_oculto boolean not null default false,    -- RN-44
    anticipacion_min_h smallint, anticipacion_max_dias smallint,
    vence         date,                                  -- fin de la suscripción
    creado        timestamptz not null default now()
);
alter table perfiles add constraint perfiles_local_fk foreign key (local_id) references locales (id) on delete set null;

create table local_fotos (                               -- la primera (orden = 0) es la portada
    id        uuid primary key default gen_random_uuid(),
    local_id  uuid not null references locales (id) on delete cascade,
    url       text not null,                             -- Supabase Storage
    orden     smallint not null default 0
);

create table canchas (
    id          uuid primary key default gen_random_uuid(),
    local_id    uuid not null references locales (id) on delete cascade,
    nombre      text not null,                           -- "Cancha 1": lo que ven los clientes
    deportes    jsonb not null,                          -- { "Fútbol": ["5 vs 5","6 vs 6"], "Vóley": ["6 vs 6"] }
    superficie  text, techada boolean not null default false, luz boolean not null default false,
    abre        smallint not null check (abre between 0 and 23),
    cierra      smallint not null check (cierra between 1 and 24),
    unique (local_id, nombre)
);

create table tarifas (                                   -- franjas fijas de la semana
    id         uuid primary key default gen_random_uuid(),
    cancha_id  uuid not null references canchas (id) on delete cascade,
    dias       smallint[],                               -- 0 = domingo; null = todos los días
    desde      smallint not null, hasta smallint not null check (hasta > desde),
    precio     numeric(10,2) not null check (precio > 0),
    promo      boolean not null default false
);

create table ofertas (                                   -- ofertas de UN solo día (las pone el dueño desde la agenda)
    id         uuid primary key default gen_random_uuid(),
    cancha_id  uuid not null references canchas (id) on delete cascade,
    fecha      date not null,
    desde      smallint not null, hasta smallint not null check (hasta > desde),
    precio     numeric(10,2) not null check (precio > 0)
);
create index on ofertas (cancha_id, fecha);

-- ---------- Reservas ----------
create table reservas (
    id            uuid primary key default gen_random_uuid(),
    codigo        text not null unique,                  -- "FB-8LAHJ", el cliente lo usa para volver a verla
    local_id      uuid not null references locales (id),
    cancha_id     uuid not null references canchas (id),
    fecha         date not null,
    estado        estado_reserva not null default 'apartada',
    -- dinero (lo calcula el servidor, nunca el navegador)
    total         numeric(10,2) not null default 0,
    adelanto      numeric(10,2) not null default 0,
    saldo         numeric(10,2) not null default 0,
    monto         numeric(10,2),                         -- bloqueo manual: lo que ya pagó en el local
    -- cliente
    cliente_id    uuid references perfiles (id),
    nombre        text, celular text,
    -- pago por Yape
    operacion     text, captura_url text, huella_captura text, sospechosa boolean not null default false,  -- RN-41
    -- cancelaciones y devoluciones
    motivo        text, cancelada_por_cliente boolean not null default false,
    devolucion    estado_devolucion,
    reto_id       uuid,                                  -- si es la cancha de un reto
    terminos_version text,
    vence         timestamptz,                           -- RN-05: la apartada dura 15 minutos
    creada        timestamptz not null default now()
);
create index on reservas (local_id, fecha);
create index on reservas (celular, estado);

-- Una fila por hora reservada: permite horas SEPARADAS (mañana y noche) en una misma reserva
-- y hace IMPOSIBLE la doble reserva (RN-03) aunque dos personas apreten a la vez.
create table reserva_horas (
    reserva_id  uuid not null references reservas (id) on delete cascade,
    cancha_id   uuid not null references canchas (id),
    fecha       date not null,
    hora        smallint not null check (hora between 0 and 23),
    activa      boolean not null default true,           -- false cuando la reserva se cancela, vence o se rechaza
    primary key (reserva_id, hora)
);
create unique index reserva_horas_sin_doble on reserva_horas (cancha_id, fecha, hora) where activa;
-- Un trigger sobre reservas.estado pone activa = false en estos casos: rechazada, cancelada, vencida.

create table reserva_historial (                         -- quién hizo qué y cuándo
    id          uuid primary key default gen_random_uuid(),
    reserva_id  uuid not null references reservas (id) on delete cascade,
    de          estado_reserva, a estado_reserva not null,
    quien       text not null, motivo text,
    cuando      timestamptz not null default now()
);

create table bloqueos_celular (                          -- RN-10
    id        uuid primary key default gen_random_uuid(),
    local_id  uuid not null references locales (id) on delete cascade,
    celular   text not null, motivo text,
    automatico boolean not null default false,
    activo    boolean not null default true,
    por       text, fecha timestamptz not null default now()
);

-- ---------- Eventos, equipos y retos ----------
create table eventos (
    id uuid primary key default gen_random_uuid(),
    local_id uuid not null references locales (id) on delete cascade,
    titulo text not null, descripcion text, deporte text, categoria text,
    fecha date not null, costo numeric(10,2), imagen_url text
);

create table equipos (
    id uuid primary key default gen_random_uuid(),
    nombre text not null, deporte text not null, categoria text not null, distrito text not null,
    logo_url text, creador uuid not null references perfiles (id),
    eliminado boolean not null default false, creado timestamptz not null default now()
);
create table equipo_integrantes (
    equipo_id uuid not null references equipos (id) on delete cascade,
    correo text not null,
    estado text not null default 'pendiente',            -- 'pendiente' | 'aceptada'
    dni text, nombre text, nacimiento date,
    invitado timestamptz, vence timestamptz, alta timestamptz, baja timestamptz,
    primary key (equipo_id, correo)
);

create table retos (
    id uuid primary key default gen_random_uuid(),
    equipo_id uuid not null references equipos (id),
    rival_equipo_id uuid references equipos (id),
    creador uuid not null references perfiles (id),
    deporte text not null, formato text not null, categoria text not null, min_mujeres smallint,
    fecha date not null, hora smallint not null, distrito text not null, cancha_preferida text,
    apuesta numeric(10,2), paga_cancha text, nivel text, comentario text,
    estado estado_reto not null default 'abierto',
    reserva_id uuid references reservas (id),
    resultado text,                                      -- gana_creador | gana_rival | empate | noshow_creador | noshow_rival
    resultado_por text, resultado_en timestamptz, suma_puntos boolean,   -- RN-62
    creado timestamptz not null default now()
);
alter table reservas add constraint reservas_reto_fk foreign key (reto_id) references retos (id);

-- ---------- Avisos, reportes, contacto y ajustes ----------
create table notificaciones (
    id uuid primary key default gen_random_uuid(),
    para text not null,                                  -- 'admin' | 'local:<id>' | correo del cliente
    texto text not null, enlace text, canales text[] not null default '{web}',
    clave text unique,                                   -- evita repetir un aviso programado
    leido boolean not null default false, fecha timestamptz not null default now()
);
create table reportes (
    id uuid primary key default gen_random_uuid(),
    tipo text not null, autor text, objetivo text, local_id uuid references locales (id), reserva_codigo text,
    motivo text not null, descripcion text, estado text not null default 'abierto', fecha timestamptz not null default now()
);
create table reclamos (                                  -- Libro de Reclamaciones
    numero text primary key,                             -- "2026-00001"
    tipo text not null, nombre text not null, tipodoc text, documento text, domicilio text,
    celular text, correo text, codigo_reserva text, monto numeric(10,2),
    detalle text not null, pedido text, estado text not null default 'nuevo', fecha timestamptz not null default now()
);
create table mensajes_contacto (
    id uuid primary key default gen_random_uuid(),
    nombre text not null, correo text not null, celular text, tipo text, mensaje text not null,
    estado text not null default 'nuevo', fecha timestamptz not null default now()
);
create table ajustes (clave text primary key, valor jsonb not null);   -- precioBasico, precioPro, diasGracia, plazoDevolucionH…
create table catalogos (clave text primary key, valor jsonb not null); -- distritos, deportes
create table analitica (dia date not null, evento text not null, veces integer not null default 0, primary key (dia, evento));

-- =====================================================================
-- SEGURIDAD A NIVEL DE FILA (RLS): ejemplos. Se debe activar en TODAS las tablas.
-- =====================================================================
alter table reservas enable row level security;
alter table locales  enable row level security;

create function mi_rol() returns rol_usuario language sql stable security definer as
    $$ select rol from perfiles where id = auth.uid() $$;
create function mi_local() returns uuid language sql stable security definer as
    $$ select local_id from perfiles where id = auth.uid() $$;

-- Locales: cualquiera ve los activos; solo el dueño (de ese local) o el admin los edita.
create policy locales_ver     on locales for select using (estado = 'activo' or mi_rol() = 'admin' or id = mi_local());
create policy locales_editar  on locales for update using (mi_rol() = 'admin' or (mi_rol() = 'dueno' and id = mi_local()));

-- Reservas: el personal del local ve las de su local; el cliente, las suyas; crear/confirmar va por funciones del servidor.
create policy reservas_personal on reservas for select using (mi_rol() = 'admin' or local_id = mi_local());
create policy reservas_cliente  on reservas for select using (cliente_id = auth.uid());
-- Ver ingresos, cambiar precios y ofertas: solo 'dueno' o 'admin' (el encargado no).
-- Aparte, publicar una vista pública SIN datos personales para pintar las horas ocupadas de la ficha del local.
