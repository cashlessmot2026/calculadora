# PrintCost 3D — PWA cotizadora de impresión 3D

Aplicación React + Vite, adaptable a celular, tablet y computador. Está preparada como PWA instalable y funciona sin conexión y sincroniza las cotizaciones guardadas entre dispositivos.

## Funciones
- Costeo de filamento por gramos a partir del precio por kilogramo.
- Porcentaje adicional de material para desperdicio, soportes y purgas.
- Tiempo de impresión y cantidad de piezas.
- Energía por dos métodos: estimación en dos fases (potencia en W × tiempo) o consumo medido en kWh.
- Tarifa eléctrica en COP/kWh.
- Mano de obra, uso/depreciación de máquina, diseño/modelado, gastos adicionales, empaque y costos indirectos.
- Margen de ganancia sobre el precio de venta, precio sugerido y redondeo.
- Comparación con el precio que el usuario piensa cobrar y alerta si no alcanza el margen objetivo o queda por debajo del costo.
- Historial, carga de cotizaciones guardadas, exportación CSV e impresión/guardar como PDF.

## Ejecutar en desarrollo

Requiere Node.js 22.12 o superior.

```bash
npm install
npm run dev
```

Abre la URL que muestra Vite (normalmente http://localhost:5173).

## Crear versión de producción

```bash
npm run build
npm run preview
```

El resultado de producción queda en `dist/`.

## Cómo se calcula

- Gramos, tiempo y energía son los de una impresión completa y se dividen entre las piezas por impresión.
- **Material:** gramos × (1 + desperdicio %) × costo por kg ÷ 1.000.
- **Energía por fases:** (W de fase 1 × minutos fase 1 + W de fase 2 × minutos restantes) ÷ 60.000 = kWh.
- **Energía medida:** kWh ingresados × tarifa COP/kWh.
- **Mano de obra:** horas humanas × tarifa por hora.
- **Uso de máquina:** horas de impresión × costo de máquina por hora.
- **Costo unitario:** costos directos + costos indirectos + parte proporcional del diseño/modelado.
- **Precio sugerido:** costo unitario ÷ (1 − margen deseado). El porcentaje es margen sobre precio de venta.

## Perfil eléctrico inicial

200 W durante los primeros 6 minutos y después 300 W (5 Wh por minuto). Son valores de partida editables, no una medición de la K2: compáralos con un vatímetro o usa el modo de consumo medido.

## Historial en la nube

- Las cotizaciones se guardan primero en el dispositivo y luego se copian a una base Cloudflare D1 propia (`cotizador-3d`).
- Cada dispositivo genera un código aleatorio de acceso. Para compartir el historial, copia el código en *Historial* y pégalo en el otro dispositivo.
- El servidor solo guarda el hash del código. Si se pierde el código y los datos del navegador, el historial no se puede recuperar.

## Publicar

```bash
npm test
npm run build
npx wrangler d1 execute cotizador-3d --remote --file db/schema.sql   # solo la primera vez
npx wrangler pages deploy --branch main
```

Para probar con la API en local: `npx wrangler d1 execute cotizador-3d --local --file db/schema.sql`, `npm run build` y `npx wrangler pages dev`.
