# Flujo completo de la aplicación

Pasarela de pagos de **Grupo Balder** para el dominio **grupobalder.com**, con **Mercado Pago Payment Brick**, backend **Express** y persistencia en **Supabase**.

---

## 1. Qué hace la app

1. El usuario elige un **plan de pago** (anual, bianual, 5 o 10 años).
2. Continúa al **checkout** con Payment Brick (tarjeta en el sitio).
3. Si el pago es **aprobado**, ve un **comprobante** con opción de cerrar la ventana.

El monto lo fija el servidor según el `plan_id`. Los datos de tarjeta se tokenizan en el navegador y nunca llegan a Express.

| Pieza | Rol |
|---|---|
| `public/index.html` | Selección de plan |
| `public/checkout.html` | Payment Brick |
| `public/comprobante.html` | Recibo post-pago |
| `server.js` + `src/` | API Express |
| `src/catalog/plans.js` | Catálogo y precios |
| Mercado Pago | Tokenización, cobro, webhooks |
| Supabase | Tabla `payments` |

---

## 2. Arquitectura

```mermaid
flowchart LR
  Buyer[Comprador]
  Sel[index.html]
  Chk[checkout.html]
  Rec[comprobante.html]
  API[Express API]
  MP[Mercado Pago]
  SB[(Supabase)]

  Buyer --> Sel
  Sel -->|elige plan| Chk
  Chk -->|GET /config?plan| API
  Chk -->|token| MP
  Chk -->|POST /process_payment| API
  API -->|Payment.create| MP
  API -->|upsert| SB
  Chk -->|approved| Rec
  Rec -->|GET /payments/id| API
  MP -->|webhook| API
  API -->|upsert| SB
```

---

## 3. Estructura del código

```
server.js
public/
  index.html                 # Selector de planes
  checkout.html              # Brick + cobro
  comprobante.html           # Recibo
src/
  catalog/plans.js           # Precios y metadatos de planes
  routes/paymentRoutes.js    # /config, /process_payment, /payments/:id
  routes/webhookRoutes.js
  controllers/paymentController.js
  controllers/webhookController.js
  db/supabase.js
  db/payments.js
supabase/migrations/
  001_payments.sql
  002_external_reference.sql
  003_plan_id.sql
```

---

## 4. Planes (servidor)

Base anual: **`DOMAIN_ANNUAL_PRICE`** en `.env` (default 93800 ARS).

| ID | Período | Descuento | Fórmula |
|---|---|---|---|
| `anual` | 1 año | 0% | base |
| `bianual` | 2 años | 5% | base × 2 × 0,95 |
| `quinquenal` | 5 años | 10% | base × 5 × 0,90 |
| `decenal` | 10 años | 20% | base × 10 × 0,80 |

---

## 5. Flujo paso a paso

### A — Selección (`/`)

1. `GET /renovacion/grupobalder/config` trae producto + lista de planes.
2. El usuario elige una opción (descuentos y precios tachados en UI).
3. CTA → `/renovacion/grupobalder/checkout.html?plan=<id>`.

### B — Checkout (`/renovacion/grupobalder/checkout.html`)

1. `GET /renovacion/grupobalder/config?plan=<id>` valida el plan y devuelve `finalPrice` + `publicKey`.
2. Se monta el Payment Brick con ese monto.
3. `POST /renovacion/grupobalder/process_payment` envía `plan_id` + `formData` del Brick.
4. El backend cobra `plan.finalPrice`, setea `external_reference`, `notification_url`, descripción del ítem, y guarda en Supabase con `plan_id`.
5. Si `approved` → redirect a `/renovacion/grupobalder/comprobante.html?id=<payment_id>`.
6. Pendiente/rechazado → mensaje en la misma pantalla.

### C — Comprobante (`/renovacion/grupobalder/comprobante.html`)

1. `GET /renovacion/grupobalder/payments/:id` (Supabase, con fallback a API MP).
2. Muestra dominio, plan, monto, estado, IDs, email, fecha.
3. Botón **Cerrar ventana** (`window.close()`); si el browser lo bloquea, hint + link al inicio.

### D — Webhook

`POST /renovacion/grupobalder/webhooks/mercadopago` valida firma (si hay secret), obtiene el pago y hace upsert (incluye actualizaciones de estado posteriores).

---

## 6. Endpoints

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/renovacion/grupobalder/config` | Planes + producto |
| `GET` | `/renovacion/grupobalder/config?plan=bianual` | Plan resuelto + public key |
| `POST` | `/renovacion/grupobalder/process_payment` | Crear pago (`plan_id` obligatorio) |
| `GET` | `/renovacion/grupobalder/payments/:id` | Datos para el comprobante |
| `POST` | `/renovacion/grupobalder/webhooks/mercadopago` | Notificaciones MP |

---

## 7. Tabla `payments`

Además de status/monto/email/`raw`:

- `external_reference` — UUID interno
- `plan_id` — `anual` \| `bianual` \| `quinquenal` \| `decenal`
- `mp_payment_id` — ID de Mercado Pago

---

## 8. Seguridad

- Montos solo desde `src/catalog/plans.js`.
- `plan_id` inválido → HTTP 400.
- Access Token y service_role solo en servidor.
- Tarjeta tokenizada en el navegador.
- Webhooks firmados con `MP_WEBHOOK_SECRET` cuando está configurado.
