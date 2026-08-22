# Mapa rápido del código

| Momento | Archivo y líneas | Qué demostrar |
|---|---|---|
| Cambio en reglas | `src/app.js:395–405` | Debounce y llamada a `DFA.compile` |
| Salida C++ | `src/app.js:454–470` | `CODEGEN.generate` y render del texto |
| Precedencia regex | `src/regex.js:192–259` | alternativa → concatenación → repetición → átomo |
| Pipeline | `src/dfa.js:380–428` | validación y cuatro transformaciones |
| Prioridad | `src/dfa.js:193–240` | al aceptar, gana el menor índice de regla |
| Maximal munch JS | `src/dfa.js:435–473` | último estado aceptado y recuperación |
| Inicio del generador | `src/codegen.js:46–74` | opciones, saneo y reglas `skip` |
| Tablas emitidas | `src/codegen.js:110–168` | enum, clases, transiciones y aceptación |
| Motor emitido | `src/codegen.js:185–260` | texto que forma la clase C++ |
| Artefacto final | `lexer.cpp:29–96` | tablas ya serializadas |
| Ejecución final | `lexer.cpp:117–156` | recorrido voraz y manejo de error/skip |

## Las cuatro transformaciones en una frase

1. **Clases de caracteres:** comprimen bytes con comportamiento equivalente.
2. **Thompson:** convierte cada AST regular en fragmentos de AFN unidos por epsilon.
3. **Subconjuntos:** convierte cierres de estados del AFN en estados deterministas.
4. **Hopcroft:** divide particiones hasta que ningún estado distinguible quede fusionado.

## Respuesta corta a “¿por qué no usar `std::regex`?”

Porque el objetivo es generar un lexer con prioridad entre reglas, descarte, seguimiento de posición, recuperación ante errores y *maximal munch*. El resultado necesita una sola decisión coordinada entre todas las reglas, no probar expresiones independientes una por una.

## Respuesta corta a “¿dónde se decide el empate?”

En `subsetConstruction`: cuando un conjunto contiene varios estados de aceptación, se conserva el menor índice de regla. Como el índice sigue el orden visual, la primera regla tiene prioridad.

## Respuesta corta a “¿qué queda en tiempo de ejecución?”

Un mapa de byte a clase, una tabla de transiciones, una tabla de aceptación y el pequeño bucle de `Lexer::next()`. El parser, Thompson, subconjuntos y Hopcroft ya no forman parte del ejecutable generado.

