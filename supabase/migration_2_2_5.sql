-- SI-BMS 2.2.5: public board ordering by linked active KTA sequence.
-- Apply after 2.2.4. Read-only change to existing public projection.
-- KTA numbers, member IDs, tokens and other private fields are NOT returned.
begin;
create or replace function public.public_feed() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(item order by is_board,
    kta_seq asc nulls last,
    kta_year asc nulls last,
    case when is_board then lower(title) end,
    created_at desc, id),'[]'::jsonb)
 from (
   select r.id, r.title, r.created_at, r.kind='board' as is_board,
     substring(m.member_number from '^BMS-[0-9]{4}-([0-9]{6})$')::integer as kta_seq,
     substring(m.member_number from '^BMS-([0-9]{4})-[0-9]{6}$')::integer as kta_year,
     jsonb_build_object('id',r.id,'kind',r.kind,'title',r.title,'status',r.status,'created_at',r.created_at,'data',
       case when r.kind='board' then jsonb_build_object(
         'position',r.data->>'position','start',r.data->>'start','end',r.data->>'end',
         'unitName',u.title,'bidang',r.bidang_code)
       else jsonb_build_object(
         'category',r.data->>'category','date',r.data->>'date','photo',r.data->>'photo',
         'place',r.data->>'place','description',r.data->>'description') end) as item
   from public.records r
   left join public.records u on r.unit_id=u.id
   left join public.records m on r.kind='board' and r.member_ref=m.id
       and m.kind='member' and m.status='Aktif' and m.verification_token is not null
   where (r.kind='article' and r.status='Dipublikasikan')
      or (r.kind='activity' and (r.status='Dipublikasikan'
           or (r.status in ('Terjadwal','Selesai') and r.data->>'public'='Ya')))
      or (r.kind='board' and r.status='Aktif' and r.data->>'public'='Ya')
   -- Keep the existing public eligibility and 500 most-recent-record limit.
   order by r.created_at desc,r.id
   limit 500
 ) t
$$;
revoke all on function public.public_feed() from public,anon,authenticated;
grant execute on function public.public_feed() to anon,authenticated;
commit;
