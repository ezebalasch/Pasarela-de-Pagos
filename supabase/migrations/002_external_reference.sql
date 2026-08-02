-- Correlación entre id interno (external_reference) y payment_id de Mercado Pago
alter table public.payments
  add column if not exists external_reference text;

create unique index if not exists payments_external_reference_uidx
  on public.payments (external_reference)
  where external_reference is not null;
