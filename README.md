# Checkout de dominio — Grupo Balder + Mercado Pago

Pasarela para cobrar el dominio **grupobalder.com** con planes (anual / bianual / 5 años / 10 años), **Payment Brick** embebido, persistencia en **Supabase** y comprobante post-pago.

## Flujo de pantallas

1. `/renovacion/grupobalder/` — selección de plan  
2. `/renovacion/grupobalder/checkout.html?plan=bianual` — Payment Brick  
3. `/renovacion/grupobalder/comprobante.html?id=PAYMENT_ID` — recibo  

`/` redirige a `/renovacion/grupobalder/`.

Detalle completo: [`FLUJO.md`](FLUJO.md)

## 1. Instalar

```bash
npm install
```

## 2. Configurar credenciales

```bash
cp env.example .env
```

Completá:

- `MP_ACCESS_TOKEN`, `MP_PUBLIC_KEY`
- `MP_WEBHOOK_SECRET`
- `APP_BASE_URL` (HTTPS público → `notification_url`)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- `DOMAIN_ANNUAL_PRICE`: precio base anual en ARS. Los planes calculan `anual × años − descuento`.
  - Debug: `100`
  - Producción: `93800`

Los descuentos viven en [`src/catalog/plans.js`](src/catalog/plans.js); el monto base sale del `.env`.

### Migraciones Supabase

En el SQL Editor ejecutá, en orden:

1. `supabase/migrations/001_payments.sql`
2. `supabase/migrations/002_external_reference.sql`
3. `supabase/migrations/003_plan_id.sql`

## 3. Correr

```bash
npm start
```

Abrí http://localhost:3000/renovacion/grupobalder/

## 4. Planes

Base anual: variable `DOMAIN_ANNUAL_PRICE` en `.env` (default `93800`).

| Plan | Cálculo |
|---|---|
| Anual | base |
| Bianual | base × 2 − 5% |
| 5 años | base × 5 − 10% |
| 10 años | base × 10 − 20% |

## 5. Webhooks

URL: `{APP_BASE_URL}/renovacion/grupobalder/webhooks/mercadopago` — evento **Pagos**.

## 6. Probar (credenciales TEST)

| Marca | Número | CVV | Vencimiento |
|---|---|---|---|
| Mastercard | 5031 7557 3453 0604 | 123 | 11/30 |
| Visa | 4509 9535 6623 3704 | 123 | 11/30 |

Titular `APRO` / `OTHE` / `CONT`. DNI ej. `12345678`.

## Endpoints

- `GET /renovacion/grupobalder/config` / `?plan=bianual`
- `POST /renovacion/grupobalder/process_payment`
- `GET /renovacion/grupobalder/payments/:id`
- `POST /renovacion/grupobalder/webhooks/mercadopago`
