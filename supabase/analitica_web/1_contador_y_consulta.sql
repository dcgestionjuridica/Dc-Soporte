-- DC Soporte 1.8.0 · Analítica de la página web (dcgestionjuridica.com). Sin datos personales.
create table if not exists public.web_eventos(
  id bigserial primary key, creado timestamptz not null default now(), sesion text not null, tipo text not null,
  ruta text, origen text, detalle text, pais text, equipo text, navegador text, sistema text,
  nueva_sesion boolean default false, dia_nuevo boolean default false, vuelve boolean default false,
  prof smallint, seg integer, secciones text[], quieto boolean);
create index if not exists web_eventos_creado on public.web_eventos(creado);
create index if not exists web_eventos_sesion on public.web_eventos(sesion, creado);
create table if not exists public.web_vivo(sesion text primary key, visto timestamptz not null default now());
create index if not exists web_vivo_visto on public.web_vivo(visto);
create table if not exists public.web_resumen(hora timestamptz not null, dim text not null, clave text not null, n bigint not null default 0, primary key(hora, dim, clave));
create table if not exists public.web_estado(clave text primary key, valor timestamptz);
alter table public.web_eventos enable row level security;
alter table public.web_vivo enable row level security;
alter table public.web_resumen enable row level security;
alter table public.web_estado enable row level security;

-- Registra un evento que manda la página (a través de la función web-contador).
create or replace function app.web_registrar(p jsonb) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_s text := p->>'sesion'; v_t text := p->>'tipo'; v_n int;
begin
  if v_s is null or v_s !~ '^[a-z0-9]{8,24}$' or v_t not in ('vista','clic','fin','vivo','prueba') then return jsonb_build_object('ok', false); end if;
  insert into public.web_vivo(sesion, visto) values (v_s, now()) on conflict (sesion) do update set visto = now();
  if v_t = 'vivo' then return jsonb_build_object('ok', true); end if;
  select count(*) into v_n from public.web_eventos where sesion = v_s and creado > now() - interval '10 minutes';
  if v_n > 150 then return jsonb_build_object('ok', false); end if;
  insert into public.web_eventos(sesion, tipo, ruta, origen, detalle, pais, equipo, navegador, sistema, nueva_sesion, dia_nuevo, vuelve, prof, seg, secciones, quieto)
  values (v_s, v_t, left(nullif(p->>'ruta',''), 80), left(nullif(p->>'origen',''), 40), left(nullif(p->>'detalle',''), 60),
    left(nullif(p->>'pais',''), 2), left(nullif(p->>'equipo',''), 12), left(nullif(p->>'navegador',''), 16), left(nullif(p->>'sistema',''), 16),
    coalesce((p->>'nueva_sesion')::boolean, false), coalesce((p->>'dia_nuevo')::boolean, false), coalesce((p->>'vuelve')::boolean, false),
    least(100, greatest(0, (p->>'prof')::int))::smallint, least(86400, greatest(0, (p->>'seg')::int)),
    (select array_agg(left(x, 30)) from (select jsonb_array_elements_text(case when jsonb_typeof(p->'secciones') = 'array' then p->'secciones' else '[]'::jsonb end) x limit 30) s),
    (p->>'quieto')::boolean);
  return jsonb_build_object('ok', true);
exception when others then return jsonb_build_object('ok', false);
end $$;
create or replace function public.web_registrar_transaccional(datos jsonb) returns jsonb
language sql security definer set search_path to '' as $$ select app.web_registrar(datos) $$;

-- Cuenta los eventos de un tramo, por hora y por cada cosa que se mide.
create or replace function app.web_agregar(a timestamptz, b timestamptz)
returns table(hora timestamptz, dim text, clave text, n bigint) language sql stable set search_path to '' as $$
with e as (select *, date_trunc('hour', creado) h from public.web_eventos where creado >= a and creado < b)
select h, 'total', 'vistas', count(*) from e where tipo = 'vista' group by h
union all select h, 'total', 'visitas', count(*) from e where tipo = 'vista' and nueva_sesion group by h
union all select h, 'total', 'personas', count(*) from e where tipo = 'vista' and dia_nuevo group by h
union all select h, 'total', 'vuelven', count(*) from e where tipo = 'vista' and dia_nuevo and vuelve group by h
union all select h, 'total', 'pruebas', count(*) from e where tipo = 'prueba' group by h
union all select h, 'total', 'seg_suma', sum(seg) from e where tipo = 'fin' and seg between 1 and 1800 group by h
union all select h, 'total', 'seg_n', count(*) from e where tipo = 'fin' and seg between 1 and 1800 group by h
union all select h, 'pais', coalesce(pais, '??'), count(*) from e where tipo = 'vista' and dia_nuevo group by h, pais
union all select h, 'equipo', coalesce(equipo, 'otro'), count(*) from e where tipo = 'vista' and dia_nuevo group by h, equipo
union all select h, 'navegador', coalesce(navegador, 'Otro'), count(*) from e where tipo = 'vista' and dia_nuevo group by h, navegador
union all select h, 'sistema', coalesce(sistema, 'Otro'), count(*) from e where tipo = 'vista' and dia_nuevo group by h, sistema
union all select h, 'origen', coalesce(origen, 'Directo'), count(*) from e where tipo = 'vista' and nueva_sesion group by h, origen
union all select h, 'ruta', coalesce(ruta, '/'), count(*) from e where tipo = 'vista' group by h, ruta
union all select h, 'clic', detalle, count(*) from e where tipo = 'clic' and detalle is not null group by h, detalle
union all select h, 'fin', coalesce(ruta, '/'), count(*) from e where tipo = 'fin' group by h, ruta
union all select h, 'quieto', coalesce(ruta, '/'), count(*) from e where tipo = 'fin' and quieto group by h, ruta
union all select h, 'baja', 'n', count(*) from e where tipo = 'fin' and ruta = '/' group by h
union all select h, 'baja', 'mitad', count(*) from e where tipo = 'fin' and ruta = '/' and prof >= 50 group by h
union all select h, 'baja', 'planes', count(*) from e where tipo = 'fin' and ruta = '/' and 'planes' = any(secciones) group by h
union all select h, 'baja', 'final', count(*) from e where tipo = 'fin' and ruta = '/' and prof >= 90 group by h
union all select h, 'seccion', s, count(*) from e, unnest(secciones) s where tipo = 'fin' and ruta = '/' group by h, s
union all select h, 'hora_dia', extract(hour from creado at time zone 'America/Bogota')::int::text, count(*) from e where tipo = 'vista' group by 1, 2, 3
union all select h, 'prueba_origen', coalesce(origen, 'Directo'), count(*) from e where tipo = 'prueba' group by h, origen
$$;

-- Cada hora: pasa al resumen las horas ya completas.
create or replace function app.web_resumir() returns void
language plpgsql security definer set search_path to '' as $$
declare v_hasta timestamptz := date_trunc('hour', now()); v_desde timestamptz;
begin
  select valor into v_desde from public.web_estado where clave = 'resumido_hasta';
  if v_desde is null then select date_trunc('hour', min(creado)) into v_desde from public.web_eventos; end if;
  if v_desde is not null and v_desde < v_hasta then
    insert into public.web_resumen(hora, dim, clave, n) select g.hora, g.dim, g.clave, g.n from app.web_agregar(v_desde, v_hasta) g where g.n > 0
      on conflict (hora, dim, clave) do update set n = public.web_resumen.n + excluded.n;
  end if;
  insert into public.web_estado(clave, valor) values ('resumido_hasta', v_hasta) on conflict (clave) do update set valor = excluded.valor;
end $$;

-- Lo que ve DC Soporte. periodo: 24h 48h 72h 30d 60d 90d 1a y:AAAA
create or replace function app.analitica_web(p jsonb) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare per text := coalesce(p->>'periodo', '24h'); tz constant text := 'America/Bogota';
  v_now timestamptz := now(); v_desde timestamptz; v_hasta timestamptz; v_len interval; v_paso interval; v_cnt int; gran text; v_wm timestamptz; v_l0 timestamp; r jsonb;
begin
  if per in ('24h','48h','72h') then
    v_cnt := left(per, 2)::int; gran := 'hora'; v_paso := interval '1 hour'; v_len := make_interval(hours => v_cnt);
    v_desde := date_trunc('hour', v_now) - make_interval(hours => v_cnt - 1);
  elsif per in ('30d','60d','90d') then
    v_cnt := left(per, 2)::int; gran := 'dia'; v_paso := interval '1 day'; v_len := make_interval(days => v_cnt);
    v_desde := (date_trunc('day', v_now at time zone tz) - make_interval(days => v_cnt - 1)) at time zone tz;
  elsif per ~ '^y:[0-9]{4}$' then
    v_cnt := 12; gran := 'mes'; v_paso := interval '1 month'; v_len := interval '1 year';
    v_desde := make_date(substr(per, 3)::int, 1, 1)::timestamp at time zone tz;
  else
    per := '1a'; v_cnt := 12; gran := 'mes'; v_paso := interval '1 month'; v_len := interval '1 year';
    v_desde := (date_trunc('month', v_now at time zone tz) - interval '11 months') at time zone tz;
  end if;
  v_hasta := least(v_now, ((v_desde at time zone tz) + v_len) at time zone tz);
  v_l0 := v_desde at time zone tz;
  select valor into v_wm from public.web_estado where clave = 'resumido_hasta';
  with f as (
    select x.hora, x.dim, x.clave, x.n from public.web_resumen x
     where x.hora >= ((v_l0 - v_len) at time zone tz) and x.hora < v_hasta and (v_wm is null or x.hora < v_wm)
    union all
    select g.hora, g.dim, g.clave, g.n from app.web_agregar(greatest(coalesce(v_wm, '-infinity'::timestamptz), (v_l0 - v_len) at time zone tz), v_hasta) g
  ),
  c as (select dim, clave, sum(n)::bigint n from f where hora >= v_desde group by 1, 2),
  a as (select dim, clave, sum(n)::bigint n from f where hora < v_desde and hora < ((v_hasta at time zone tz) - v_len) at time zone tz group by 1, 2),
  b as (select i, ((v_l0 + v_paso * i) at time zone tz) ini, ((v_l0 + v_paso * (i + 1)) at time zone tz) fin from generate_series(0, v_cnt - 1) i)
  select jsonb_build_object(
    'periodo', per, 'gran', gran,
    'desde', to_char(v_l0, 'YYYY-MM-DD"T"HH24'), 'ahora', to_char(v_now at time zone tz, 'YYYY-MM-DD"T"HH24'),
    'tot', (select coalesce(jsonb_object_agg(clave, n), '{}'::jsonb) from c where dim = 'total'),
    'ant', (select coalesce(jsonb_object_agg(clave, n), '{}'::jsonb) from a where dim = 'total'),
    'listas', (select coalesce(jsonb_object_agg(dim, l), '{}'::jsonb) from (
        select dim, jsonb_agg(jsonb_build_object('t', clave, 'n', n) order by n desc, clave) l from (
          select dim, clave, n, row_number() over (partition by dim order by n desc, clave) rn from c where dim <> 'total') y
        where rn <= 15 or dim in ('hora_dia', 'baja', 'fin', 'quieto') group by dim) z),
    'serie', (select jsonb_agg(jsonb_build_object('f', to_char(v_l0 + v_paso * b.i, 'YYYY-MM-DD"T"HH24'),
        'v', coalesce((select sum(n) from f where f.dim = 'total' and f.clave = 'vistas' and f.hora >= b.ini and f.hora < b.fin), 0),
        'p', coalesce((select sum(n) from f where f.dim = 'total' and f.clave = 'personas' and f.hora >= b.ini and f.hora < b.fin), 0)) order by b.i) from b),
    'vivo', (select count(*) from public.web_vivo where visto > v_now - interval '3 minutes'),
    'anios', (select coalesce(jsonb_agg(y order by y desc), '[]'::jsonb) from (
        select distinct extract(year from x.hora at time zone tz)::int y from public.web_resumen x
        union select extract(year from v_now at time zone tz)::int) t),
    'inicio', (select to_char(min(m) at time zone tz, 'YYYY-MM-DD') from (select min(hora) m from public.web_resumen union all select min(creado) from public.web_eventos) q)
  ) into r;
  return r;
end $$;

create or replace function public.dcsoporte_analitica_web_transaccional(datos jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare v_p public.perfiles := app.exigir_plataforma();
begin
  return app.analitica_web(coalesce(datos, '{}'::jsonb));
end $$;

select cron.schedule('dc-web-resumen', '4 * * * *', 'select app.web_resumir()');
