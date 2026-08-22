# Exposición: de una expresión regular a un lexer C++

Paquete preparado para una grabación de aproximadamente 8 minutos, repartida entre dos personas.

## Orden recomendado

1. Abrir [GUION-8-MIN.md](./GUION-8-MIN.md) y ensayar una vez con cronómetro.
2. Dejar abiertas las pestañas y archivos indicados en [CHECKLIST-GRABACION.md](./CHECKLIST-GRABACION.md).
3. Usar las imágenes de `assets/` en los momentos marcados por el guion.
4. Consultar [MAPA-DE-CODIGO.md](./MAPA-DE-CODIGO.md) si se pierde una referencia durante la grabación.

## Enfoque

La historia sigue una sola pregunta: **¿cómo convierte ModernFlex reglas legibles en un analizador léxico C++ autónomo?**

Se muestran la entrada de reglas, el parser, la cadena Thompson → subconjuntos → Hopcroft, `codegen.js` y el bucle `Lexer::next()`. Se omiten deliberadamente las salidas visuales **Autómata** y **Tabla** de la aplicación. Los gráficos incluidos aquí son material explicativo externo, no capturas de esas salidas.

## Recursos visuales

- `assets/01-reglas-a-codigo.png`: apertura y metáfora principal.
- `assets/02-pipeline-compilacion.svg` y `.png`: flujo técnico completo y referencias de código.
- `assets/03-anatomia-cpp.svg` y `.png`: anatomía del archivo C++ generado.
- `assets/04-trozo-mas-largo.png`: apoyo visual para *maximal munch*.

Las dos ilustraciones conceptuales se crearon con la herramienta integrada de generación de imágenes. Los SVG técnicos se construyeron de forma determinista para conservar etiquetas y relaciones exactas, y también se exportaron a PNG.

Los prompts finales de las ilustraciones generativas están documentados en [PROMPTS-IMAGEN.md](./PROMPTS-IMAGEN.md).
