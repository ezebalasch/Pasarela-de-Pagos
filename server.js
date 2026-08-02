import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import paymentRoutes from './src/routes/paymentRoutes.js';
import webhookRoutes from './src/routes/webhookRoutes.js';
import { APP_BASE_PATH } from './src/config/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const {
  MP_ACCESS_TOKEN,
  MP_PUBLIC_KEY,
  PORT = 3000,
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
} = process.env;

if (!MP_ACCESS_TOKEN || !MP_PUBLIC_KEY) {
  console.warn(
    '\n⚠️  Faltan credenciales. Copiá env.example a .env y completá MP_ACCESS_TOKEN y MP_PUBLIC_KEY.\n'
  );
}

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.warn(
    '\n⚠️  Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY. Los pagos no se persistirán.\n'
  );
}

const app = express();
app.use(express.json());

app.get('/', (_req, res) => {
  res.redirect(`${APP_BASE_PATH}/`);
});

app.use(APP_BASE_PATH, express.static(path.join(__dirname, 'public')));
app.use(APP_BASE_PATH, paymentRoutes);
app.use(`${APP_BASE_PATH}/webhooks`, webhookRoutes);

app.listen(PORT, () => {
  console.log(`✅ Servidor en http://localhost:${PORT}${APP_BASE_PATH}/`);
});
