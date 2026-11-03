// Pruebas con la configuración de Astro: permite importar páginas .astro y renderizarlas con el Container API.
import { getViteConfig } from 'astro/config';

export default getViteConfig({ test: { environment: 'node' } } as never);
