# Future for Ukraine – testovací verze webu

Web se sbírkami ve třech jazycích (CS, EN, UK) a dvou měnách (Kč, €), se zkušebními platbami a administrací.
Běží na tvém počítači bez účtů, klíčů a dat fondu. Částky, dárci a texty jsou vymyšlené.

## Spuštění

Potřebuješ [Node.js](https://nodejs.org) 22 LTS nebo novější. Ve složce projektu:

```bash
npm install
npm run dev
```

- Web: http://localhost:3000
- Administrace: http://localhost:3000/admin (sbírky a jejich novinky, úspěchy, údaje fondu, dary)
- E-maily, které by dárcům přišly: http://localhost:3000/admin/emaily

Databáze běží v paměti. Po vypnutí serveru se vše vrátí na ukázková data ze `supabase/seed.sql`.

## Co kde najdeš

| Co chceš změnit | Kde to je |
| --- | --- |
| Texty webu | `messages/cs.json`, `en.json`, `uk.json` |
| Barvy, písmo, zaoblení | začátek `src/app/globals.css`, pro e-maily a náhledy pro sítě `src/lib/brand.ts` |
| Logo a ikona | `public/logo.png`, `public/logo-white.png`, `src/app/icon.png`, `src/app/apple-icon.png` |
| IČO, adresa, kontakty, sociální sítě, účet, text o fondu, Donio, úvodní fotka a fotka zakladatele | v administraci, Údaje fondu |
| Úspěchy na úvodní stránce a „Co se podařilo“ | v administraci, Úspěchy |
| Novinky ke sbírce | v administraci u sbírky |
| Ilustrační fotky ukázkových sbírek | `public/demo/` |
| Hlavička, patička, karta sbírky, formulář | `src/components/` |
| Stránky | `src/app/[locale]/` |
| Administrace | `src/app/admin/`, `src/components/admin/` |
| Databáze a pravidla přístupu | `supabase/migrations/` |
| Předvolené částky a limity | `src/lib/money.ts` |
| Produkty e-shopu | v administraci, E-shop |
| Objednávky | v administraci, Objednávky |
| Cena dopravy, obchodní podmínky | v administraci, Údaje fondu → E-shop |

## Kontroly

```bash
npm run check                      # styl kódu, typy, testy databáze a plateb
npx playwright install chromium    # jen poprvé
npm run build && npm run test:e2e  # celý web v prohlížeči
```

Po nahrání na GitHub se totéž spustí samo při každém pushi do `main` a u každého pull requestu.

## Pojistky

- Demo režim se zapíná jen přes `APP_MODE=demo`. Bez něj web vyžaduje skutečnou databázi.
- Dokud není `SITE_LIVE=true`, web odmítne ostrý klíč Stripe a vyhledávače ho neindexují.
- Demo administrace je bez hesla, proto na serveru funguje jen s `DEMO_ADMIN=1`.
- QR kód pro převod v demo režimu neobsahuje platební údaje.

## Zabezpečení

- Content-Security-Policy s jednorázovým nonce: prohlížeč spustí jen skripty webu, vložený cizí skript ne.
  Dále HSTS (jen na https), zákaz vložení do rámu, Permissions-Policy, COOP a další hlavičky (`src/lib/security-headers.ts`).
- Přihlašovací cookie administrace je `httpOnly` a `SameSite=Strict`, skript ji nepřečte a cizí web ji nepošle.
- Přihlášení: 5 pokusů za 15 minut z jedné adresy a 10 na jeden účet. Účet mimo tabulku `admins` se hned odhlásí.
- Dary: limit na adresu i e-mail. IP se bere jen z hlaviček, které nastavuje proxy (`src/lib/client-ip.ts`).
  Za Cloudflare nastavte `TRUST_CLOUDFLARE=true`.
- Stripe webhook ověřuje podpis a stáří zprávy, připíše jen platbu se stejnou částkou a měnou jako dar
  a na testovacím webu nepřijme ostrou událost (a naopak).
- Fotky jdou uložit jen z vlastního úložiště Supabase (bucket `covers`).
- Databáze: zvenku jdou volat jen čtecí funkce, tabulky jsou za RLS bez pravidel, všechno ostatní dělá server.

V Supabase je potřeba ještě nastavit ručně:

1. Authentication → Sign In / Providers: vypnout „Allow new users to sign up“.
2. Authentication → Passwords: minimální délka hesla aspoň 14 znaků.
3. Project Settings → API: service_role klíč nikdy mimo server, při podezření ho přegenerovat.

## Napojení na skutečné služby

Kód je připravený, ale se skutečnými účty zatím nevyzkoušený.

1. Supabase: založit projekt, spustit `npx supabase link` a `npx supabase db push`. `seed.sql` do něj nepatří.
2. Zkopírovat `.env.example` jako `.env.local` a vyplnit klíče. Soubor nikdy neposílat do Gitu ani do chatu.
3. Správce: založit uživatele v Supabase Auth, vypnout registraci a vložit jeho ID do tabulky `admins`.
4. Stripe v testovacím režimu: webhook na `/api/stripe/webhook` s událostmi `checkout.session.completed`,
   `checkout.session.async_payment_succeeded` a `charge.refunded`.
5. Bankovní účet: vyplnit IBAN v administraci, Údaje fondu. Do té doby platí `BANK_IBAN` ze serveru. QR kód pak vyzkoušet bankovní aplikací.
6. Kurz eura: do tabulky `exchange_rates` vložit aktuální kurz. Bez něj web ukazuje jen koruny.

## E-shop

- Ceny jsou v Kč a doprava jen po Česku přes Zásilkovnu (výdejní místo nebo domů). Cenu objednávky vždy počítá
  databáze z vlastních produktů, ne z košíku v prohlížeči. Platí se kartou přes Stripe.
- Výběr výdejního místa potřebuje na serveru proměnnou `PACKETA_API_KEY` (klientská sekce Zásilkovny → API klíč).
  Bez ní web nabízí jen doručení na adresu.
- Po zaplacení přijde zákazníkovi potvrzení a fondu upozornění na e-mail z Údajů fondu.
- Zásilky se zakládají ručně v klientské sekci Zásilkovny, objednávku pak v administraci přepněte na „Odesláno“.
- Převod ze starého webu: Administrace → E-shop → „Převést produkty ze starého webu“ (jen dokud běží starý web).

## Co ještě chybí

- logo ve vektoru (SVG): teď je na webu PNG z dodaného obrázku, ostré je zhruba do dvojnásobné velikosti
- skutečné fotky aspoň 1600 px široké. Ty v `public/demo/` jsou vygenerované a ukazují se jen v testovací verzi
- fotka a příběh zakladatele v části „Kdo za fondem stojí“ (nahrává se v administraci, Údaje fondu)
- denní stahování kurzu ČNB a noční záloha databáze (potřebují Supabase)
- převod obsahu a přesměrování adres ze starého webu
- automatické zakládání zásilek přes API Zásilkovny a hlídání počtu kusů na skladě
- zásady ochrany osobních údajů musí pokrýt i e-shop (Stripe, Zásilkovna)
- PDF potvrzení o daru (až fond řekne, jestli a v jaké podobě ho vydává)
- galerie více fotek u sbírky
- měření návštěvnosti a hlídání chyb
- nasazení na Cloudflare
- od fondu: zásady ochrany osobních údajů, odpovědi v častých otázkách. Odkaz na výroční zprávy doplní v administraci
- dvoufázové přihlášení správců (TOTP přes Supabase) vynucené v administraci
- víc správců s různými právy a záznam, kdo co změnil. Teď má každý správce přístup ke všemu
- od fondu: potvrdit IČO, adresu a e-mail převzaté ze starého webu (opraví je sám v administraci)
- stránka se statutem: odkaz zatím vede na starý web a po přepnutí domény by přestal fungovat
- kontrola angličtiny a ukrajinštiny rodilým mluvčím
