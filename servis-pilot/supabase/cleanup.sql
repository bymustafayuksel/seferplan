-- Supabase Dashboard > Integrations > Cron etkinleştirildikten sonra bir kez.
-- GPS geçmişi yoktur; tek son nokta, 2 dakikadan eskiyse fiziksel olarak silinir.
-- Bu cron kurulmadıysa silme yalnızca sefer bitişinde olur; bunu kabul testinde kontrol edin.
select cron.schedule('pilot-position-cleanup','* * * * *',
 $$delete from public.trip_positions p where p.recorded_at < now()-interval '2 minutes' or not exists(select 1 from public.trips t where t.id=p.trip_id and t.status='active')$$);
