# Especificación del sitio web comercial de Lex Corporativo

Versión 1.0 · 19 de octubre de 2026 · Estado: especificación para desarrollo

Este documento define qué se construye, para quién, con qué contenido, qué reglas de marca y qué integraciones necesita el sitio donde se venderá y distribuirá **Lex Corporativo Desktop**. Parte de la guía rectora del producto (`docs/identidad-branding-y-sitio-comercial.md` en el repositorio de la aplicación) y la actualiza al estado real del producto en `1.0.0-rc.17`.

El sitio vive en su propio repositorio (`Julio-Patron/Lex-Corporativo-Web`, rama `main`) y **nunca incluye binarios**: consume metadatos de release publicados por el pipeline de la aplicación.

---

## 1. Objetivo y alcance

### Objetivo

Vender licencias de Lex Corporativo Desktop y entregar un instalador auténtico y verificable, explicando con precisión qué hace el producto, cómo protege la información y qué necesita el equipo para usarlo.

### El sitio debe responder, en este orden

1. Qué es Lex Corporativo.
2. Para quién está diseñado.
3. Qué resultados permite producir.
4. Cómo protege y procesa la información.
5. Qué necesita el equipo para instalarlo.
6. Cuánto cuesta y qué incluye la licencia.
7. Cómo comprar, descargar y verificar una versión auténtica.

### Dentro del alcance

- Sitio público en español de México (`es-MX`), responsive, estático o con renderizado en servidor.
- Páginas de producto, soluciones, seguridad y privacidad, precios, compra, descarga, recursos, soporte y legales.
- Flujo de compra con pasarela de pago y entrega de licencia por correo.
- Página de descarga alimentada por un manifiesto de release.
- Portal mínimo de licencia (recuperar clave y descargas por correo), sin cuenta persistente en la fase 1.

### Fuera del alcance (fase 1)

- Cuenta de usuario con sesión, panel y equipo (ver §9, fase 3).
- Versión en inglés.
- Blog editorial.
- Versiones para macOS o Linux (el producto es sólo Windows x64).
- Validación de licencia dentro de la aplicación (depende de una decisión de producto; ver §8).

---

## 2. El producto que se vende (hechos verificados)

Todo claim del sitio se construye desde esta tabla y desde el manifiesto de release. Nada se escribe a mano si puede leerse del manifiesto.

| Hecho | Valor actual | Fuente |
| --- | --- | --- |
| Nombre | Lex Corporativo Desktop | `package.json` |
| Tipo | Aplicación de escritorio instalada (Electron 42), estación jurídica local | repositorio |
| Plataforma | Windows 10 22H2 / Windows 11, 64 bits. Instalador NSIS por usuario, sin administrador | `electron-builder.config.json` |
| Tamaño del instalador | ≈ 339 MB (355 006 471 bytes en rc.17) | manifiesto |
| Requisitos | 8 GB RAM recomendados, 1.5 GB libres en disco | guía del tester |
| Materias | Mercantil, Laboral, Comercio exterior, Aduanal, Fiscal | `src/shared/legal-contracts.ts` |
| Corpus | 16 ordenamientos federales, 7 348 disposiciones, versión `2026.07-phase4-official-federal-core` | `legal-runtime/corpus/corpus-manifest.json` |
| Ordenamientos | CCom, LGSM, LGTOC, LFT, LCE, RLCE, LA, RLA, LIGIE, RGCE, CFF, LISR, RLISR, LIVA, RLIVA, RMF 2026 | manifiesto del corpus |
| Qué funciona sin clave de IA | Buscador normativo, lector íntegro de leyes, auditoría por reglas (revisión básica), portafolio, plantillas, respaldo cifrado, exportación PDF/DOCX | código |
| Qué requiere clave propia (BYOK) | Auditoría con IA, redacción asistida, ayuda conversacional, correlación avanzada de consultas | código |
| Proveedores BYOK | Google Gemini, OpenAI, Anthropic; la clave se cifra con el cifrado del sistema operativo del usuario | `src/shared/byok-models.ts` |
| Dónde viven los datos | Equipo del usuario: bóveda SQLite cifrada (DPAPI), base LanceDB local, copia de recuperación cifrada, bitácora de trazabilidad con hashes | arquitectura |
| Qué sale del equipo | Sólo el texto enviado al proveedor de IA elegido cuando el usuario ejecuta una función con IA, y la consulta de actualizaciones si el usuario la activa | arquitectura |
| Respaldo | Archivo portátil cifrado con contraseña (scrypt + AES-256-GCM), restaurable en otro equipo | `portable-backup.ts` |
| Validación local | Cada afirmación generada debe citar fuentes del corpus o del documento; si no, se repara una vez o se bloquea | `legal-grounding.ts` |
| Actualizaciones | Apagadas por defecto; el usuario las activa (privacidad estricta las desactiva) | `byok-settings.ts` |
| Firma de código | Pendiente de certificado. Hasta entonces el instalador no está firmado y SmartScreen advierte | plan de cierre |

**Regla:** el sitio comercial no abre al público con un instalador sin firma. Antes del lanzamiento comercial debe existir certificado, huella publicada y preflight estricto en verde (ver §12).

---

## 3. Audiencias y propuesta de valor

| Audiencia | Trabajo que resuelve | Mensaje |
| --- | --- | --- |
| Direcciones jurídicas de empresa | Control de contratos, revisión documental, portafolio y trazabilidad | "Revisa contratos y lleva tus asuntos desde tu computadora." |
| Abogados corporativos / mercantil | Sociedades, títulos de crédito, contratos, actas | "Consulta, redacta y conserva con fundamentos del corpus." |
| Responsables fiscales y cumplimiento | Materialidad, deducibilidad, IVA, soporte documental, CFDI | "Prepara la operación con las disposiciones aplicables a la vista." |
| Comercio exterior y aduanas | Pedimentos, valor en aduana, regulaciones no arancelarias | "Revisa expedientes de importación con LA, RLA, RGCE y LIGIE integrados." |
| Recursos humanos y laboral | Contratos individuales, finiquitos, LFT | "Fundamenta cada cláusula en la Ley Federal del Trabajo vigente en el corpus." |
| Despachos boutique con clientes empresariales | Operación controlada, sin subir expedientes a una nube | "Tus expedientes se quedan en tu equipo; la IA sólo ve lo que tú decides enviar." |

Promesa principal: **Trabajo jurídico asistido, verificable y bajo control del equipo legal.**

Lo que el producto **no** es y el sitio no debe sugerir: un chatbot genérico, una base de datos de leyes en línea, un SaaS que exige subir expedientes, un sustituto del abogado, asesoría jurídica automática.

---

## 4. Arquitectura de información

### Navegación principal

| Sección | Objetivo |
| --- | --- |
| Producto | La estación, sus flujos (Consultar → Revisar → Redactar → Conservar y exportar) y el Portafolio |
| Soluciones | Capacidades traducidas por tipo de equipo y materia |
| Seguridad y privacidad | Arquitectura local, BYOK, cifrado, trazabilidad, límites |
| Precios | Licencias, qué incluye, soporte, BYOK como costo de terceros |
| Recursos | Documentación, preguntas frecuentes, notas de versión, corpus |
| Descargar | Compatibilidad, versión, firma, hash e instalador |

CTA persistente: **Comprar licencia** (cuando el sitio esté en venta) / **Descargar para Windows** (para quien ya tiene licencia). CTA secundario: **Ver cómo funciona**.

### Mapa de páginas

```text
/
├── /producto
│   ├── /producto/buscador-normativo
│   ├── /producto/auditar-documentos
│   ├── /producto/redactor-y-plantillas
│   └── /producto/portafolio
├── /soluciones
│   ├── /soluciones/direccion-juridica
│   ├── /soluciones/corporativo-mercantil
│   ├── /soluciones/fiscal-cumplimiento
│   ├── /soluciones/comercio-exterior-aduanas
│   ├── /soluciones/laboral
│   └── /soluciones/despachos
├── /seguridad-privacidad
├── /precios
├── /comprar                      (checkout; redirige a la pasarela)
├── /comprar/gracias              (confirmación, instrucciones, reenvío de licencia)
├── /descargar                    (manifiesto de release, hash, requisitos)
├── /licencia                     (recuperar clave y enlace de descarga por correo)
├── /recursos
│   ├── /recursos/documentacion   (guía de instalación, módulos, qué funciona sin IA, BYOK)
│   ├── /recursos/preguntas-frecuentes
│   ├── /recursos/notas-de-version
│   └── /recursos/corpus          (16 ordenamientos, versión y fecha de corte; leído del manifiesto)
├── /soporte
├── /privacidad
├── /terminos                     (términos de uso y licencia)
└── /facturacion                  (datos fiscales para CFDI; puede ser parte de /comprar)
```

No se crea `/cuenta` en la fase 1. Una cuenta decorativa añade fricción y promete lo que el producto desktop todavía no necesita.

---

## 5. Contenido por página

### 5.1 Inicio (`/`)

1. **Navegación**: logo, seis secciones, acceso a documentación, CTA.
2. **Hero**: el logotipo oficial (lockup apilado) como protagonista, sin titular publicitario. Una línea descriptiva en lenguaje cotidiano: "Consulta leyes, revisa documentos y redacta contratos desde un programa instalado en tu computadora.", con una segunda línea de público: "Para equipos legales, fiscales y de comercio exterior en México." Acción: Comprar licencia (Fase 0: Unirme a la lista de espera). La portada cabe en una pantalla y no lleva captura: las capturas reales se muestran grandes en el recorrido de «Cómo funciona». Nunca un dashboard inventado.
3. **Franja de confianza** (cuatro afirmaciones demostrables): corpus, portafolio y búsqueda locales · corpus jurídico gobernado (16 ordenamientos, cifra leída del manifiesto) · BYOK opcional y visible · trazabilidad de fuentes y ejecución.
4. **Flujo de valor** (sección «Cómo funciona»): Consultar → Revisar → Redactar → Conservar y entregar. Cada paso: captura real, resultado esperado, qué hace sin y con inteligencia artificial, y qué dato permanece en el equipo. En escritorio es un recorrido de una pantalla por paso: la ventana de la app ocupa el ancho disponible y el scroll se alinea con cada paso sin tomar el control de la rueda. En móvil, los pasos van en columna.
5. **Capacidades por resultado**: consulta normativa con fuentes · revisión documental con hallazgos · contratos y documentos desde plantillas · preparación fiscal y aduanera · portafolio local y continuidad · exportación y trazabilidad. RAG, embeddings y LanceDB se explican en Seguridad, no aquí.
6. **Soluciones por equipo**: seis tarjetas (§3).
7. **Seguridad y privacidad** (resumen con enlace): qué ocurre en el equipo, qué cambia con BYOK, qué necesita internet.
8. **Evidencia de producto**: versión, fecha, corpus, firma, hash, notas (sólo con release completa; leído del manifiesto).
9. **Precios** (resumen) y **FAQ** (privacidad, internet, corpus, BYOK, compatibilidad, actualizaciones, respaldo, alcance profesional).
10. **Cierre**: repetir compra/descarga y requisitos.

### 5.2 Producto

Una página por módulo con: para qué sirve, cómo se usa en tres pasos, qué funciona sin clave de IA y qué requiere BYOK, captura real de la ventana de la app (proporción 1400:824), límites explícitos. Textos clave que deben respetarse:

- Buscador normativo: recupera artículos del corpus local por materia; con IA conectada añade una correlación explicada; sin resultados suficientes se abstiene.
- Auditar documentos: sin clave, "revisión básica por reglas: detecta menciones y estructura; no interpreta ni valida la legalidad"; con clave, revisión con IA cuyas afirmaciones citan `FUENTE_ID` del corpus o fragmentos del documento, validadas localmente. Formatos: PDF, DOCX, XML (CFDI), TXT, Markdown, hasta 20 MB.
- Redactor y plantillas: plantillas precargadas por materia editables sin IA; generación con IA que marca `[DATO FALTANTE]` lo no proporcionado; exportación a DOCX y PDF.
- Portafolio: asuntos, documentos, revisiones y borradores cifrados en el equipo; conservación configurable (hasta que el usuario borre, 30 o 90 días); respaldo portátil cifrado con contraseña; recuperación de redacción tras un cierre.

### 5.3 Seguridad y privacidad

Diagrama validado por ingeniería (no ilustración genérica) con seis bloques: proceso principal de Electron y renderer aislado (sandbox, IPC con origen verificado, CSP) · bóveda SQLite cifrada con el cifrado del sistema operativo del usuario · base LanceDB local y fragmentos temporales cifrados y eliminados tras cada revisión · qué necesita internet (sólo IA con clave propia y actualizaciones si se activan) · qué cambia al activar BYOK (la app muestra antes de enviar qué secciones y cuántos caracteres van al proveedor) · qué borra el usuario y qué conserva el desinstalador (los datos permanecen en `%APPDATA%\Lex Corporativo` hasta que el usuario los elimina).

Incluir: proveedores BYOK y que los costos y políticas son del proveedor; cifrado del respaldo; bitácora de trazabilidad (hashes, modelo, tiempos; sin texto); política de actualizaciones; qué datos recopila el sitio web (ver §10) y que la aplicación **no** envía telemetría.

Prohibido: "100 % privado", "tus datos nunca salen de tu equipo" (falso con BYOK), "funciona completamente offline" (cierto sólo sin IA; decirlo así).

### 5.4 Precios y compra

Unidad comercial: **licencia por estación (equipo)**, no consumo de tokens. BYOK es un costo que el cliente contrata directamente con el proveedor de IA y así debe decirse.

La tabla debe diferenciar: licencia y actualizaciones incluidas (plazo) · número de instalaciones · soporte y mantenimiento · uso empresarial / multiestación · BYOK y costos de terceros · impuestos (precios en MXN con IVA desglosado; opción de pago en USD si se decide).

Propuesta de planes para decisión del responsable (los importes **no** están definidos):

| Plan | Para | Incluye |
| --- | --- | --- |
| Estación | Un profesional, un equipo | Licencia perpetua para la versión mayor comprada, 12 meses de actualizaciones, soporte por correo |
| Equipo | 3 a 10 estaciones | Lo anterior por estación, una factura, administración de licencias por correo |
| Empresa | Más de 10, requisitos de compra | Cotización, facturación anual, soporte prioritario, acuerdo de nivel de servicio |

Checkout: pasarela externa (ver §8). La página de precios enlaza a `/comprar`; `/comprar/gracias` confirma, explica que la licencia y el enlace llegan por correo, ofrece reenvío y enlaza instalación.

### 5.5 Descargar (`/descargar`)

Superficie de confianza, no un botón. Contenido mínimo, todo desde el manifiesto:

- Versión estable y fecha de publicación.
- Windows y arquitectura soportada; requisitos medidos (RAM, disco, SO).
- Tamaño del instalador.
- Estado de firma de código (editor y huella del certificado) y **SHA-256** con instrucción para verificarlo (`Get-FileHash` en PowerShell).
- Notas de versión y términos de licencia.
- Instrucciones de instalación (por usuario, sin administrador), primera apertura, desinstalación y dónde quedan los datos.
- Canal de soporte.
- Para quien ya compró: campo de correo para recibir de nuevo el enlace y la clave.

Flujo de conversión: confirmar compatibilidad → revisar licencia, privacidad y tamaño → descargar instalador firmado → comprobar hash → instalar → la primera apertura comprueba el runtime y, si falta un recurso, ofrece una acción clara sin simular capacidades.

### 5.6 Recursos

- **Documentación**: guía de instalación; qué hace cada módulo; qué funciona sin clave de IA; cómo obtener y cargar una clave de Gemini, OpenAI o Anthropic; privacidad y borrado completo; respaldo y restauración; recuperación de redacción. Base: `docs/piloto/guia-tester.md` y `datos-y-privacidad-piloto.md` del repositorio de la app, adaptados a usuario final.
- **Preguntas frecuentes**: privacidad, internet, corpus (qué leyes, versión, fecha de corte, cómo se actualiza), BYOK (costos, proveedores, qué se envía), compatibilidad, actualizaciones, respaldo, alcance profesional ("los resultados requieren revisión de un profesional y no constituyen asesoría jurídica").
- **Notas de versión**: generadas desde el manifiesto y el changelog del release.
- **Corpus**: tabla de 16 ordenamientos con materia, disposiciones y fuente oficial, leída del manifiesto del corpus; fecha de corte y versión.

### 5.7 Soporte y legales

- Soporte: formulario (correo, versión instalada, Windows, descripción) y correo directo; tiempos de respuesta por plan; qué información **no** enviar (documentos reales, claves).
- Aviso de privacidad del sitio (LFPDPPP): datos recabados al comprar, pasarela, correo transaccional, cookies; distinto del aviso de la aplicación.
- Términos de uso y licencia: alcance de la licencia por estación, actualizaciones, limitación de responsabilidad, naturaleza de apoyo del producto, BYOK y terceros, reembolsos.
- Facturación: datos fiscales para CFDI (RFC, razón social, régimen, uso de CFDI, código postal); emisión manual o vía PAC en fase 2.

---

## 6. Identidad visual y diseño

### Tokens (compartidos con la aplicación)

| Rol | Valor |
| --- | --- |
| Tinta institucional (navegación, hero, fondos premium) | `#0F172A` |
| Oro principal (marca, foco, acciones de alto valor) | `#C5A059` |
| Oro oscuro (texto dorado sobre claro, hover) | `#8E6D2B` |
| Papel (superficies de trabajo) | `#FFFFFF` |
| Fondo operativo | `#F8FAFC` |
| Texto secundario | `#576881` |
| Mercantil | `#1E3A5F` |
| Fiscal | `#1A3C34` |
| Laboral, Comercio exterior, Aduanal | tomar de `src/renderer/lib/legal-areas.ts` de la app para no divergir |

El oro es acento, nunca fondo dominante. Esquinas moderadas; evitar la estética de app de consumo o de "AI startup". Papel, tinta, oro y materia jurídica empresarial.

### Tipografía

- Editorial: **Petrona** (variable; es la que usa la app hoy para títulos) o Playfair Display si el responsable prefiere la guía original. Decidir una y mantenerla en app y web.
- Operativa: **Manrope** (variable).
- Autoalojadas con licencia OFL; no depender de Google Fonts en tiempo de ejecución.

### Logotipo e iconografía

- Isotipo: balanza geométrica dorada sobre eje vertical. Lockup con "Lex Corporativo" y leyenda "Sistema de Inteligencia Jurídica" (con acento; la imagen actual de la app lo omite y debe rehacerse).
- Antes del desarrollo: SVG del isotipo y del lockup, variantes monocromáticas y sobre fondo claro/oscuro, favicon y OpenGraph. No reconstruir el símbolo con CSS.
- Iconos lineales Lucide; sin emojis; sin fotografía de mazos, tribunales ni apretones de manos. Priorizar capturas reales de la ventana de la app, con su barra de título, recortadas a proporción 1400:824 y publicadas a 1400 × 824 y 1900 × 1118, que correspondan a la versión descargable.

### Componentes

Barra de navegación sobria y estable · hero con el lockup oficial · recorrido por pantallas con capturas reales · tarjetas con borde discreto y sombra contenida · franja de confianza · pasos del flujo · tabla de precios · bloque de descarga con hash copiable · FAQ en acordeón accesible · formulario de soporte · pie con legales, versión publicada y estado de soporte.

### Voz

Frases directas; verbos de trabajo (consultar, revisar, preparar, redactar, conservar, exportar); lenguaje cotidiano que entienda cualquier persona, sin frases publicitarias ("estación bajo tu control") ni términos de programación (corpus, BYOK, DPAPI, telemetría, trazabilidad, ordenamientos): se dice "leyes", "tu cuenta de inteligencia artificial", "protegido con tu usuario de Windows", "registro de actividad". Los términos técnicos sólo aparecen, con explicación, en el desplegable para el área de sistemas de la Ficha técnica; explicar límites sin lenguaje defensivo; no llamar "dictamen" a una salida que requiere revisión profesional; evitar "IA mágica", "sin errores", "100 % privado", "reemplaza al abogado", "resultado garantizado".

---

## 7. Integración con los releases de la aplicación

### Manifiesto de release (contrato entre app y web)

El pipeline de la aplicación publica por cada versión un JSON; el sitio lo lee en build (y opcionalmente en cliente para el hash). Esquema propuesto, compatible con `release/candidate-manifest.json` y `release/pilot-manifest.json` que ya genera la app:

```json
{
  "schemaVersion": 1,
  "channel": "stable",
  "version": "1.0.0",
  "publishedAt": "2026-11-15T00:00:00Z",
  "sourceSha": "…",
  "installer": {
    "fileName": "Lex-Corporativo-Setup-1.0.0.exe",
    "url": "https://descargas.lexcorporativo.mx/1.0.0/Lex-Corporativo-Setup-1.0.0.exe",
    "bytes": 355006471,
    "sha256": "…",
    "signed": true,
    "signer": "Nombre del editor",
    "thumbprint": "…"
  },
  "requirements": { "os": "Windows 10 22H2 / 11", "arch": "x64", "ramGb": 8, "diskGb": 1.5, "admin": false },
  "corpus": { "version": "2026.07-phase4-official-federal-core", "laws": 16, "provisions": 7348, "cutoffDate": "2026-07-31", "manifestSha256": "…" },
  "byokProviders": ["gemini", "openai", "anthropic"],
  "releaseNotesUrl": "https://lexcorporativo.mx/recursos/notas-de-version#1-0-0",
  "supportStatus": "supported"
}
```

Reglas:

- El sitio **falla el build** si el manifiesto no valida contra el esquema, si `signed` es `false` en el canal estable o si el hash no tiene 64 hex.
- Los binarios se sirven desde almacenamiento de artefactos con URL versionada (CDN, bucket o GitHub Releases en etapa temprana), nunca desde el repositorio web.
- Las cifras del corpus, versión, tamaño y hash se renderizan desde el manifiesto; prohibido escribirlas a mano.
- `latest.yml` de electron-updater sigue siendo el feed de la aplicación; el sitio no lo sustituye.

### Flujo de publicación

1. `release.yml` de la app produce el candidato firmado y `publish.yml` lo publica (ya existen).
2. Un paso adicional escribe `releases/<version>.json` y `releases/latest.json` en el almacenamiento de artefactos.
3. El sitio se reconstruye (webhook o programación) y `/descargar`, `/recursos/notas-de-version` y la franja de evidencia se actualizan solas.

---

## 8. Compra, licencias y entrega

### Pasarela

Stripe Checkout (tarjeta, y en México OXXO/SPEI si se habilitan) con productos y precios definidos en Stripe, webhook de confirmación y correo transaccional. Alternativas aceptables: Mercado Pago o Conekta si el responsable prefiere pasarela local; la arquitectura no cambia.

### Flujo

1. `/precios` → elegir plan y número de estaciones → `/comprar` crea la sesión de pago con datos de facturación (RFC opcional en fase 1, obligatorio para CFDI).
2. Pago confirmado por webhook → se genera la **clave de licencia** y el registro de compra (correo, plan, estaciones, fecha, versión mayor cubierta, vencimiento de actualizaciones).
3. Correo transaccional con: clave, enlace a `/descargar`, hash de la versión vigente, guía de instalación, términos.
4. `/comprar/gracias` muestra lo mismo y permite reenviar el correo.
5. `/licencia`: introducir el correo de compra → se reenvía la clave y el enlace (sin sesión). Límite de reenvíos por hora.

### Clave de licencia

Formato propuesto: carga útil firmada con Ed25519 (`LEX1.<base64url(payload)>.<base64url(firma)>`) donde el payload incluye identificador de compra, plan, estaciones, versión mayor, fecha de vencimiento de actualizaciones y correo con hash. Verificable **sin conexión** por la aplicación con la clave pública embebida, lo que permite activar la licencia en la app sin servidor en la fase 2.

### Lo que depende de una decisión de producto

- Hoy la aplicación **no valida licencias**. Hasta que exista esa función, la licencia es un derecho contractual (clave + factura + soporte), no un candado técnico. La fase 1 del sitio puede vender así; debe decirse en términos.
- La app ya registra el protocolo `lexcorp://auth/callback`, que puede reutilizarse para activar la licencia desde el navegador en la fase 2.
- Reembolsos: proponer 14 días si no se activó más de una estación; lo fija el responsable.

### Facturación (México)

Recabar datos fiscales en el checkout; emitir CFDI 4.0. Fase 1: emisión manual por el responsable con los datos del pedido; fase 2: PAC integrado. Precios en MXN con IVA desglosado.

---

## 9. Fases de entrega

| Fase | Contenido | Criterio para pasar a la siguiente |
| --- | --- | --- |
| **0. Lista de espera** (puede abrir ya) | Una página: propuesta, seis capacidades, captura real, formulario de correo, aviso de privacidad. Sin precios ni descarga pública | Dominio, identidad vectorial, captura aprobada |
| **1. Venta y descarga** | Sitio completo (§4), compra con pasarela, licencia por correo, página de descarga desde manifiesto, soporte, legales, CFDI manual | Instalador firmado, preflight estricto en verde, piloto cerrado, precios y términos aprobados |
| **2. Activación y actualizaciones** | Validación de licencia en la app (Ed25519), activación vía `lexcorp://`, notas de versión automáticas, PAC para CFDI, métricas de conversión | Función de licencia probada en la app; canal de actualizaciones estable |
| **3. Cuentas y equipos** | `/cuenta` con sesión, administración de estaciones, renovaciones, descargas históricas | Volumen de clientes que lo justifique |

---

## 10. Requisitos no funcionales

| Área | Requisito |
| --- | --- |
| Rendimiento | LCP < 2.5 s en 4G, CLS < 0.1, peso de inicio < 1 MB sin contar el video; imágenes en AVIF/WebP con tamaños responsivos; fuentes con `font-display: swap` y subconjunto latino |
| Accesibilidad | WCAG 2.2 AA: contraste, foco visible, navegación por teclado, acordeones y formularios etiquetados, texto alternativo real en capturas, sin texto menor a 12 px en información crítica |
| SEO | Metadatos por página, OpenGraph con el lockup, `sitemap.xml`, `robots.txt`, datos estructurados `SoftwareApplication` y `Product`/`Offer`, URLs en español sin acentos, canonical |
| Privacidad del sitio | Sin rastreadores publicitarios; analítica sin cookies o con consentimiento explícito (p. ej. Plausible o Umami); aviso de privacidad conforme a la LFPDPPP; el formulario de soporte no acepta adjuntos en fase 1 |
| Seguridad | HTTPS con HSTS; CSP estricta; sin inyección de scripts de terceros fuera de la pasarela; webhooks verificados por firma; claves de la pasarela sólo en servidor; límites de tasa en `/licencia` y soporte |
| Disponibilidad | Estático o SSR con CDN; la descarga no depende del servidor del sitio (URL del artefacto) |
| Contenido | Todo en `es-MX`; cifras del producto desde el manifiesto; capturas de la versión descargable |

### Stack recomendado

- **Framework**: Astro (contenido estático con islas) o Next.js (si se prefiere SSR y rutas de API en el mismo proyecto). Ambos permiten leer el manifiesto en build.
- **Estilos**: Tailwind con los mismos tokens que la app (archivo de tokens compartido o copiado con versión).
- **Hospedaje**: Vercel o Cloudflare Pages; funciones serverless para webhook de pago, reenvío de licencia y formulario de soporte.
- **Pagos**: Stripe Checkout + webhooks. **Correo**: Resend, Postmark o SES con plantillas en español.
- **Almacenamiento de artefactos**: bucket con CDN (Cloudflare R2, S3) o GitHub Releases en etapa temprana.
- **Datos de licencias**: tabla mínima (compra, correo con hash, clave, plan, estaciones, fechas) en Postgres gestionado o KV; sin datos de tarjeta (los retiene la pasarela).
- **CI**: lint, pruebas de enlaces, validación del manifiesto contra el esquema, Lighthouse con presupuesto, despliegue por rama.

---

## 11. Activos y contenidos necesarios antes de desarrollar

- Logo SVG (isotipo y lockup), variantes monocromáticas, favicon, OpenGraph; leyenda con acento.
- Fuentes autoalojadas con licencia.
- Capturas de la ventana de la app en proporción 1400:824 (se publican a 1400 × 824 y 1900 × 1118) de: Buscador con resultados y fuentes, Auditar con hallazgos y citas, Redactor con plantilla y exportación, Portafolio con asuntos, Configuración → Datos y privacidad. Deben corresponder a la versión descargable.
- Video o secuencia de 30–60 s: consulta → revisión → redacción → exportación.
- Diagrama de privacidad validado por ingeniería (base: `docs/piloto/datos-y-privacidad-piloto.md` y `docs/auditorias/seguridad-2026-10-19.md`).
- Requisitos de sistema medidos (base: auditoría de rendimiento y smoke test del piloto).
- Manifiesto de release firmado, hash y notas de versión.
- Tabla comercial con importes, términos de licencia, política de reembolso, aviso de privacidad del sitio, datos del emisor de CFDI.
- Textos finales de FAQ y documentación de usuario.

---

## 12. Criterios de aceptación

El sitio puede **abrir en fase 1 (venta)** sólo cuando se cumplan todos:

1. Identidad vectorial final aplicada; sin aproximaciones del símbolo.
2. Capturas reales aprobadas y correspondientes a la versión descargable.
3. Precios, planes, términos de licencia, reembolsos y aviso de privacidad aprobados por el responsable.
4. Instalador **firmado**, probado en equipo limpio, con manifiesto de release verificable; `/descargar` muestra firma y hash leídos del manifiesto.
5. Compra de prueba de extremo a extremo: pago → webhook → clave → correo → descarga → hash coincide; reenvío desde `/licencia`.
6. Página de seguridad revisada contra el comportamiento real del producto (frontera IPC, CSP, cifrado, BYOK, actualizaciones, desinstalación).
7. Lighthouse ≥ 90 en rendimiento, accesibilidad, buenas prácticas y SEO en inicio, producto, precios y descarga.
8. Pruebas de enlaces sin rotos; validación del manifiesto en CI; formulario de soporte y correo transaccional probados.
9. Ningún claim prohibido (§6 Voz, §5.3) en el contenido publicado; revisión de textos contra la guía de marca.
10. Flujo de soporte, actualización y retirada de una versión documentado.

Hasta entonces, la versión correcta del sitio es la **fase 0: lista de espera**, no una promesa de disponibilidad general.

---

## 13. Decisiones pendientes del responsable

| # | Decisión | Propuesta por defecto |
| --- | --- | --- |
| W1 | Dominio y correo transaccional | `lexcorporativo.mx`; `hola@` y `soporte@` |
| W2 | Pasarela de pago | Stripe Checkout; añadir OXXO/SPEI si el público lo requiere |
| W3 | Planes e importes (MXN, IVA desglosado) | Tabla de §5.4 con importes por definir |
| W4 | Política de reembolso y plazo de actualizaciones incluidas | 14 días; 12 meses de actualizaciones |
| W5 | Tipografía editorial definitiva (Petrona vs Playfair Display) | Petrona (ya en la app) |
| W6 | Framework y hospedaje | Astro + Vercel |
| W7 | Almacenamiento de artefactos | Bucket con CDN; GitHub Releases mientras dure la etapa temprana |
| W8 | Analítica | Sin cookies (Plausible) o ninguna |
| W9 | Emisión de CFDI | Manual en fase 1; PAC en fase 2 |
| W10 | Validación de licencia en la aplicación (fase 2) | Clave Ed25519 verificable sin conexión; activación vía `lexcorp://auth` |
| W11 | Nombre del repositorio y rama de trabajo | `Julio-Patron/Lex-Corporativo-Web`, `main` (definido) |

---

## 14. Referencias en el repositorio de la aplicación

- `docs/identidad-branding-y-sitio-comercial.md`: guía rectora de marca y arquitectura del sitio (base de esta especificación).
- `docs/plan-cierre-desarrollo-y-piloto.md`: estado del producto, gates y decisiones.
- `docs/piloto/guia-tester.md`, `docs/piloto/datos-y-privacidad-piloto.md`: base de la documentación de usuario y de la página de privacidad.
- `docs/auditorias/seguridad-2026-10-19.md`, `docs/auditorias/rendimiento-2026-10-19.md`: hechos verificables para Seguridad y requisitos.
- `scripts/release-artifacts.mjs`, `scripts/pilot-artifacts.mjs`: formato de los manifiestos que ya genera el pipeline.
- `legal-runtime/corpus/corpus-manifest.json`: inventario canónico del corpus para `/recursos/corpus`.
- `src/shared/byok-models.ts`, `src/shared/legal-contracts.ts`, `src/renderer/lib/legal-areas.ts`: proveedores, materias y colores por materia.
