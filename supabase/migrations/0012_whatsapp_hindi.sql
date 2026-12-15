-- 0012: each linked WhatsApp number can choose English or Hindi replies.
alter table business_whatsapp_numbers add column lang text not null default 'en' check (lang in ('en', 'hi'));

create or replace function public.wa_vendor(p_phone text) returns jsonb
language sql stable security definer set search_path = public, private as $$
  select jsonb_build_object('id', b.id, 'name', b.name, 'town', d.name, 'live', b.status = 'live', 'lang', n.lang)
  from business_whatsapp_numbers n join businesses b on b.id = n.business_id join destinations d on d.slug = b.destination_slug
  where n.phone = p_phone
$$;

create function public.wa_set_lang(p_phone text, p_lang text) returns void
language sql security definer set search_path = public, private as $$
  update business_whatsapp_numbers set lang = p_lang where phone = p_phone and p_lang in ('en', 'hi')
$$;

revoke execute on function public.wa_set_lang(text, text) from public, anon, authenticated;
grant execute on function public.wa_set_lang(text, text) to service_role;
