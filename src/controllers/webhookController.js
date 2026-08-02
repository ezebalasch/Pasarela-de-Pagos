import {
  WebhookSignatureValidator,
  InvalidWebhookSignatureError,
} from 'mercadopago';
import { paymentClient } from './paymentController.js';
import { upsertPayment } from '../db/payments.js';

export async function handleMercadoPagoWebhook(req, res) {
  const secret = process.env.MP_WEBHOOK_SECRET;

  try {
    if (secret) {
      WebhookSignatureValidator.validate({
        xSignature: req.headers['x-signature'],
        xRequestId: req.headers['x-request-id'],
        dataId: req.query['data.id'],
        secret,
        toleranceSeconds: 300,
      });
    } else {
      console.warn(
        'MP_WEBHOOK_SECRET no configurado: se acepta el webhook sin validar la firma'
      );
    }

    const type = req.body?.type || req.query?.type;
    const dataId = req.body?.data?.id || req.query['data.id'];

    if (type === 'payment' && dataId) {
      const payment = await paymentClient.get({ id: dataId });
      await upsertPayment(payment);
    }

    return res.sendStatus(200);
  } catch (error) {
    if (error instanceof InvalidWebhookSignatureError) {
      console.error('Firma de webhook inválida:', error.reason, error.requestId);
      return res.sendStatus(401);
    }

    console.error('Error al procesar webhook de Mercado Pago:', error);
    // 200 para evitar reintentos infinitos por errores de app/DB;
    // el panel de MP permite reenviar si hace falta.
    return res.sendStatus(200);
  }
}
