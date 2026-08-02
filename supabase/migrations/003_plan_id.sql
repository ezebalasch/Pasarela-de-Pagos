-- Plan elegido por el comprador (anual, bianual, quinquenal, decenal)
alter table public.payments
  add column if not exists plan_id text;

create index if not exists payments_plan_id_idx on public.payments (plan_id);
