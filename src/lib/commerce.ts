// Modo de venta fijado en la build por astro.config.mjs (ver commerce-mode.mjs).
declare const __COMMERCE_MODE__: 'off' | 'preview' | 'live';

export const commerceMode: 'off' | 'preview' | 'live' =
  typeof __COMMERCE_MODE__ !== 'undefined' ? __COMMERCE_MODE__ : 'off';
export const commerceEnabled = commerceMode !== 'off';

/** Días de prueba gratuita; espejo de TRIAL_DAYS en src/shared/license.ts de la app. */
export const TRIAL_DAYS = 7;

/** Vigencia de la licencia anual en días naturales y equipos autorizados por licencia. */
export const LICENSE_DURATION_DAYS = 365;
export const DEVICES_PER_LICENSE = 2;

/**
 * Precio de lanzamiento que muestra el sitio, en pesos con IVA incluido. La build de Vercel comprueba que Stripe
 * cobra exactamente este importe (verifyLicensePrice); cambiarlo implica cambiar también el precio en Stripe.
 */
export const LAUNCH_PRICE_MXN = 1490;

/** Precio regular de referencia en pesos mexicanos; se muestra tachado mientras sea mayor que el de lanzamiento. */
export const REGULAR_PRICE_MXN = 4900;

/** Identificador y enlace oficial de Lex Corporativo en Microsoft Store. */
export const MS_STORE_ID = '9N0W0XBGQ37L';
export const MS_STORE_URL = `https://apps.microsoft.com/detail/${MS_STORE_ID}`;

/** Nombre de familia del paquete en Windows y carpeta donde el paquete guarda los datos del usuario. */
export const MS_STORE_PFN = 'Julio-Patrn.LexCorporativo_3xysbhv0k8yfa';
export const APP_DATA_DIR = `%LOCALAPPDATA%\\Packages\\${MS_STORE_PFN}\\LocalCache\\Roaming\\Lex Corporativo`;

export function formatPesos(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}
