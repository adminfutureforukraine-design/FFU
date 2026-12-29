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
- Administrace: http://localhost:3000/admin
- E-maily, které by dárcům přišly: http://localhost:3000/admin/emaily

Databáze běží v paměti. Po vypnutí serveru se vše vrátí na ukázková data ze `supabase/seed.sql`.

## Co kde najdeš

| Co chceš změnit | Kde to je |
| --- | --- |
| Texty webu | `messages/cs.json`, `en.json`, `uk.json` |
| Barvy, písmo, zaoblení | začátek `src/app/globals.css` |
| Hlavička, patička, karta sbírky, formulář | `src/components/` |
| Stránky | `src/app/[locale]/` |
| Administrace | `src/app/admin/`, `src/components/admin/` |
| Databáze a pravidla přístupu | `supabase/migrations/` |
| Předvolené částky a limity | `src/lib/money.ts` |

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

## Napojení na skutečné služby

Kód je připravený, ale se skutečnými účty zatím nevyzkoušený.

1. Supabase: založit projekt, spustit `npx supabase link` a `npx supabase db push`. `seed.sql` do něj nepatří.
2. Zkopírovat `.env.example` jako `.env.local` a vyplnit klíče. Soubor nikdy neposílat do Gitu ani do chatu.
3. Správce: založit uživatele v Supabase Auth, vypnout registraci a vložit jeho ID do tabulky `admins`.
4. Stripe v testovacím režimu: webhook na `/api/stripe/webhook` s událostmi `checkout.session.completed`,
   `checkout.session.async_payment_succeeded` a `charge.refunded`.
5. Kurz eura: do tabulky `exchange_rates` vložit aktuální kurz. Bez něj web ukazuje jen koruny.

## Co ještě chybí

- vzhled od grafičky, logo a fotky
- denní stahování kurzu ČNB a noční záloha databáze (potřebují Supabase)
- převod obsahu a přesměrování adres ze starého webu
- PDF potvrzení o daru (až fond řekne, jestli a v jaké podobě ho vydává)
- galerie více fotek u sbírky
- měření návštěvnosti a hlídání chyb
- nasazení na Cloudflare
- od fondu: zásady ochrany osobních údajů, statut, IČO, kontakty, odpovědi v častých otázkách
- kontrola angličtiny a ukrajinštiny rodilým mluvčím
