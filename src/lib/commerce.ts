// Modo de venta fijado en la build por astro.config.mjs (ver commerce-mode.mjs).
declare const __COMMERCE_MODE__: 'off' | 'preview' | 'live';

export const commerceMode = __COMMERCE_MODE__;
export const commerceEnabled = commerceMode !== 'off';

/** Días de prueba gratuita; espejo de TRIAL_DAYS en src/shared/license.ts de la app. */
export const TRIAL_DAYS = 3;

export function formatPesos(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}
