# Checklist de grabación

## Antes de grabar

- Resolución recomendada: 1920×1080; zoom del editor entre 115 % y 130 %.
- Ocultar consola, explorador lateral y notificaciones.
- Usar un cursor visible y moverlo solo para señalar.
- Tener abierto `index.html` y mantener seleccionada la pestaña **Código C++**.
- No abrir las pestañas **Autómata** ni **Tabla**: no forman parte de esta exposición.
- Abrir los PNG técnicos en el visor o navegador, con ajuste a ventana y sin barras laterales. Los SVG quedan disponibles como originales escalables.
- Ensayar las transiciones entre personas; el relevo ocurre en 3:55.

## Pestañas preparadas, en orden

1. `expo/assets/01-reglas-a-codigo.png`
2. Aplicación `index.html`
3. `src/app.js` — líneas 395–470
4. `src/regex.js` — líneas 186–259
5. `expo/assets/02-pipeline-compilacion.png`
6. `src/dfa.js` — líneas 380–428
7. `src/codegen.js` — líneas 46–168
8. `expo/assets/03-anatomia-cpp.png`
9. `lexer.cpp` — líneas 29–156
10. `expo/assets/04-trozo-mas-largo.png`

## Marcas útiles en el editor

- `src/app.js:402` — entrada a la compilación.
- `src/app.js:456` — entrada a la generación C++.
- `src/regex.js:192` — precedencia del parser.
- `src/dfa.js:404` — pipeline en cuatro llamadas.
- `src/codegen.js:110` — enum y tablas generadas.
- `src/codegen.js:192` — generación de `Lexer::next()`.
- `lexer.cpp:129` — recorrido voraz del archivo generado.

## Ritmo visual

- Mantener cada gráfico entre 15 y 35 segundos.
- Al mostrar código, resaltar como máximo 8–12 líneas a la vez.
- Hacer una pausa de medio segundo después de cada cambio de archivo.
- No ejecutar el programa durante la toma principal; el relato trata la generación del output. Si se desea una demostración ejecutada, dejarla como anexo fuera de los 8 minutos.
