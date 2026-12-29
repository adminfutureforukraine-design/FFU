-- Úložiště fotek sbírek: číst může každý, nahrává jen server.
-- Lokální testovací databáze úložiště nemá, proto podmínka.
do $$ begin
  if to_regnamespace('storage') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('covers', 'covers', true, 3145728, array['image/jpeg'])
    on conflict (id) do nothing;
  end if;
end $$;
