# Guion de exposición — ModernFlex

**Duración objetivo:** 8:00 (margen razonable: 7:40–8:20)  
**Reparto:** Persona 1, 3:55 · Persona 2, 4:05  
**Idea narrativa:** pasar de “describir tokens” a “obtener un programa C++ ejecutable”.

> Las frases entre comillas se dicen. Las indicaciones entre corchetes son acciones de pantalla y no se leen.

## 0:00–0:35 — Persona 1 — El reto

**En pantalla:** `assets/01-reglas-a-codigo.png` a pantalla completa.

> “Un compilador empieza con una pregunta aparentemente sencilla: ¿qué significa cada fragmento del texto de entrada? Queremos distinguir identificadores, números, espacios, palabras reservadas y operadores. El problema es que escribir ese reconocimiento a mano produce muchos condicionales, casos borde y errores. ModernFlex cambia el enfoque: nosotros describimos qué forma tiene cada token y la herramienta genera el programa que los reconoce. En esta exposición seguiremos ese viaje, desde una expresión regular hasta un archivo C++ independiente.”

**Transición:** “Primero veamos qué información recibe el sistema.”

## 0:35–1:25 — Persona 1 — Las reglas son la especificación

**En pantalla:** abrir `index.html` en el navegador. Mostrar solamente las columnas **Reglas**, **Expresión regular** y la pestaña **Código C++**. No abrir Autómata ni Tabla.

> “Cada regla tiene tres decisiones: un nombre, una expresión regular y una acción. Por ejemplo, un identificador puede ser `[a-zA-Z_][a-zA-Z0-9_]*`. Los espacios usan `[ \t\r\n]+`, pero su acción es descartar; deben reconocerse para avanzar, aunque no se conviertan en tokens. El orden también importa. Si dos reglas aceptan el mismo fragmento con la misma longitud, gana la que aparece primero. Así podemos colocar una palabra reservada antes que el identificador general. La interfaz facilita construir estas expresiones, pero el corazón del proyecto empieza cuando una regla cambia.”

**Acción breve:** seleccionar una regla y señalar nombre, regex y acción; no dedicar tiempo a cada botón de la paleta.

## 1:25–2:05 — Persona 1 — Del evento de interfaz a la compilación

**En pantalla:** `src/app.js`, líneas 395–470. Resaltar primero 401–405 y luego 454–470.

> “En `app.js`, los cambios se agrupan durante 140 milisegundos para no recompilar en cada pulsación. `recompile` entrega las reglas a `DFA.compile`. Si el resultado es válido, `currentCode` lo pasa a `CODEGEN.generate`; finalmente `renderCpp` inserta ese texto en la pestaña de C++. Aquí aparece una separación importante: la interfaz administra el proyecto, pero los algoritmos y el generador no dependen de la pantalla.”

**Señalar:** `compiled = DFA.compile(project.rules)` y `CODEGEN.generate(compiled, ...)`.

## 2:05–2:45 — Persona 1 — Comprender la expresión

**En pantalla:** `src/regex.js`, líneas 186–259. Hacer foco en 192–216 y 235–259.

> “Antes de construir estados, la expresión se convierte en un árbol de sintaxis. El parser separa cuatro niveles: alternativas, concatenaciones, repeticiones y átomos. Por eso una expresión como `ab+|c` no se trata como texto plano: se convierte en nodos `alt`, `cat`, `plus` y `set`. Esta estructura conserva la precedencia. La repetición se aplica al átomo anterior, la concatenación une fragmentos y la barra vertical queda como alternativa. Además, los errores —por ejemplo, un paréntesis sin cerrar— se detectan aquí, antes de generar código inválido.”

## 2:45–3:35 — Persona 1 — El embudo de autómatas

**En pantalla:** `assets/02-pipeline-compilacion.png`. Luego mostrar `src/dfa.js`, líneas 380–428.

> “Con los árboles listos, `compile` ejecuta un embudo de cuatro pasos. Primero agrupa los 256 caracteres en clases de equivalencia: si varios caracteres provocan exactamente las mismas transiciones, comparten una clase. Después Thompson construye un AFN con transiciones epsilon. La construcción de subconjuntos convierte conjuntos de estados del AFN en estados deterministas. Por último, Hopcroft fusiona estados indistinguibles y obtiene el AFD mínimo. En las líneas 404 a 407 vemos todo el pipeline expresado en cuatro llamadas. El objeto final conserva los modelos intermedios, pero para generar C++ solo necesitamos el alfabeto, las reglas y el AFD mínimo.”

## 3:35–3:55 — Persona 1 — Puente

**En pantalla:** mantener el diagrama y destacar la última caja, `codegen.generate`.

> “Hasta aquí transformamos una descripción declarativa en datos ejecutables: clases, estados, transiciones y aceptaciones. Ahora la pregunta decisiva es cómo esos datos terminan convertidos en un programa que puede compilarse sin ModernFlex. Esa parte la continúa mi compañero.”

---

## 3:55–4:35 — Persona 2 — El generador como serializador

**En pantalla:** `src/codegen.js`, líneas 46–74.

> “`generate` recibe el resultado compilado y opciones como el nombre del proyecto, la clase y el modo de entrada. Su trabajo no vuelve a calcular el autómata: lo serializa como C++. Primero sanea los nombres para crear identificadores válidos como `TK_IDENTIFICADOR`. También separa las reglas que emiten tokens de las que se descartan. Por eso una regla de espacio sigue participando en el autómata, pero su posición en `kRuleToken` se convierte en menos uno.”

## 4:35–5:35 — Persona 2 — Las cuatro piezas del C++

**En pantalla:** `assets/03-anatomia-cpp.png`; después `src/codegen.js`, líneas 110–168.

> “El archivo generado tiene cuatro piezas. La primera es el `enum TokenType`, que expone los tokens emitidos y añade `ERROR` y `EOF`. La segunda es `kCharClass`: un arreglo de 256 posiciones que traduce cada byte a su clase de equivalencia. La tercera es `kTrans`: dada una pareja estado-clase, devuelve el estado destino o menos uno si no existe transición. La cuarta es `kAccept`, que indica qué regla gana en cada estado final. Con estas tablas, el programa ya no necesita expresiones regulares, árboles ni algoritmos de construcción. Todo ese trabajo ocurrió una sola vez en el navegador; durante la ejecución solo quedan búsquedas en arreglos.”

**Frase de énfasis:** “El generador convierte estructura en datos constantes y un motor pequeño.”

## 5:35–6:15 — Persona 2 — Comprobarlo en el artefacto

**En pantalla:** `lexer.cpp`, líneas 29–96. Desplazarse con pausa por `TokenType`, `kCharClass`, `kTrans`, `kAccept` y `kRuleToken`.

> “En `lexer.cpp` podemos verificar el resultado concreto. Vemos los tokens `IDENTIFICADOR` y `ENTERO`. El espacio no aparece en el enum porque se descarta, pero sí aparece como regla y como estado de aceptación. `kRuleToken` contiene menos uno para esa regla. También vemos cinco estados y cinco clases de caracteres: el archivo almacena solo el autómata mínimo, no toda la historia de construcción. Este es el output que nos interesa: código legible, compilable con C++17 y sin dependencias externas.”

## 6:15–7:15 — Persona 2 — Trozo más largo

**En pantalla:** `assets/04-trozo-mas-largo.png` durante los primeros 20 segundos; luego `lexer.cpp`, líneas 117–156.

> “Falta una regla esencial: el trozo más largo, también llamada *maximal munch*. El método `next` comienza en el estado inicial y avanza mientras exista una transición. Cada vez que llega a un estado final guarda dos datos: `lastRule` y `lastPos`. No devuelve el primer fragmento válido; sigue explorando. Cuando ya no puede avanzar, regresa a la última aceptación guardada. Así, `contador123` se reconoce completo como identificador en lugar de cortar después de la primera letra. Si dos reglas aceptan exactamente el mismo trozo, la prioridad ya fue resuelta por el orden de las reglas durante la construcción del AFD. Si ninguna regla encaja, el lexer emite `TK_ERROR`, consume un carácter y continúa; de esa forma nunca queda atrapado.”

**Señalar:** líneas 129–140 y luego 142–154.

## 7:15–7:42 — Persona 2 — Del código descargado a la ejecución

**En pantalla:** `src/codegen.js`, líneas 265–299; luego volver a la cabecera de `lexer.cpp`, donde está el comando de compilación.

> “El generador incluye además un `main` de prueba. Puede leer todo el estándar de entrada o un archivo, crea el `Lexer` y llama a `tokenize`. El archivo se compila con `g++ -std=c++17 -O2 lexer.cpp -o lexer`. Es importante distinguir las dos fases: ModernFlex hace el trabajo costoso de construcción; el ejecutable generado solo recorre la entrada con tablas compactas.”

## 7:42–8:00 — Persona 2 — Cierre

**En pantalla:** volver a `assets/01-reglas-a-codigo.png`.

> “En resumen, ModernFlex convierte intención en ejecución: reglas regulares, un árbol, un autómata mínimo y finalmente C++ autónomo. El valor no está solo en reconocer tokens, sino en hacer visible y reutilizable toda la cadena que convierte teoría de compiladores en software.”

## Plan de recorte si se exceden los 8 minutos

Eliminar, en este orden:

1. La frase sobre el `main` de prueba en 7:15–7:42.
2. El ejemplo de la palabra reservada en 0:35–1:25.
3. La enumeración de los nodos del AST en 2:05–2:45.

No recortar el pipeline, las cuatro piezas del C++ ni *maximal munch*: son la columna vertebral de la historia.
