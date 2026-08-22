# Mapa rápido del código

| Momento | Archivo y líneas | Qué demostrar |
|---|---|---|
| Cambio en reglas | `src/app.js:397–407` | debounce y llamada a `DFA.compile` |
| Salida C++ | `src/app.js:453–470` | `CODEGEN.generate` y render del string |
| Precedencia regex | `src/regex.js:192–259` | alternativa → concatenación → repetición → átomo |
| Prioridad | `src/dfa.js:193–240` | ante un empate gana el menor índice de regla |
| Pipeline | `src/dfa.js:380–427` | cuatro transformaciones y resultado mínimo |
| Maximal munch JS | `src/dfa.js:434–473` | última aceptación y recuperación |
| Inicio del generador | `src/codegen.js:46–74` | opciones, saneo y reglas `skip` |
| Datos constantes emitidos | `src/codegen.js:110–168` | enum, clases, transiciones y aceptación |
| Motor emitido | `src/codegen.js:185–260` | construcción textual de la clase C++ |
| Artefacto final | `lexer.cpp:29–96` | datos ya serializados |
| Ejecución final | `lexer.cpp:117–156` | recorrido voraz, error y descarte |

## Qué se eliminó en la rama `expo`

- `src/viz.js` completo.
- Vistas y controles de autómata y tabla.
- Construcción de HTML para la tabla de transiciones.
- Pan, zoom y exportación SVG.
- Conservación pública de `compiled.nfa` y `compiled.dfa`.

El AFN y el AFD siguen construyéndose internamente porque son pasos necesarios para obtener el AFD mínimo. Se descartan antes de devolver el resultado de `DFA.compile`.

## Respuestas rápidas

### ¿Por qué no usar `std::regex`?

Porque el lexer necesita coordinar todas las reglas con prioridad, descarte, posición, recuperación de errores y *maximal munch* en una sola decisión.

### ¿Dónde se decide un empate?

En `subsetConstruction`: si un conjunto contiene varias aceptaciones, se conserva el menor índice, que corresponde a la regla colocada primero.

### ¿Qué recibe `codegen.js`?

Reglas activas, clases de caracteres y el AFD mínimo. No recibe estructuras de visualización.

### ¿Qué queda en tiempo de ejecución?

Un mapa byte→clase, transiciones, aceptaciones y el bucle `Lexer::next()`.
