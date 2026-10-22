# Mi Clóset 👚

Webapp para tener tu clóset en línea, armar combinaciones según el evento, el clima y la temporada, y ver cómo te quedan con una prueba virtual sobre tu propia foto.

Funciona en el navegador del **computador** y del **celular**, con los mismos datos en ambos (tu cuenta vive en Supabase). La misma base de código también corre como app nativa con Expo si algún día quieres publicarla en las tiendas.

## Qué hace

| Pestaña | Para qué |
| --- | --- |
| **Mi clóset** | Sube la foto de una prenda y la IA la etiqueta sola (tipo, color, ocasiones, temporada, abrigo). Con «Desde outfit» subes una foto tuya de cuerpo entero y detecta cada prenda por separado, de arriba a abajo: cada capa superior (abrigo, suéter, camisa debajo), la parte inferior, las medias, los zapatos y los accesorios. «Recortar fondo» crea una foto limpia tipo catálogo. |
| **Combinar** | Eliges a dónde vas y el día. La app consulta el pronóstico de tu ubicación (Open-Meteo, gratis) y te propone hasta 5 looks distintos, explicando por qué. |
| **Looks** | Tus combinaciones guardadas, con la imagen de la prueba virtual. "Lo usé hoy" evita que te repita las mismas prendas. |
| **Estadísticas** | Qué prendas usas más, cuáles nunca, la ropa abandonada (más de 90 días sin usar) y la distribución por tipo y color. |
| **Mi foto** | Tu foto de cuerpo completo para la prueba virtual y tu cuenta. |

### Cómo decide las combinaciones

`src/lib/recommend.ts` arma looks (superior + inferior, o vestido) + zapatos + chaqueta + accesorio y los puntúa:

- **Evento**: solo usa prendas con una ocasión compatible (p. ej. "Trabajo" acepta oficina y formal).
- **Clima**: calcula la temperatura sentida del día y prefiere prendas ligeras, medias o abrigadas. Con lluvia ≥ 50 % o menos de 18 °C agrega chaqueta.
- **Temporada**: se detecta por fecha y hemisferio. Cerca del ecuador (Colombia, por ejemplo) manda solo la temperatura. Puedes forzar una temporada, por ejemplo para preparar la maleta de un viaje.
- **Color**: premia paletas neutras, un solo color de acento o pares que combinan, y penaliza tres colores fuertes juntos.
- **Rotación**: da puntos a tus favoritas y baja lo que usaste en los últimos 3 días.

### Detección automática y recorte de prendas

- `api/analyze.ts` envía la foto a un modelo de visión de OpenAI (`gpt-5.4-mini` por defecto, configurable con `OPENAI_VISION_MODEL`). La respuesta usa un esquema estricto con las mismas categorías, colores y ocasiones de la app, y sirve para prellenar el formulario.
- `api/cutout.ts` genera con `gpt-image-2` una foto limpia de la prenda sobre fondo blanco, ya sea de una foto suelta o extrayéndola de un outfit. La foto original se conserva y siempre puedes volver a ella.
- Cada «Lo usé hoy» queda en la tabla `wear_log`, que es la base de las estadísticas.

### Prueba virtual ("cómo me vería")

Corre en el servidor (`api/tryon.ts`, una función de Vercel), así tu API key nunca llega al navegador:

1. Lee tu foto y las fotos de las prendas del look desde tu almacenamiento privado en Supabase.
2. Se las envía a **OpenAI** (`gpt-image-2`, el modelo de imágenes de ChatGPT) con instrucciones estrictas de cambiar **solo la ropa** y conservar tu cara, cuerpo, proporciones, pose y fondo.
3. Guarda el resultado en tu cuenta y lo muestra en el look.

Para cambiar a **FASHN** (modelo especializado en probarse ropa, que suele conservar mejor el cuerpo), basta con poner `TRYON_PROVIDER=fashn` y `FASHN_API_KEY` en Vercel. No hay que cambiar código.

Solo los correos que pongas en `ALLOWED_EMAILS` pueden usar la prueba virtual. Así, si alguien encuentra el enlace y se registra, no puede gastar tus créditos de OpenAI.

## Ponerla en línea (una sola vez, ~15 minutos)

Necesitas tres cuentas gratuitas o de pago por uso. Créalas tú (piden verificar tu correo):

### 1. Supabase (base de datos, fotos y login)

1. Crea una cuenta en [supabase.com](https://supabase.com) y un proyecto nuevo (región: la más cercana, p. ej. *East US* o *São Paulo*).
2. Ve a **SQL Editor → New query**, pega el contenido de [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) y dale **Run**. Esto crea las tablas, las reglas de seguridad y el almacenamiento privado de fotos.
3. En **Project Settings → API** copia la **Project URL** y la **anon public key**.
4. Después de desplegar en Vercel (paso 3), ve a **Authentication → URL Configuration** y pon tu dominio de Vercel como **Site URL** (para que el correo de confirmación te lleve a la app).

### 2. OpenAI (generación de imágenes)

1. Entra a [platform.openai.com](https://platform.openai.com). Es distinto a la suscripción de ChatGPT Plus y se paga aparte, por uso.
2. Agrega un método de pago y créditos en **Billing**. Si te lo pide, verifica tu organización: es un requisito para usar los modelos de imágenes.
3. En **API keys** crea una key.

### 3. Vercel (hosting)

1. Crea una cuenta en [vercel.com](https://vercel.com) iniciando sesión con GitHub.
2. **Add New → Project →** importa el repositorio `ChechoRestrepo`.
3. En **Environment Variables** agrega:

   | Variable | Valor |
   | --- | --- |
   | `EXPO_PUBLIC_SUPABASE_URL` | Project URL de Supabase |
   | `EXPO_PUBLIC_SUPABASE_ANON_KEY` | anon public key de Supabase |
   | `OPENAI_API_KEY` | tu key de OpenAI |
   | `ALLOWED_EMAILS` | tu correo (varios separados por coma) |

4. **Deploy.** Vercel te da un enlace tipo `mi-closet.vercel.app`. Ábrelo en el computador y en el celular.

En el celular puedes usar **Compartir → Agregar a pantalla de inicio** (iPhone) o **⋮ → Instalar app / Agregar a pantalla principal** (Android). Así la abres como una app.

Cada vez que se haga un cambio en la rama principal de GitHub, Vercel la vuelve a publicar automáticamente.

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # y llena las variables de Supabase
npx expo start --web         # abre la webapp en el navegador
```

La prueba virtual necesita la función del servidor. Para probarla en local usa `npx vercel dev` (requiere la CLI de Vercel y las variables del servidor).

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # pruebas del motor de recomendaciones
```

Estructura:

```
api/tryon.ts           prueba virtual en el servidor (OpenAI o FASHN)
supabase/migrations/   esquema de base de datos y reglas de seguridad
src/
  app/                 pantallas (Expo Router)
    login.tsx          entrar / crear cuenta
    (tabs)/            Mi clóset, Combinar, Looks, Mi foto
    garment/edit.tsx   agregar / editar prenda
    look/[id].tsx      detalle del look + prueba virtual
  components/          UI compartida
  lib/
    recommend.ts       motor de combinaciones (puro, con pruebas)
    weather.ts         pronóstico (Open-Meteo) y ubicación
    store.tsx          datos del usuario sincronizados con Supabase
    images.ts          subida y lectura de fotos privadas
    tryon.ts           llamada a /api/tryon
```

## Ideas para siguientes versiones

- Quitar el fondo de las fotos de prendas automáticamente.
- Calendario: planear los looks de la semana o de un viaje.
- Comparar OpenAI vs. FASHN lado a lado con la misma foto.
