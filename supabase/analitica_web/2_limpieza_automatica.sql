-- DC Soporte 1.8.0 · Limpieza automática de la analítica de la página web.
-- Cada noche (3:10 a. m. hora de Colombia):
--   1. borra los eventos sueltos de más de 3 días (ya quedaron en el resumen por hora);
--   2. borra la lista de «quién está en la página» de más de 1 día;
--   3. después de 92 días, junta el resumen por horas en un solo renglón por día (menos peso);
--   4. borra todo lo anterior al 1 de enero del año inmediatamente anterior.
create or replace function app.web_limpiar() returns void
language plpgsql security definer set search_path to '' as $$
declare v_dia92 timestamptz; v_limite timestamptz;
begin
  perform app.web_resumir();
  delete from public.web_eventos where creado < date_trunc('hour', now()) - interval '3 days';
  delete from public.web_vivo where visto < now() - interval '1 day';
  v_dia92 := date_trunc('day', (now() - interval '92 days') at time zone 'America/Bogota') at time zone 'America/Bogota';
  with m as (delete from public.web_resumen r where r.hora < v_dia92
               and r.hora <> date_trunc('day', r.hora at time zone 'America/Bogota') at time zone 'America/Bogota' returning r.*)
  insert into public.web_resumen(hora, dim, clave, n)
  select date_trunc('day', m.hora at time zone 'America/Bogota') at time zone 'America/Bogota', m.dim, m.clave, sum(m.n) from m group by 1, 2, 3
  on conflict (hora, dim, clave) do update set n = public.web_resumen.n + excluded.n;
  v_limite := make_date(extract(year from now() at time zone 'America/Bogota')::int - 1, 1, 1)::timestamp at time zone 'America/Bogota';
  delete from public.web_resumen where hora < v_limite;
end $$;

select cron.schedule('dc-web-limpieza', '10 8 * * *', 'select app.web_limpiar()');
select 'Listo: la limpieza automática quedó programada.' as resultado;
