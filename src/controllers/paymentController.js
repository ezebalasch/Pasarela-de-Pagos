import { MercadoPagoConfig, Payment } from 'mercadopago';
import { v4 as uuidv4 } from 'uuid';
import { upsertPayment, getPaymentByMpId } from '../db/payments.js';
import { getDomainProduct, getPlanById, listPlans } from '../catalog/plans.js';
import { APP_BASE_PATH } from '../config/paths.js';

const {
  MP_ACCESS_TOKEN,
  MP_PUBLIC_KEY,
  APP_BASE_URL,
  MP_NOTIFICATION_URL,
  MP_STATEMENT_DESCRIPTOR = 'GRUPOBALDER',
} = process.env;

function resolveNotificationUrl() {
  if (MP_NOTIFICATION_URL) return MP_NOTIFICATION_URL;
  if (!APP_BASE_URL) return null;
  return `${APP_BASE_URL.replace(/\/$/, '')}${APP_BASE_PATH}/webhooks/mercadopago`;
}

/** Descriptor en el resumen de tarjeta (MP suele limitar a ~13 caracteres). */
function resolveStatementDescriptor() {
  const raw = String(MP_STATEMENT_DESCRIPTOR || 'GRUPOBALDER')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .toUpperCase();
  return (raw || 'GRUPOBALDER').slice(0, 13);
}

const client = new MercadoPagoConfig({
  accessToken: MP_ACCESS_TOKEN,
  options: { timeout: 5000 },
});

export const paymentClient = new Payment(client);

export function getConfig(req, res) {
  const planId = req.query.plan;
  const plans = listPlans();
  const selected = planId ? getPlanById(String(planId)) : null;

  if (planId && !selected) {
    return res.status(400).json({ error: 'Plan inválido', plan_id: planId });
  }

  res.json({
    publicKey: MP_PUBLIC_KEY,
    product: getDomainProduct(),
    plans,
    plan: selected,
  });
}

export async function processPayment(req, res) {
  try {
    const { plan_id: planId, ...formData } = req.body;
    const plan = getPlanById(planId);

    if (!plan) {
      return res.status(400).json({ error: 'Plan inválido o faltante', plan_id: planId });
    }

    const externalReference = uuidv4();
    const amount = plan.finalPrice;
    const notificationUrl = resolveNotificationUrl();
    const product = getDomainProduct();

    if (!notificationUrl) {
      console.warn(
        'APP_BASE_URL o MP_NOTIFICATION_URL no configurado: el pago se crea sin notification_url'
      );
    }

    const paymentData = {
      transaction_amount: amount,
      token: formData.token,
      description: plan.description,
      statement_descriptor: resolveStatementDescriptor(),
      external_reference: externalReference,
      installments: Number(formData.installments) || 1,
      payment_method_id: formData.payment_method_id,
      issuer_id: formData.issuer_id,
      payer: {
        email: formData.payer?.email,
        identification: {
          type: formData.payer?.identification?.type,
          number: formData.payer?.identification?.number,
        },
      },
      additional_info: {
        items: [
          {
            id: plan.id,
            title: product.title,
            description: plan.description,
            quantity: 1,
            unit_price: amount,
            category_id: 'services',
          },
        ],
      },
      metadata: {
        plan_id: plan.id,
        domain: product.domain,
        years: plan.years,
      },
    };

    if (notificationUrl) {
      paymentData.notification_url = notificationUrl;
    }

    const result = await paymentClient.create({
      body: paymentData,
      requestOptions: { idempotencyKey: uuidv4() },
    });

    try {
      await upsertPayment({
        ...result,
        external_reference: result.external_reference || externalReference,
        plan_id: plan.id,
      });
    } catch (dbError) {
      console.error('Pago creado en MP pero falló el guardado en Supabase:', dbError);
    }

    res.json({
      id: result.id,
      status: result.status,
      status_detail: result.status_detail,
      external_reference: result.external_reference || externalReference,
      plan_id: plan.id,
    });
  } catch (error) {
    console.error('Error al procesar el pago:', error);
    const detail =
      error?.message ||
      error?.cause?.[0]?.description ||
      error?.cause?.[0]?.code ||
      'No se pudo procesar el pago';
    res.status(500).json({
      error: 'No se pudo procesar el pago',
      detail,
      code: error?.code,
    });
  }
}

export async function getPayment(req, res) {
  try {
    const { id } = req.params;
    let row = await getPaymentByMpId(id);

    if (!row) {
      const payment = await paymentClient.get({ id });
      try {
        row = await upsertPayment({
          ...payment,
          plan_id: payment.metadata?.plan_id ?? null,
        });
      } catch {
        row = {
          mp_payment_id: payment.id,
          external_reference: payment.external_reference,
          status: payment.status,
          status_detail: payment.status_detail,
          transaction_amount: payment.transaction_amount,
          currency_id: payment.currency_id,
          payment_method_id: payment.payment_method_id,
          description: payment.description,
          payer_email: payment.payer?.email,
          plan_id: payment.metadata?.plan_id ?? null,
          created_at: payment.date_created,
          updated_at: payment.date_last_updated,
        };
      }
    }

    const plan = row.plan_id ? getPlanById(row.plan_id) : null;
    const product = getDomainProduct();

    res.json({
      id: row.mp_payment_id,
      status: row.status,
      status_detail: row.status_detail,
      transaction_amount: row.transaction_amount,
      currency_id: row.currency_id || product.currency,
      payment_method_id: row.payment_method_id,
      description: row.description,
      payer_email: row.payer_email,
      external_reference: row.external_reference,
      plan_id: row.plan_id,
      plan,
      product,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  } catch (error) {
    console.error('Error al obtener el pago:', error);
    res.status(404).json({ error: 'Pago no encontrado' });
  }
}
