# Guion de exposición — ModernFlex: de reglas a C++

**Duración objetivo:** 8:00 (margen: 7:40–8:20)

**Reparto:** Persona 1, 3:55 · Persona 2, 4:05
**Historia:** describimos tokens una vez y obtenemos un lexer C++ que funciona por sí solo.

> El texto entre comillas se dice. Las indicaciones entre corchetes son acciones de pantalla y no se leen.

## 0:00–0:35 — Persona 1 — La promesa

**En pantalla:** `assets/01-reglas-a-codigo.png` a pantalla completa.

> “Todo compilador necesita separar el texto en piezas con significado: identificadores, números, palabras reservadas u operadores. Podemos programar ese reconocimiento a mano, pero pronto aparecen decenas de condiciones y casos borde. ModernFlex propone algo más directo: describimos cada token con una expresión regular y la aplicación genera un lexer C++ completo. En ocho minutos seguiremos exactamente esa transformación, desde una regla visual hasta el archivo que se compila.”

## 0:35–1:20 — Persona 1 — Una interfaz con un solo destino

**En pantalla:** abrir `index.html`. Señalar las columnas **Reglas** y **Expresión regular**, y terminar en **Código C++**.

> “La interfaz organiza la entrada en tres decisiones: nombre del token, expresión regular y acción. Por ejemplo, `[a-zA-Z_][a-zA-Z0-9_]*` describe un identificador. Los espacios también deben reconocerse, pero se marcan como `skip` para avanzar sin emitir un token. En esta versión la experiencia está centrada en el resultado útil: el código C++ y su probador. No hay módulos de visualización ni construcción de tablas HTML; cada cambio de regla actualiza directamente el código que podemos copiar o descargar.”

## 1:20–2:10 — Persona 1 — Longitud y prioridad

**En pantalla:** mostrar `assets/05-prioridad-reglas.png`; luego señalar el texto “el orden decide los empates” en la interfaz.

> “Combinar reglas introduce una decisión. Primero gana el fragmento más largo; si dos reglas aceptan exactamente la misma longitud, gana la que aparece antes. Pensemos en `while`: tanto la regla de palabra reservada como la de identificador podrían aceptarla, pero la reservada se coloca primero. La imagen muestra varias reglas válidas llegando al mismo punto y una sola ganadora por posición. Esta prioridad no se resuelve con una cadena de `if` en el C++ final: queda incorporada durante la construcción del autómata. Por eso reordenar una regla cambia inmediatamente el lexer generado.”

## 2:10–2:50 — Persona 1 — Entender la expresión

**En pantalla:** `src/regex.js`, líneas 186–259. Resaltar 192–216 y 235–259.

> “La expresión no se procesa como texto plano. `parse` la convierte en un árbol de sintaxis con cuatro niveles: alternativa, concatenación, repetición y átomo. Así conserva la precedencia; por ejemplo, el signo `+` modifica solo el elemento anterior y la barra vertical separa alternativas completas. Los conjuntos, escapes y grupos terminan como nodos estructurados. También aquí se detectan expresiones incompletas, evitando que una regla inválida avance hasta la generación de C++.”

## 2:50–3:35 — Persona 1 — El embudo interno

**En pantalla:** `assets/02-pipeline-compilacion.png`; después `src/dfa.js`, líneas 380–427.

> “Con los árboles listos, `DFA.compile` ejecuta cuatro transformaciones. Agrupa caracteres equivalentes para compactar el alfabeto; Thompson crea un AFN con transiciones epsilon; la construcción de subconjuntos produce un AFD; y Hopcroft obtiene el AFD mínimo. Las líneas 404 a 407 resumen todo el embudo. En esta rama, el AFN y el AFD intermedio se usan y se descartan dentro de `compile`. El resultado público conserva únicamente las reglas activas, el alfabeto y el AFD mínimo: exactamente lo que necesitan el probador y el generador de C++.”

## 3:35–3:55 — Persona 1 — Relevo

**En pantalla:** mantener el pipeline y destacar la salida C++.

> “Ya convertimos descripciones humanas en datos deterministas: clases, transiciones y estados de aceptación. Ahora falta ver cómo esos datos se escriben dentro de un archivo C++ autónomo. Esa es la parte que continúa mi compañero.”

---

## 3:55–4:40 — Persona 2 — Dónde nace el archivo

**En pantalla:** `src/app.js`, líneas 397–470. Resaltar 403–407 y 453–470.

> “Cuando una regla cambia, `recompile` llama a `DFA.compile` y marca como pendientes las dos vistas que permanecen: C++ y probador. `currentCode` verifica que la compilación sea válida y entrega el resultado a `CODEGEN.generate`, junto con el nombre del proyecto, la clase y el modo de entrada. `renderCpp` recibe un único string y lo coloca en pantalla con resaltado. La interfaz no arma manualmente cada sección: delega todo el contrato del archivo a `codegen.js`.”

## 4:40–5:40 — Persona 2 — Cuatro piezas, no una expresión regular

**En pantalla:** `assets/03-anatomia-cpp.png`; después `src/codegen.js`, líneas 46–168.

> “El generador comienza saneando nombres para producir identificadores válidos como `TK_IDENTIFICADOR`. Después serializa cuatro piezas. `TokenType` define la interfaz pública y añade `ERROR` y `EOF`. `kCharClass` traduce cada byte a una clase equivalente. `kTrans` resuelve una pareja estado-clase en una consulta de arreglo. `kAccept` indica qué regla ganó en cada estado final, y `kRuleToken` convierte esa regla en un token o en menos uno cuando debe descartarse. Las expresiones regulares ya no aparecen durante la ejecución. El trabajo complejo ocurrió al generar; el programa final queda reducido a datos constantes y un motor pequeño.”

## 5:40–6:15 — Persona 2 — Verificar el artefacto

**En pantalla:** `lexer.cpp`, líneas 29–96. Recorrer `TokenType`, `kCharClass`, `kTrans`, `kAccept` y `kRuleToken`.

> “El `lexer.cpp` incluido permite comprobarlo. Tiene cinco estados y cinco clases. `IDENTIFICADOR` y `ENTERO` aparecen en el enum; `ESPACIO` no aparece como token porque se descarta, aunque sigue presente en la lógica. En `kRuleToken`, el menos uno representa justamente esa decisión. Este archivo ya no depende del navegador ni de ModernFlex: contiene todo lo necesario para reconocer la entrada.”

## 6:15–7:15 — Persona 2 — El motor del trozo más largo

**En pantalla:** `assets/04-trozo-mas-largo.png` durante 20 segundos; luego `lexer.cpp`, líneas 117–156.

> “El núcleo está en `Lexer::next`. Empieza en el estado inicial y consulta `kTrans` para cada carácter. Cada vez que llega a un estado final guarda `lastRule` y `lastPos`, pero todavía no devuelve: continúa mientras exista una transición. Cuando el recorrido se detiene, recupera la última aceptación. Esa es la regla del trozo más largo, o *maximal munch*. Gracias a ella, `contador123` se reconoce completo y no como una sucesión de fragmentos. Si ninguna regla encaja, se emite `TK_ERROR`, se consume un carácter y el análisis continúa. Si la regla ganadora es `skip`, avanza sin devolver token. El mismo bucle cubre reconocimiento, descarte, errores y posición de línea y columna.”

## 7:15–7:45 — Persona 2 — Generar una vez, ejecutar aparte

**En pantalla:** `assets/06-cpp-independiente.png`; luego mostrar la cabecera de `lexer.cpp`.

> “La separación final es importante: ModernFlex trabaja en tiempo de generación; `lexer.cpp` trabaja en tiempo de ejecución. El archivo incluye incluso un `main` de prueba y se compila con `g++ -std=c++17 -O2 lexer.cpp -o lexer`. Después puede leer la entrada estándar o un archivo sin cargar JavaScript, expresiones regulares ni algoritmos de construcción.”

## 7:45–8:00 — Persona 2 — Cierre

**En pantalla:** volver a `assets/01-reglas-a-codigo.png`.

> “ModernFlex convierte intención en ejecución: reglas legibles entran, un pipeline formal las compila y un lexer C++ autónomo sale. Ese puente entre teoría y código es el resultado central del proyecto.”

## Recorte de emergencia

Si el ensayo supera 8:20, eliminar en este orden:

1. La frase sobre el `main` de prueba en 7:15–7:45.
2. La última frase de 0:35–1:20.
3. La enumeración de grupos y escapes en 2:10–2:50.

No recortar prioridad, las cuatro piezas serializadas ni *maximal munch*.
