# Cosmet — tienda online

Rediseño de [cosmet.com.bo](https://www.cosmet.com.bo) como sitio + e‑commerce, con la UX/estética de Apple (negro y blanco), animaciones GSAP ScrollTrigger + Lenis, tarjetas 3D y un concierge de belleza con IA.

## Stack
- Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4
- GSAP + ScrollTrigger, Lenis (smooth scroll)
- Zustand (bolsa de compras persistente)
- Anthropic SDK — Concierge Cosmet (Claude Haiku 5.5 con herramientas de búsqueda en el catálogo, con tope de uso)

## Contenido (100 % real, nada generado)
- `src/data/products.json` — 2.914 productos (el catálogo completo) extraídos de cosmet.com.bo: nombre, marca, precio, descuentos, descripción oficial, tamaños/tonos con precios, galería de imágenes y categorías.
- `src/data/faq.json` — preguntas frecuentes de /ayuda (envíos, pagos, cuotas, devoluciones…).
- `src/lib/info.ts` — historia (/sobre-nosotros), tiendas y horarios (/store-locator), servicios de belleza y publicaciones recientes de @cosmet_oficial.
- `src/data/brands.json` — historia y banners de 20 boutiques de marca.
- `src/data/legal.json` — Términos y condiciones, Política de privacidad y Trabaja con nosotros (texto oficial).
- `src/data/trending.json` — artículo editorial de /trending.
- `public/media` — banners de campaña y logos de marcas publicados en cosmet.com.bo.

Actualizar el catálogo (precios, productos nuevos, variantes) — un solo comando:
```bash
bash scripts/catalog/sync.sh
git add src/data && git commit -m "Sync catálogo" && git push   # Vercel redeploya automáticamente
```
Para automatizarlo a diario se puede agregar un GitHub Action programado que ejecute el mismo script.

## Variables de entorno
| Variable | Uso |
|---|---|
| `ANTHROPIC_API_KEY` | Activa el Concierge con Claude Haiku. Sin ella, el chat responde con el FAQ oficial y búsqueda en el catálogo. No hace falta commitearla. |
| `NEXT_PUBLIC_SITE_URL` | URL pública (sitemap, metadatos). |
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | Límite compartido del chat (Upstash Redis REST). Sin este par, el modelo de pago no se llama. |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` | Alternativa a Upstash: Vercel KV usa la misma API REST. |
| `CHAT_IP_HOURLY_LIMIT` | Opcional. Consultas por IP y hora (default 8, máximo 100). |
| `CHAT_IP_DAILY_LIMIT` | Opcional. Consultas por IP y día UTC (default 24, máximo 500). |
| `CHAT_DAILY_REQUEST_CAP` | Opcional. Tope global diario de llamadas al modelo (default 80, máximo 5000). |
| `CHAT_DAILY_SPEND_CAP_USD` | Opcional. Tope global diario de gasto estimado en USD (default 2, máximo 100). |
| `CHAT_INPUT_USD_PER_MTOK` | Opcional. Precio estimado de entrada por millón de tokens para el tope (default 1). |
| `CHAT_OUTPUT_USD_PER_MTOK` | Opcional. Precio estimado de salida por millón de tokens para el tope (default 5). |

## Checkout
Los pedidos se envían al WhatsApp oficial de Cosmet (+591 650 67663) con el detalle completo (productos, entrega, pago, NIT). Para cobrar en línea, conectar aquí la pasarela PayMe/Khipu que usa la tienda actual.

## Desarrollo
```bash
npm install
npm run dev
```
