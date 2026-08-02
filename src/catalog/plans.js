const DOMAIN = 'https://grupobalder.com/';
const DOMAIN_LABEL = 'grupobalder.com';
const CURRENCY = 'ARS';
const DEFAULT_ANNUAL_PRICE = 93800;
const DEFAULT_EXPIRES_AT = '2026-08-16';

function resolveAnnualPrice() {
  const raw = process.env.DOMAIN_ANNUAL_PRICE;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    if (raw) {
      console.warn(
        `DOMAIN_ANNUAL_PRICE inválido ("${raw}"). Se usa el default ${DEFAULT_ANNUAL_PRICE}.`
      );
    }
    return DEFAULT_ANNUAL_PRICE;
  }
  return value;
}

function resolveExpiresAt() {
  const raw = (process.env.DOMAIN_EXPIRES_AT || DEFAULT_EXPIRES_AT).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) {
    console.warn(`DOMAIN_EXPIRES_AT inválido ("${raw}"). Se usa ${DEFAULT_EXPIRES_AT}.`);
    return DEFAULT_EXPIRES_AT;
  }
  return raw;
}

/** Días calendario restantes hasta la fecha de vencimiento (YYYY-MM-DD). */
export function daysUntilExpiry(expiresAt = resolveExpiresAt(), now = new Date()) {
  const [y, m, d] = expiresAt.split('-').map(Number);
  const end = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = end.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatExpiryLabelEs(expiresAt = resolveExpiresAt()) {
  const [y, m, d] = expiresAt.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function buildPlan(annualPrice, { id, label, years, discountPercent }) {
  const listPrice = annualPrice * years;
  const finalPrice = Math.round(listPrice * (1 - discountPercent / 100));
  const savings = listPrice - finalPrice;

  return {
    id,
    label,
    years,
    discountPercent,
    listPrice,
    finalPrice,
    savings,
    currency: CURRENCY,
    description: `Dominio ${DOMAIN_LABEL} — ${label}`,
  };
}

const PLAN_DEFS = [
  { id: 'anual', label: 'Pago anual', years: 1, discountPercent: 0 },
  { id: 'bianual', label: 'Pago bianual', years: 2, discountPercent: 5 },
  { id: 'quinquenal', label: 'Pago por 5 años', years: 5, discountPercent: 10 },
  { id: 'decenal', label: 'Pago por 10 años', years: 10, discountPercent: 20 },
];

function buildCatalog() {
  const annualPrice = resolveAnnualPrice();
  const expiresAt = resolveExpiresAt();
  const daysRemaining = daysUntilExpiry(expiresAt);

  return {
    product: {
      domain: DOMAIN,
      domainLabel: DOMAIN_LABEL,
      title: `Pago de dominio ${DOMAIN_LABEL}`,
      annualPrice,
      currency: CURRENCY,
      expiresAt,
      expiresAtLabel: formatExpiryLabelEs(expiresAt),
      daysRemaining,
    },
    plans: PLAN_DEFS.map((def) => buildPlan(annualPrice, def)),
  };
}

export function getDomainProduct() {
  return buildCatalog().product;
}

export function listPlans() {
  return buildCatalog().plans;
}

export function getPlanById(planId) {
  return listPlans().find((plan) => plan.id === planId) || null;
}

/** Compat: preferí getDomainProduct() */
export const DOMAIN_PRODUCT = {
  get domain() {
    return getDomainProduct().domain;
  },
  get domainLabel() {
    return getDomainProduct().domainLabel;
  },
  get title() {
    return getDomainProduct().title;
  },
  get annualPrice() {
    return getDomainProduct().annualPrice;
  },
  get currency() {
    return getDomainProduct().currency;
  },
};
