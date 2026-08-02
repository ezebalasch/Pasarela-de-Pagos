import { supabase } from './supabase.js';

export function mapMpPaymentToRow(payment) {
  return {
    mp_payment_id: payment.id,
    external_reference: payment.external_reference ?? null,
    plan_id: payment.plan_id ?? payment.metadata?.plan_id ?? null,
    status: payment.status,
    status_detail: payment.status_detail ?? null,
    transaction_amount: payment.transaction_amount ?? null,
    currency_id: payment.currency_id ?? null,
    payment_method_id: payment.payment_method_id ?? null,
    description: payment.description ?? null,
    payer_email: payment.payer?.email ?? null,
    raw: payment,
    updated_at: new Date().toISOString(),
  };
}

export async function upsertPayment(payment) {
  if (!supabase) {
    console.warn('Supabase no configurado: se omite upsert del pago', payment?.id);
    return null;
  }

  const row = mapMpPaymentToRow(payment);
  // Evita pisar plan_id existente cuando el webhook no trae metadata
  if (row.plan_id == null) {
    delete row.plan_id;
  }

  const { data, error } = await supabase
    .from('payments')
    .upsert(row, { onConflict: 'mp_payment_id' })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function getPaymentByMpId(mpPaymentId) {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('mp_payment_id', mpPaymentId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}
