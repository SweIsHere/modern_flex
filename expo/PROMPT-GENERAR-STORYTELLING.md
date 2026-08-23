# Prompt maestro para generar la exposición

Copiar desde **“INICIO DEL PROMPT”** hasta **“FIN DEL PROMPT”** y entregarlo a la IA que construirá la presentación.

---

## INICIO DEL PROMPT

Actúa como diseñador senior de presentaciones técnicas y guionista de storytelling. Trabajas dentro del repositorio de **ModernFlex**. Debes inspeccionar los archivos mencionados, verificar las afirmaciones contra el código real y generar una presentación editable, visualmente pulida y lista para una exposición grabada.

### Objetivo

Crea una exposición de aproximadamente **8 minutos**, dividida entre **dos personas**, que explique ModernFlex como una historia de transformación:

> Una persona describe tokens con reglas legibles. El sistema convierte esas reglas en datos deterministas y finalmente empaqueta esos datos en un lexer C++ autónomo.

La exposición **no es una presentación de código fuente**. No proyectes funciones completas, capturas de código, tablas de transiciones ni grafos técnicos densos. Explica la arquitectura mediante contratos simples:

```text
Este módulo recibe X → realiza Y → devuelve Z → Z permite que el siguiente módulo haga W.
```

La tesis que debe recordar la audiencia es:

> ModernFlex no traduce una regex directamente a líneas de C++. Primero la convierte en un modelo determinista; después `codegen.js` serializa ese modelo como un programa autónomo.

### Entregables

Genera dentro de `expo/`:

1. Una presentación editable 16:9 llamada `ModernFlex-Storytelling.pptx`.
2. Un guion sincronizado llamado `GUION-STORYTELLING.md` con:
   - tiempo por diapositiva;
   - persona que habla;
   - texto palabra por palabra;
   - indicaciones breves de qué señalar o animar.
3. Notas del presentador dentro del PPTX, coherentes con el guion.

Si tu entorno no puede producir un `.pptx`, entrega en su lugar una especificación completa por diapositiva que otra herramienta pueda convertir sin tomar decisiones adicionales. No sustituyas la presentación por una explicación genérica.

### Contexto verificado del proyecto

ModernFlex es una aplicación web estática. Se abre desde `index.html`, no tiene backend ni manifiesto de paquetes y no necesita servidor para funcionar.

Permite:

- definir reglas léxicas con nombre, expresión regular y acción `emit` o `skip`;
- ordenar reglas, donde el orden resuelve empates de prioridad;
- validar y compilar las expresiones;
- probar la tokenización en el navegador;
- generar y descargar un único `lexer.cpp` compatible con C++17.

El único output de producto que importa en esta exposición es el **código C++ generado**. El AFN y el AFD no minimizado existen como etapas internas; no se exportan como producto. No introduzcas generadores de diagramas o tablas de output que ya no forman parte del enfoque actual.

### Arquitectura que debes contar

Usa `expo/ARQUITECTURA-PARA-EXPO.md` como fuente narrativa principal. Verifica los detalles importantes contra los módulos reales.

#### 1. `src/examples.js` — catálogo de proyectos

- Recibe: nada externo; contiene datos embebidos.
- Hace: define proyectos de ejemplo y un proyecto inicial.
- Devuelve: `MF.examples` y `MF.blankProject`.
- Ayuda a: `app.js` a iniciar una demostración sin servidor ni configuración manual.

Es un componente secundario. Puede aparecer en el mapa general, pero no necesita una diapositiva propia.

#### 2. `src/app.js` — editor y orquestador

- Recibe: acciones del usuario, un proyecto JSON, opciones y texto de prueba.
- Hace: mantiene el estado, conserva el orden de reglas, coordina recompilación, prueba, persistencia y descarga.
- Llama a: `DFA.compile`, `DFA.tokenize` y `CODEGEN.generate`.
- Devuelve a la interfaz: diagnósticos, métricas, tokens de prueba y el string C++.
- Ayuda a: conectar la intención del usuario con los motores especializados.

No digas que `app.js` construye el autómata: solo organiza el flujo.

#### 3. `src/regex.js` — parser de expresiones

- Recibe: una expresión regular como string.
- Hace: valida su gramática mediante descenso recursivo y normaliza conjuntos de caracteres.
- Devuelve: un AST, conjuntos normalizados o un error con posición.
- Ayuda a: `dfa.js` a trabajar con una estructura formal, no con texto crudo.

La precedencia real es:

```text
alternativa → concatenación → repetición → átomo
```

Los nodos posibles incluyen `alt`, `cat`, `set`, `star`, `plus`, `opt`, `rep` y `eps`.

#### 4. `src/dfa.js` — compilador y simulador

- Recibe para compilar: lista ordenada de reglas activas.
- Llama internamente a: `regex.parse` para cada expresión.
- Hace:
  1. construye clases equivalentes del alfabeto;
  2. crea un AFN con Thompson;
  3. crea un AFD mediante subconjuntos;
  4. minimiza el AFD con Hopcroft.
- Devuelve públicamente: reglas activas, alfabeto, AFD mínimo, métricas, errores y advertencias.
- Ayuda a: alimentar tanto el probador como el generador de C++.

Para probar:

- recibe el modelo compilado y un texto;
- ejecuta *maximal munch* o regla del trozo más largo;
- si dos reglas aceptan la misma longitud, gana la regla con menor índice;
- devuelve tokens con lexema, línea y columna.

El concepto importante es que **probador y generador reutilizan el mismo AFD mínimo**.

#### 5. `src/codegen.js` — generador de C++

- Recibe: `compiled.rules`, `compiled.alphabet`, `compiled.min` y opciones como nombre de clase y modo de entrada.
- Hace: serializa el modelo; no vuelve a interpretar expresiones regulares.
- Devuelve: un string que contiene una unidad C++17 completa.
- Ayuda a: producir un artefacto descargable que ya no depende del navegador.

El C++ generado contiene conceptualmente:

- `TokenType`;
- mapa byte → clase de carácter;
- matriz estado × clase → estado destino;
- aceptación por estado;
- regla → token o descarte;
- estructura `Token`;
- clase `Lexer` con `next()` y `tokenize()`;
- un `main` de prueba.

Explica estas piezas como bloques de datos y responsabilidad, no como código proyectado.

#### 6. `lexer.cpp` — lexer autónomo

- Recibe: texto desde entrada estándar o desde un archivo.
- Hace: recorre las tablas generadas, conserva la última aceptación y omite las reglas `skip`.
- Devuelve: tokens con lexema, línea y columna, además de errores léxicos.
- Ayuda a: usar el analizador fuera de ModernFlex.

Se compila con:

```text
g++ -std=c++17 -O2 lexer.cpp -o lexer
```

Después de generado no requiere JavaScript, expresiones regulares ni algoritmos de construcción de autómatas.

### Mapa arquitectónico obligatorio

Incluye una diapositiva con un mapa de seis capacidades. Hazlo con formas editables, pocos textos y flechas claras:

```text
Catálogo de ejemplos ──→ Editor / app.js
                              │
                              ├──→ Motor / dfa.js ──→ Parser / regex.js
                              │          │
                              │          └──→ AFD mínimo reutilizable
                              │
                              └──→ Generador / codegen.js ──→ Lexer C++ autónomo
```

Aclara visualmente que `dfa.js` inicia la llamada a `regex.js`, y que `app.js` entrega el modelo final a `codegen.js`. No dibujes bases de datos, APIs, servidores o servicios externos inexistentes.

### Storytelling

Construye la narración en tres actos:

#### Acto 1 — La intención humana

Problema: escribir a mano todas las condiciones de un lexer es frágil. El usuario quiere expresar intención con reglas simples. `app.js` reúne esa intención y conserva el orden.

#### Acto 2 — La fábrica de determinismo

Las regex pasan de texto a AST y luego por un embudo formal:

```text
reglas → AST → clases → AFN → AFD → AFD mínimo
```

El momento de revelación es que el resultado importante no es un dibujo del autómata, sino un conjunto compacto de datos reutilizables.

#### Acto 3 — La independencia

`codegen.js` empaqueta esos datos. El `lexer.cpp` resultante funciona fuera del navegador y ejecuta el reconocimiento con tablas y *maximal munch*.

Usa como metáfora visual coherente una **fábrica o línea de ensamblaje de determinismo**: reglas como materia prima, parser como intérprete, motor como refinador y generador como empaquetador. La metáfora debe ayudar a entender, no reemplazar la explicación técnica.

### Estructura sugerida: 9 diapositivas

Puedes ajustar el número únicamente si conservas el ritmo de 8 minutos y todos los contratos importantes.

| # | Tiempo | Persona | Función narrativa | Contenido mínimo |
|---|---:|---|---|---|
| 1 | 0:00–0:35 | Persona 1 | Gancho | “Una regex no se convierte directamente en C++”. Promesa del recorrido completo. |
| 2 | 0:35–1:15 | Persona 1 | Presentar el sistema | Mapa de seis capacidades y dos momentos: generación en navegador y ejecución en C++. |
| 3 | 1:15–2:00 | Persona 1 | La intención | Contrato de `app.js`: recibe proyecto y acciones, ordena el flujo, no compila por sí mismo. |
| 4 | 2:00–2:45 | Persona 1 | Comprender las reglas | Contrato de `regex.js`: string → AST validado. Mostrar una transformación conceptual, no código. |
| 5 | 2:45–4:00 | Persona 1 | El embudo | Contrato de `dfa.js`, cuatro transformaciones, prioridad y AFD mínimo. Terminar con el relevo. |
| 6 | 4:00–4:45 | Persona 2 | Probar el modelo | El mismo AFD mínimo recibe texto y devuelve tokens; *maximal munch* y desempate. |
| 7 | 4:45–5:45 | Persona 2 | Empaquetar | Contrato de `codegen.js`: recibe el modelo final y lo convierte en bloques C++ constantes. |
| 8 | 5:45–7:05 | Persona 2 | Ejecutar | Contrato de `lexer.cpp`: entrada → recorrido por tablas → tokens; error y `skip`. |
| 9 | 7:05–8:00 | Persona 2 | Resolver la historia | Separación generación/ejecución, independencia y resumen end-to-end. |

**Persona 1 es quien solicita esta presentación.** Su parte debe durar aproximadamente 4 minutos y terminar entregando a Persona 2 un AFD mínimo ya listo. Persona 2 explica la reutilización, serialización y ejecución autónoma.

### Recursos disponibles

Todos están dentro del repositorio. Reutilízalos cuando aporten a la historia; no es obligatorio usar todos.

#### Recursos visuales principales

- `expo/assets/01-reglas-a-codigo.png`: imagen de apertura o cierre; representa reglas que se transforman en código.
- `expo/assets/02-pipeline-compilacion.svg`: pipeline de compilación. Prefiere el SVG por nitidez; existe también PNG.
- `expo/assets/03-anatomia-cpp.svg`: anatomía conceptual del C++ generado. Prefiere el SVG; existe también PNG.
- `expo/assets/04-trozo-mas-largo.png`: apoyo para explicar *maximal munch*.
- `expo/assets/05-prioridad-reglas.png`: apoyo para explicar el desempate por orden.
- `expo/assets/06-cpp-independiente.png`: separación entre tiempo de generación y tiempo de ejecución.
- `diagrama-proceso-lexer-cpp.png`: recurso alternativo; úsalo solo si visualmente encaja y no duplica el mapa principal.

#### Fuentes documentales

- `expo/ARQUITECTURA-PARA-EXPO.md`: fuente narrativa principal.
- `.ai/architecture/architecture.json`: mapa RAF validado, con seis componentes, cinco conexiones y tres escenarios.
- `index.html`: punto de entrada y orden real de carga.
- `src/app.js`, `src/examples.js`, `src/regex.js`, `src/dfa.js`, `src/codegen.js`: implementación real.
- `lexer.cpp`: ejemplo del artefacto producido.
- `expo/GUION-8-MIN.md`: puede servir para rescatar hechos técnicos y estimaciones de tiempo, pero **su formato de mostrar código queda reemplazado por este prompt**.

#### Capturas de código

`expo/code/carbon1.png` a `carbon6.png` existen como referencia histórica. **No las uses como contenido principal ni construyas diapositivas alrededor de ellas.** La exposición actual explica arquitectura y flujo, no líneas de código. Si consideras imprescindible usar una, limítala a una miniatura ambiental sin exigir que la audiencia la lea.

### Dirección visual obligatoria

Formato: 16:9, oscuro, técnico, elegante y legible desde una pantalla compartida.

Paleta:

- Fondo principal: `#0D0F17`.
- Fondo secundario: `#121520`.
- Superficie: `#171A27`.
- Superficie elevada: `#1D2030`.
- Texto principal: `#ECECF1`.
- Texto secundario: `#9B9DAA`.
- Texto tenue: `#606474`.
- Ámbar de acción: `#F4A623`.
- Ámbar suave: `#FFC15A`.
- Violeta ambiental: `#8B6CFF`.
- Teal complementario: `#79C9BE`.
- Éxito: `#76C76B`.
- Error: `#ED6A6A`.

Bordes:

- sutil: blanco al 7 %;
- fuerte: blanco al 11 %;
- activo: ámbar al 45 %.

Tipografía:

- Interfaz y títulos: Bahnschrift; fallback Aptos.
- Datos técnicos breves: Cascadia Code, JetBrains Mono o Consolas.

Uso de acentos:

- El ámbar indica únicamente el paso activo, ejecución o resultado importante.
- El violeta crea contexto ambiental y representa arquitectura o transformación.
- El teal identifica entradas, contratos o información complementaria.
- El verde se reserva para el artefacto final operativo.

Evita estética genérica de IA, exceso de gradientes, tarjetas repetidas sin jerarquía, iconos decorativos y párrafos largos. Cada diapositiva debe sostener una sola idea.

### Lenguaje visual recomendado

- Usa diagramas progresivos de entrada → proceso → salida.
- Representa los contratos como cápsulas o paquetes de datos, no como código.
- Mantén visible una línea de progreso del recorrido completo y resalta solo el paso actual en ámbar.
- Haz que el AFD mínimo se vea como un paquete compacto que se bifurca hacia **Probador** y **Generador C++**.
- En la diapositiva de C++, usa bloques conceptuales: `tokens`, `clases`, `transiciones`, `aceptación`, `motor`.
- En la última diapositiva, separa físicamente “Navegador: construir una vez” y “C++: ejecutar muchas veces”.

### Reglas de contenido

- Escribe en español natural, con precisión técnica pero comprensible para estudiantes de compiladores.
- No uses más de 25–35 palabras visibles por diapositiva, aparte de etiquetas cortas.
- El detalle vive en las notas del presentador.
- Introduce los términos AST, AFN, AFD, Thompson, subconjuntos y Hopcroft solo cuando aporten al recorrido.
- Define *maximal munch* en lenguaje simple: “seguir mientras se pueda y volver a la última aceptación”.
- Explica que la prioridad por orden se usa únicamente cuando dos reglas aceptan la misma longitud.
- No afirmes que el C++ contiene regex ni que construye autómatas al ejecutarse.
- No inventes servicios, base de datos, API, framework, Node.js o backend.
- No centres la exposición en métricas de cantidad de estados.
- No muestres el grafo del autómata ni una tabla de transiciones completa.
- No añadas información no verificable. Si encuentras una contradicción, manda el código real sobre documentos antiguos.

### Calidad del guion

El guion debe:

- sonar hablado, no leído desde documentación;
- enlazar cada módulo con el siguiente mediante causa y efecto;
- contener una frase de transición clara al cambiar de persona;
- mantener equilibrio aproximado de 4:00 por persona;
- cerrar retomando la promesa de la primera diapositiva;
- incluir un recorte de emergencia de 20–30 segundos por si el ensayo supera el tiempo.

Evita frases como “aquí vemos código” o enumeraciones sin propósito. Prefiere frases como:

> “`regex.js` recibe un patrón que todavía es texto. Lo valida y devuelve un árbol; gracias a ese árbol, `dfa.js` ya puede construir estados sin volver a interpretar caracteres sueltos.”

### Validación final

Antes de entregar:

1. Comprueba que todas las diapositivas se renderizan y no tienen desbordes.
2. Confirma que la duración total del guion esté entre 7:40 y 8:20.
3. Verifica que Persona 1 y Persona 2 tengan tiempos similares.
4. Confirma que no haya diapositivas cuyo contenido central sea código fuente.
5. Verifica que los seis componentes y sus dependencias estén representados correctamente.
6. Confirma que el relato termina en el output `lexer.cpp` y no en un grafo o tabla.
7. Entrega un resumen de archivos creados y cualquier recurso nuevo generado.

## FIN DEL PROMPT
