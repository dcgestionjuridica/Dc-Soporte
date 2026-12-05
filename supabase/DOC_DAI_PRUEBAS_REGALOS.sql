-- 05/12/2026 · Doc Dai en pruebas y regalos (DC Soporte). Aprobado por Darío.
-- despachos.doc_dai_cupo: null = el cupo del plan; N > 0 = N consultas pagas al mes (regalo); 0 = solo IA gratuita de Gemini.
-- Un despacho de prueba sin cupo propio, o con 0, sigue igual que hoy: solo la llave gratuita (modo prueba), nunca la paga.
alter table public.despachos add column if not exists doc_dai_cupo integer;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'despachos_doc_dai_cupo_rango') then
    alter table public.despachos add constraint despachos_doc_dai_cupo_rango check (doc_dai_cupo is null or doc_dai_cupo between 0 and 5000);
  end if;
end $$;

create or replace function app.doc_dai_base(p_despacho bigint) returns integer
language sql stable security definer set search_path to '' as $f$
  select coalesce((select coalesce(d.doc_dai_cupo, pc.doc_dai_consultas) from public.despachos d
    left join public.planes_comerciales pc on pc.id = d.plan_id where d.id = p_despacho), 50);
$f$;

do $$
declare d text; o text;
begin
  -- 1) Estado del cupo: «prueba» (solo gratuita) = plan Prueba sin cupo propio, o cupo 0 en cualquier despacho.
  d := pg_get_functiondef('public.doc_dai_cupo_estado()'::regprocedure); o := d;
  d := replace(d, 'select id, coalesce(interno, false) interno, plan_id into dsp', 'select id, coalesce(interno, false) interno, plan_id, doc_dai_cupo into dsp');
  d := replace(d, '''prueba'', dsp.plan_id = 8);', '''prueba'', (dsp.plan_id = 8 and dsp.doc_dai_cupo is null) or dsp.doc_dai_cupo = 0);');
  if d = o or position('dsp.doc_dai_cupo = 0' in d) = 0 then raise exception 'doc_dai_cupo_estado no cambió'; end if;
  execute d;

  -- 2) Planes: devuelve el cupo de Doc Dai de cada plan.
  d := pg_get_functiondef('public.dcsoporte_planes_transaccional(jsonb)'::regprocedure); o := d;
  d := replace(d, '''activo'', activo)', '''activo'', activo, ''doc_dai'', doc_dai_consultas)');
  if d = o then raise exception 'planes no cambió'; end if;
  execute d;

  -- 3) Nuevo despacho de prueba: con consultas pagas (N) o solo IA gratuita (0).
  d := pg_get_functiondef('public.dcsoporte_despacho_configurar_transaccional(jsonb)'::regprocedure); o := d;
  d := replace(d, $a$      plan = 'Prueba · ' || v_plan.nombre where id = v_id returning vigente_hasta into v_hasta;$a$,
    $a$      plan = 'Prueba · ' || v_plan.nombre,
      doc_dai_cupo = case when nullif(datos->>'doc_dai_cupo','') is null then null else greatest(0, least(5000, (datos->>'doc_dai_cupo')::int)) end
      where id = v_id returning vigente_hasta into v_hasta;$a$);
  d := replace(d, $a$'dias', v_dias, 'meses', v_meses,$a$, $a$'dias', v_dias, 'meses', v_meses, 'doc_dai_cupo', datos->'doc_dai_cupo',$a$);
  if d = o or position('doc_dai_cupo = case' in d) = 0 then raise exception 'configurar no cambió'; end if;
  execute d;

  -- 4) Cambiar un despacho existente: consulta y guarda el cupo de Doc Dai (siempre sin cobro).
  d := pg_get_functiondef('public.plataforma_limites_transaccional(jsonb)'::regprocedure); o := d;
  d := replace(d, $a$      'usuarios_en_uso', v_au, 'procesos_en_uso', v_aq, 'tipo', v_tipo);$a$,
    $a$      'usuarios_en_uso', v_au, 'procesos_en_uso', v_aq, 'tipo', v_tipo,
      'doc_dai_plan', (select coalesce(pl.doc_dai_consultas, 50) from public.despachos x left join public.planes_comerciales pl on pl.id = x.plan_id where x.id = v_d),
      'doc_dai_cupo', app.doc_dai_base(v_d),
      'doc_dai_propio', (select doc_dai_cupo from public.despachos where id = v_d),
      'doc_dai_usadas', coalesce((select usadas from public.doc_dai_cupo where despacho_id = v_d and mes = app.doc_dai_mes()), 0));$a$);
  d := replace(d, $a$  update public.despachos set usuarios_extra = v_u, procesos_extra = v_q where id = v_d;$a$,
    $a$  update public.despachos set usuarios_extra = v_u, procesos_extra = v_q,
    doc_dai_cupo = case when datos ? 'doc_dai_cupo' then
      case when nullif(datos ->> 'doc_dai_cupo', '') is null then null else greatest(0, least(5000, (datos ->> 'doc_dai_cupo')::int)) end
      else doc_dai_cupo end
    where id = v_d;$a$);
  d := replace(d, $a$'pago_id', v_pago, 'monto', v_monto, 'modo', v_modo));$a$, $a$'pago_id', v_pago, 'monto', v_monto, 'modo', v_modo, 'doc_dai_cupo', datos -> 'doc_dai_cupo'));$a$);
  if d = o or position('doc_dai_usadas' in d) = 0 or position('else doc_dai_cupo end' in d) = 0 then raise exception 'limites no cambió'; end if;
  execute d;
end $$;
