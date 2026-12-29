-- Fotky produktů e-shopu: číst může každý, nahrává jen server (stejně jako covers).
-- Převedené fotky ze starého webu bývají i PNG nebo WebP, proto širší výběr formátů.
do $$ begin
  if to_regnamespace('storage') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('products', 'products', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
  end if;
end $$;
