-- Tabla de pagos (Mercado Pago Payment Brick + webhooks)
create table if not exists public.payments (
  mp_payment_id bigint primary key,
  external_reference text,
  plan_id text,
  status text not null,
  status_detail text,
  transaction_amount numeric,
  currency_id text,
  payment_method_id text,
  description text,
  payer_email text,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_status_idx on public.payments (status);
create index if not exists payments_created_at_idx on public.payments (created_at desc);

alter table public.payments enable row level security;

-- Solo el backend (service_role) escribe/lee; no hay políticas para anon.
