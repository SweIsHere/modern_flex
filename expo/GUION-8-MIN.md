# Guion de exposición — ModernFlex: de reglas a lexer C++

**Duración objetivo:** 8:00 (margen: 7:40–8:20)

**Reparto:** Persona 1, 3:55 · Persona 2, 4:05

**Idea central:** recorrer los cinco pasos del diagrama. En cada paso diremos qué entra, qué hace el módulo, qué sale y cómo alimenta al siguiente.

> El texto entre comillas se dice. Las indicaciones entre corchetes y “Archivos en pantalla” son acciones de presentación; no se leen.

## 0:00–0:30 — Persona 1 — Presentación del recorrido

**Archivos en pantalla:** `diagrama-proceso-lexer-cpp.png` a pantalla completa.

> “ModernFlex convierte reglas escritas por una persona en un lexer C++ que puede trabajar por sí solo. No vamos a explicar el código línea por línea. Seguiremos los cinco pasos del diagrama: definimos las reglas, las interpretamos, construimos el autómata, generamos el programa C++ y finalmente obtenemos tokens. Así veremos cómo la salida de cada etapa se convierte en la entrada de la siguiente.”

## Paso 1. 0:30–1:20 — Persona 1 — Reglas y expresiones regulares

**Archivos en pantalla:** primer bloque de `diagrama-proceso-lexer-cpp.png`; luego `index.html` en el navegador y, brevemente, `src/app.js`.

> “Bueno, primero explicaremos el proceso del paso 1: reglas y expresiones regulares. Aquí se define qué queremos reconocer en un texto: por ejemplo, identificadores, enteros, espacios u operadores. Para cada regla escribimos un nombre, una expresión regular y una acción, como conservarla como token o ignorarla en el caso de los espacios. `index.html` muestra estos controles y `src/app.js` recoge las decisiones del usuario, mantiene su orden y las prepara para compilarse. La salida es una lista ordenada de reglas; el orden importa cuando dos reglas pueden reconocer el mismo texto. Esa lista pasa al parser de expresiones regulares.”

## Paso 2. 1:20–2:35 — Persona 1 — Parser de regex y EBNF

**Archivos en pantalla:** segundo bloque de `diagrama-proceso-lexer-cpp.png`; después el comentario inicial de `src/regex.js` con la gramática y una regla de ejemplo, como `[a-zA-Z_][a-zA-Z0-9_]*`.

> “Ahora seguimos con el paso 2: el parser de regex. `src/regex.js` recibe cada expresión regular como texto y comprueba que esté bien escrita antes de convertirla en una estructura que el programa pueda procesar. Para definir qué sintaxis acepta, el archivo usa una gramática en estilo EBNF. Si una regla es inválida devuelve un error; si es válida entrega su representación organizada a `src/dfa.js`.”

## Paso 3. 2:35–3:55 — Persona 1 — Construcción del autómata

**Archivos en pantalla:** tercer bloque de `diagrama-proceso-lexer-cpp.png`; después `src/dfa.js`. Opcionalmente, mostrar la vista creada por `src/viz.js`.

> “El paso 3 es la construcción del autómata. `src/dfa.js` recibe las reglas ya interpretadas y las une en un modelo de estados y transiciones. Ese modelo recorre un texto y decide qué regla coincide en cada parte. Internamente el módulo pasa por varias transformaciones hasta obtener un autómata determinista y optimizado, pero lo esencial es su salida: contiene las transiciones necesarias y la prioridad de las reglas. Es decir, no solo sabe reconocer texto, sino también qué regla debe ganar cuando hay varias posibilidades. Este modelo es la pieza central: `app.js` puede usarlo para probar las reglas, `viz.js` puede dibujarlo y `codegen.js` puede convertirlo en C++.”

## 3:55–4:05 — Persona 1 — Relevo

**Archivos en pantalla:** flecha entre los pasos 3 y 4 de `diagrama-proceso-lexer-cpp.png`.

> “Hasta aquí tenemos un modelo que reconoce texto, pero todavía está dentro de ModernFlex. Ahora veremos cómo ese mismo modelo se transforma en un archivo C++ independiente y cómo ese archivo genera los tokens.”

---

## Paso 4. 4:05–5:45 — Persona 2 — Generación de C++ y estructura de `lexer.cpp`

**Archivos en pantalla:** cuarto bloque de `diagrama-proceso-lexer-cpp.png`; `src/codegen.js`; después `lexer.cpp`, mostrando únicamente sus bloques: `TokenType`, tablas, `Token`, clase `Lexer` y `main`.

> “Continuamos con el paso 4: la generación de C++. `src/codegen.js` recibe el autómata compilado, las reglas activas y opciones como el nombre del proyecto. Su función principal no vuelve a interpretar las regex: toma el modelo ya validado y lo convierte en un programa C++ completo. Así se arma `lexer.cpp` en bloques: primero crea los tipos de token; después las tablas con las clases de caracteres, transiciones y estados que aceptan reglas; luego define la estructura `Token` y la clase `Lexer`; por último incluye una forma de probar el archivo. El archivo se modifica automáticamente según las reglas que pongamos: una nueva regla que emite token agrega un tipo de token; los cambios en las expresiones cambian las tablas del autómata; y una regla marcada como `skip` queda configurada para reconocerse pero no devolverse. El resultado vuelve a `app.js`, que permite verlo, copiarlo o descargarlo como `lexer.cpp`.”

## Paso 5. 5:45–7:15 — Persona 2 — Lexer final y salida de tokens

**Archivos en pantalla:** quinto bloque y caja de salida de `diagrama-proceso-lexer-cpp.png`; luego `lexer.cpp` en la función `next()` sin recorrer líneas y una ejecución corta en terminal.

> “El paso 5 es el lexer final. `lexer.cpp` recibe texto desde la entrada estándar o desde un archivo y la clase `Lexer` consulta las tablas generadas para identificar cada fragmento. Devuelve tokens como `IDENTIFICADOR`, `ENTERO`, `ERROR` o `EOF`, junto con su contenido y posición. Las reglas de espacios o comentarios pueden reconocerse e ignorarse, mientras que un carácter no contemplado se reporta como error. Esto explica por qué al cambiar una regla en el primer paso cambia el resultado final: se recompila el modelo, se regeneran las tablas y el lexer reconoce exactamente el nuevo conjunto de reglas. Como resultado, este archivo ya no depende del navegador ni de ModernFlex; puede compilarse y ejecutarse como cualquier programa C++.”

## 7:15–7:40 — Persona 2 — Cómo se reutiliza el flujo

**Archivos en pantalla:** `diagrama-proceso-lexer-cpp.png` completo, siguiendo las flechas de izquierda a derecha.

> “El recorrido completo es: reglas en la interfaz, interpretación mediante la gramática EBNF, construcción del autómata, generación de C++ y tokens como salida. Cada etapa tiene una responsabilidad concreta y entrega un resultado reutilizable. Por eso podemos cambiar la interfaz, añadir ejemplos o mostrar el autómata sin modificar el motor; también podríamos crear salidas para otros lenguajes sin volver a diseñar las expresiones regulares.”

## 7:40–8:00 — Persona 2 — Cierre

**Archivos en pantalla:** mantener el diagrama completo y la salida de tokens.

> “ModernFlex toma reglas fáciles de definir y las convierte en una base útil para sistemas más grandes. El resultado no es solo un archivo C++: es la primera etapa de un compilador o de cualquier herramienta que necesite entender texto.”

## Recorte de emergencia

Si el ensayo supera 8:20, eliminar en este orden:

1. La última oración del paso 2.
2. La oración sobre `viz.js` en el paso 3.
3. La sección “Cómo se reutiliza el flujo”.

No recortar la conexión entre los cinco pasos del diagrama ni la explicación de cómo las reglas modifican `lexer.cpp`.
