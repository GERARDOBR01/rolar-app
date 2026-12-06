# Atleta y comida: qué tienen las buenas (6-dic-2026)

Para la [decisión 0030](../decisions/0030-atleta-y-comida.md). Solo fuentes públicas: las páginas de funciones de cada
app y el análisis de Hevy que ya estaba en Grind001 (`docs/ANALISIS.md`, hecho con REA sobre la API pública y un APK
propio). No se copió código, textos ni imágenes de nadie: se anota qué hacen y se decide qué entra en Rolar.

Se intentó leer las páginas con REA (`inspect_web_page` sobre un Chrome sin ventana); Chrome no abrió el puerto de
depuración en esta PC, así que se leyeron con agent-browser.

## Lo que hacen

| App | Qué tiene que nos importe |
|---|---|
| **Hevy** (páginas de funciones) | Medidas del cuerpo, fotos de progreso, series por músculo a la semana, calculadora de discos y de calentamiento, valores de la vez anterior, récord en vivo, racha, resumen del mes y del año. |
| **MacroFactor** (sitio y artículos) | Gasto que aprende de tu báscula y lo que comes (no de una fórmula fija), tendencia de peso en vez del pesaje del día, metas que se ajustan solas cada semana, «modificadores» por pasos. |
| **Grind001** (repo propio) | Base de 162 alimentos comunes en México con porción, gasto adaptativo, registro de entreno tipo Hevy. |

## Qué ya tenía Rolar

Calculadora de discos (`plates.ts`), calentamiento, récords, racha de semanas e insignias (decisión 0022), «Tu año»,
carga y fatiga por músculo, dolores con historial.

## Qué entra

- **Tendencia de peso y lo que bajas por semana** (como MacroFactor): un pesaje alto no asusta.
- **Medidas** (como Hevy), con grasa estimada por medidas.
- **Gasto que aprende** (como MacroFactor), con 14 días de comida y báscula.
- **Comida por porciones del SMAE**, no por gramos: es lo que se usa en México y se aprende rápido. Buscador con la
  base de Grind001.
- **Lo propio de Rolar, que nadie más tiene:** la meta del día cambia con tu jiu jitsu; categorías IBJJF y MMA; un
  plan para llegar a tu peso que nunca corta agua y te sube de categoría si no llegas sin riesgo; fuerza por tu peso.

## Qué no entra

Fotos de progreso, código de barras, recetas, feed social, comparar con otros (ESENCIA).
