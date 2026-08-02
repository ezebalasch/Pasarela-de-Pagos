import { Router } from 'express';
import {
  getConfig,
  processPayment,
  getPayment,
} from '../controllers/paymentController.js';

const router = Router();

router.get('/config', getConfig);
router.post('/process_payment', processPayment);
router.get('/payments/:id', getPayment);

export default router;
