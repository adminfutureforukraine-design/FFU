-- Ukázková data pro testovací verzi. Částky, dárci i texty jsou vymyšlené.
insert into exchange_rates (day, eur_czk) values (current_date, 25.0000);

insert into projects (slug, title, summary, description, budget, goal_czk, opening_czk, opening_donors, status, variable_symbol, sort) values
('rehabilitace-deti',
 '{"cs":"Rehabilitace dětí","en":"Rehabilitation for children","uk":"Реабілітація дітей"}',
 '{"cs":"Ukázkový text: rehabilitační pobyty pro děti zasažené válkou.","en":"Sample text: rehabilitation stays for children affected by the war.","uk":"Зразок тексту: реабілітаційне перебування для дітей, які постраждали від війни."}',
 '{"cs":"<p>Tohle je ukázkový text. Fond sem napíše, <strong>komu konkrétně sbírka pomáhá</strong> a co se stane, když se cíl splní.</p><h3>Jak pomoc probíhá</h3><ul><li>První krok</li><li>Druhý krok</li><li>Třetí krok</li></ul>","en":"<p>This is sample text. The fund will describe <strong>who the campaign helps</strong> and what happens once the goal is reached.</p><h3>How the help works</h3><ul><li>First step</li><li>Second step</li><li>Third step</li></ul>","uk":"<p>Це зразок тексту. Фонд опише, <strong>кому саме допомагає збір</strong> і що станеться, коли мету буде досягнуто.</p><h3>Як відбувається допомога</h3><ul><li>Перший крок</li><li>Другий крок</li><li>Третій крок</li></ul>"}',
 '[{"label":{"cs":"Terapie a zdravotní péče","en":"Therapy and medical care","uk":"Терапія та медична допомога"},"amount":30000000},{"label":{"cs":"Ubytování","en":"Accommodation","uk":"Проживання"},"amount":15000000},{"label":{"cs":"Doprava","en":"Transport","uk":"Транспорт"},"amount":5000000}]',
 50000000, 31000000, 214, 'active', '1001', 1),
('rehabilitace-vojaku',
 '{"cs":"Rehabilitace vojáků","en":"Rehabilitation for soldiers","uk":"Реабілітація військових"}',
 '{"cs":"Ukázkový text: návrat zraněných do běžného života.","en":"Sample text: helping the wounded return to everyday life.","uk":"Зразок тексту: повернення поранених до звичайного життя."}',
 '{"cs":"<p>Tohle je ukázkový text sbírky.</p>","en":"<p>This is sample campaign text.</p>","uk":"<p>Це зразок тексту збору.</p>"}',
 '[]', 80000000, 28000000, 167, 'active', '1002', 2),
('odminovani',
 '{"cs":"Odminování a dekontaminace","en":"Demining and decontamination","uk":"Розмінування та деконтамінація"}',
 '{"cs":"Ukázkový text: bezpečná půda pro návrat lidí domů.","en":"Sample text: safe land so people can return home.","uk":"Зразок тексту: безпечна земля для повернення людей додому."}',
 '{"cs":"<p>Tohle je ukázkový text sbírky.</p>","en":"<p>This is sample campaign text.</p>","uk":"<p>Це зразок тексту збору.</p>"}',
 '[]', 120000000, 96000000, 402, 'active', '1003', 3),
('ukazka-bez-prekladu',
 '{"cs":"Sbírka bez překladu"}',
 '{"cs":"Ukázka, co web udělá, když překlad chybí: ukáže češtinu s poznámkou."}',
 '{"cs":"<p>Tato sbírka má schválně vyplněnou jen češtinu.</p>"}',
 '[]', 20000000, 3000000, 25, 'active', '1004', 4),
('ukazka-dokoncena',
 '{"cs":"Dokončená sbírka","en":"Completed campaign","uk":"Завершений збір"}',
 '{"cs":"Ukázkový text: co se za vybrané peníze pořídilo.","en":"Sample text: what the money paid for.","uk":"Зразок тексту: що придбали за зібрані кошти."}',
 '{"cs":"<p>Tohle je ukázkový text dokončené sbírky.</p>","en":"<p>This is sample text for a completed campaign.</p>","uk":"<p>Це зразок тексту завершеного збору.</p>"}',
 '[]', 25000000, 25000000, 130, 'completed', '1005', 5),
('ukazka-koncept',
 '{"cs":"Rozepsaná sbírka (koncept)"}', '{}', '{}', '[]', 10000000, 0, 0, 'draft', null, 6);

insert into project_updates (project_id, published_on, title, body)
select id, current_date - 6, '{"cs":"Ukázková novinka","en":"Sample update","uk":"Зразок новини"}',
  '{"cs":"Krátká zpráva o tom, co se ve sbírce mezitím stalo.","en":"A short note on what has happened since.","uk":"Коротке повідомлення про те, що сталося за цей час."}'
from projects where slug = 'rehabilitace-deti';

-- Několik zaplacených darů, aby byl vidět seznam posledních dárců. Projdou stejným triggerem jako skutečné.
insert into donations (project_id, email, name, locale, is_anonymous, amount, currency, provider)
select p.id, v.email, v.name, v.locale, v.anon, v.amount, v.currency, 'demo'
from projects p, (values
  ('jana@example.com', 'Jana U.', 'cs', false, 50000, 'CZK'),
  ('olena@example.com', 'Olena K.', 'uk', false, 2000, 'EUR'),
  ('petr@example.com', 'Petr V.', 'cs', true, 100000, 'CZK')
) as v (email, name, locale, anon, amount, currency)
where p.slug = 'rehabilitace-deti';

update donations set status = 'paid', payment_ref = 'seed_' || id,
  amount_czk = case currency when 'EUR' then amount * 25 else amount end;

-- Ilustrační fotky z návrhu vzhledu. Jsou jen v ukázkových datech, na ostrý web se nedostanou.
update projects set cover_image = '/demo/' || v.file
from (values
  ('rehabilitace-deti', 'children.webp'),
  ('rehabilitace-vojaku', 'rehab.webp'),
  ('odminovani', 'meadow.webp'),
  ('ukazka-bez-prekladu', 'team.webp'),
  ('ukazka-dokoncena', 'supplies.webp')
) as v (slug, file)
where projects.slug = v.slug;

-- Ukázkové úspěchy. Jeden je navázaný na dokončenou sbírku, jeden je samostatný a jeden čeká jako skrytý.
insert into achievements (published_on, title, body, image, project_id, is_published)
select current_date - 12,
  '{"cs":"Předali jsme zdravotnický materiál","en":"We handed over medical supplies","uk":"Ми передали медичні матеріали"}',
  '{"cs":"Ukázkový text: co se za peníze ze sbírky pořídilo a komu to pomohlo.","en":"Sample text: what the money paid for and who it helped.","uk":"Зразок тексту: що придбали за кошти збору і кому це допомогло."}',
  '/demo/supplies.webp', id, true
from projects where slug = 'ukazka-dokoncena';

insert into achievements (published_on, title, body, image, is_published) values
(current_date - 40,
 '{"cs":"Děti z Charkova strávily léto u nás","en":"Children from Kharkiv spent the summer with us","uk":"Діти з Харкова провели літо у нас"}',
 '{"cs":"Ukázkový text o úspěchu, který nepatří k žádné sbírce.","en":"Sample text about an achievement not tied to any campaign.","uk":"Зразок тексту про успіх, не пов’язаний із жодним збором."}',
 '/demo/team.webp', true),
(current_date - 2, '{"cs":"Rozepsaný úspěch (skrytý)"}', '{}', null, false);

-- Ukázkové produkty e-shopu: tričko s velikostmi (jedna vyprodaná), doplněk bez velikostí, koncept a vyprodaný kus.
insert into products (slug, title, summary, description, category, price_czk, images, sizes, in_stock, status, sort) values
('ukazkove-tricko',
 '{"cs":"Ukázkové tričko","en":"Sample T-shirt","uk":"Зразкова футболка"}',
 '{"cs":"Ukázkový text: bavlněné tričko s logem fondu.","en":"Sample text: cotton T-shirt with the fund logo.","uk":"Зразок тексту: бавовняна футболка з логотипом фонду."}',
 '{"cs":"<p>Ukázkový popis produktu. <strong>Zisk z prodeje jde na sbírky fondu.</strong></p>"}',
 '{"cs":"Trička","en":"T-shirts","uk":"Футболки"}',
 125000, '["/demo/team.webp","/demo/supplies.webp"]',
 '[{"size":"S","inStock":true},{"size":"M","inStock":true},{"size":"L","inStock":false},{"size":"XL","inStock":true}]', true, 'active', 1),
('ukazkovy-naramek',
 '{"cs":"Ukázkový náramek","en":"Sample bracelet","uk":"Зразковий браслет"}',
 '{"cs":"Ukázkový text: ručně pletený náramek.","en":"Sample text: hand-braided bracelet.","uk":"Зразок тексту: плетений вручну браслет."}',
 '{"cs":"<p>Ukázkový popis doplňku.</p>"}', '{"cs":"Doplňky","en":"Accessories","uk":"Аксесуари"}',
 56000, '["/demo/meadow.webp"]', '[]', true, 'active', 2),
('ukazka-vyprodano', '{"cs":"Vyprodaný produkt"}', '{"cs":"Ukázka vyprodaného produktu."}', '{}', '{"cs":"Doplňky"}',
 30000, '["/demo/rehab.webp"]', '[]', false, 'active', 3),
('ukazka-koncept', '{"cs":"Rozpracovaný produkt (skrytý)"}', '{}', '{}', '{}', 10000, '[]', '[]', true, 'draft', 4);

-- Další ukázkové produkty, aby se na úvodní stránce dal vyzkoušet karusel (pět položek skladem).
insert into products (slug, title, summary, category, price_czk, images, sizes, in_stock, status, sort) values
('ukazkova-mikina', '{"cs":"Ukázková mikina","en":"Sample hoodie","uk":"Зразкове худі"}', '{"cs":"Ukázkový text."}', '{"cs":"Mikiny","en":"Hoodies","uk":"Худі"}', 220200, '["/demo/rehab.webp"]', '[{"size":"M","inStock":true},{"size":"L","inStock":true}]', true, 'active', 5),
('ukazkova-cepice', '{"cs":"Ukázková čepice","en":"Sample beanie","uk":"Зразкова шапка"}', '{"cs":"Ukázkový text."}', '{"cs":"Čepice","en":"Beanies","uk":"Шапки"}', 65000, '["/demo/children.webp"]', '[]', true, 'active', 6),
('ukazkovy-nahrdelnik', '{"cs":"Ukázkový náhrdelník","en":"Sample necklace","uk":"Зразкове намисто"}', '{"cs":"Ukázkový text."}', '{"cs":"Náhrdelníky","en":"Necklaces","uk":"Намиста"}', 196800, '["/demo/hero.webp"]', '[]', true, 'active', 7);
