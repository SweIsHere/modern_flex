# Checklist de grabación

## Preparación

- Resolución: 1920×1080; editor entre 115 % y 130 % de zoom.
- Ocultar explorador lateral, consola, minimapa y notificaciones.
- Abrir `index.html` en la rama `expo`; la salida debe mostrar **Código C++** y **Probador**.
- Mantener seleccionada **Código C++** durante toda la toma de interfaz.
- Abrir las seis imágenes en el orden indicado abajo, ajustadas a la ventana.
- Relevo entre presentadores en 3:55.

## Pestañas en orden

1. `expo/assets/01-reglas-a-codigo.png`
2. Aplicación `index.html`
3. `expo/assets/05-prioridad-reglas.png`
4. `src/regex.js` — líneas 186–259
5. `expo/assets/02-pipeline-compilacion.png`
6. `src/dfa.js` — líneas 380–427
7. `src/app.js` — líneas 397–470
8. `expo/assets/03-anatomia-cpp.png`
9. `src/codegen.js` — líneas 46–168
10. `lexer.cpp` — líneas 29–156
11. `expo/assets/04-trozo-mas-largo.png`
12. `expo/assets/06-cpp-independiente.png`

## Marcas del editor

- `src/regex.js:192` — precedencia del parser.
- `src/dfa.js:404` — pipeline en cuatro llamadas.
- `src/dfa.js:422` — resultado reducido a reglas, alfabeto y mínimo.
- `src/app.js:404` — entrada a la compilación.
- `src/app.js:455` — entrada a la generación C++.
- `src/codegen.js:110` — enum y datos constantes.
- `src/codegen.js:192` — generación de `Lexer::next()`.
- `lexer.cpp:129` — recorrido voraz del archivo generado.

## Ritmo

- Mostrar cada imagen entre 15 y 30 segundos.
- Resaltar como máximo 8–12 líneas de código a la vez.
- Pausar medio segundo después de cada cambio de pestaña.
- No ejecutar el lexer durante la toma principal: la historia termina en la generación de `lexer.cpp`.
