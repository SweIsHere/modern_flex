# Arquitectura narrativa de ModernFlex

Este documento explica el código por contratos: **qué recibe cada módulo, qué hace y qué devuelve**. No está pensado para proyectar código fuente.

## Idea central

ModernFlex separa dos momentos:

1. En el navegador, transforma reglas humanas en un **AFD mínimo**.
2. Después, serializa ese modelo como un **lexer C++ autónomo**.

```text
Usuario
  → app.js
  → dfa.js
  → regex.js
  → AFD mínimo
  → codegen.js
  → lexer.cpp
  → tokens
```

El recorrido hacia `regex.js` es una llamada interna de `dfa.js`: el motor necesita comprender cada expresión antes de construir los autómatas.

## Qué hace cada archivo

| Módulo | Recibe | Hace | Devuelve | ¿Para qué sirve después? |
|---|---|---|---|---|
| `src/examples.js` | Nada externo; contiene datos embebidos | Define proyectos de demostración y un proyecto inicial | `MF.examples` y `MF.blankProject` | Permite empezar sin servidor ni configuración manual |
| `src/app.js` | Acciones del usuario, proyecto JSON y texto de prueba | Mantiene el estado, ordena llamadas, presenta resultados y maneja archivos | Reglas ordenadas, opciones y solicitudes para los motores | Conecta la interfaz con compilación, prueba y generación |
| `src/regex.js` | Una expresión regular como string | Valida la gramática y construye un árbol por precedencia | AST, conjuntos normalizados o un error con posición | Da a `dfa.js` una estructura que puede convertir en autómata |
| `src/dfa.js` | Lista ordenada de reglas; para probar, también texto | Construye el alfabeto, AFN, AFD y AFD mínimo; también ejecuta maximal munch | `{ rules, alphabet, min, stats }`, diagnósticos o tokens | El AFD mínimo alimenta tanto el probador como el generador C++ |
| `src/codegen.js` | Modelo compilado y opciones del proyecto | Convierte reglas, clases y transiciones en enums, tablas y una clase `Lexer` | Un string con una unidad C++17 completa | `app.js` lo muestra, copia o descarga como `lexer.cpp` |
| `lexer.cpp` | Texto estándar o un archivo | Recorre las tablas, conserva la última aceptación y omite reglas `skip` | Tokens con lexema, línea y columna; errores léxicos | Puede integrarse o ejecutarse sin la aplicación web |

## Flujo 1: compilar las reglas

### 1. `app.js` prepara el contrato

Recibe del usuario una lista como:

```text
nombre + regex + acción emit/skip + posición en la lista
```

El orden no es presentación: se convierte en la prioridad usada para desempatar reglas.

### 2. `dfa.js` coordina la compilación

`DFA.compile(rules)` descarta reglas deshabilitadas, valida que tengan regex y llama al parser para cada regla activa.

### 3. `regex.js` entiende cada patrón

El parser convierte texto como `[a-zA-Z_][a-zA-Z0-9_]*` en un AST. La jerarquía `alternativa → concatenación → repetición → átomo` fija la precedencia sin necesitar paréntesis artificiales.

### 4. `dfa.js` transforma el AST

La secuencia interna es:

```text
AST
  → clases de equivalencia del alfabeto
  → AFN de Thompson
  → AFD por subconjuntos
  → AFD mínimo con Hopcroft
```

El resultado público conserva únicamente lo que necesitan los consumidores:

```text
rules + alphabet + min + stats
```

El AFN y el AFD intermedio quedan como pasos temporales.

## Flujo 2: probar antes de exportar

`app.js` entrega a `DFA.tokenize` el modelo compilado y el texto de prueba. El simulador:

1. avanza mientras existan transiciones;
2. recuerda la última regla aceptada;
3. devuelve el trozo más largo;
4. si dos reglas empatan, conserva la que apareció primero;
5. reporta lexema, línea y columna.

La prueba no construye otro motor: reutiliza el mismo AFD mínimo que luego se serializa en C++.

## Flujo 3: producir el lexer C++

`CODEGEN.generate(compiled, options)` recibe:

- las reglas activas;
- el mapa byte → clase de carácter;
- la matriz de transiciones del AFD mínimo;
- la regla aceptada por estado;
- el nombre de la clase y el modo de entrada.

Con eso genera:

- el `enum TokenType`;
- las tablas `kCharClass`, `kTrans`, `kAccept` y `kRuleToken`;
- la estructura `Token`;
- la clase `Lexer` con `next()` y `tokenize()`;
- un `main` de prueba.

La idea para explicar es: **el generador no vuelve a interpretar regex**. Solo serializa un modelo que ya fue validado, determinizado y minimizado.

## Frase de cierre

> ModernFlex no traduce una regex directamente a líneas de C++. Primero la convierte en datos deterministas; después `codegen.js` empaqueta esos datos como un programa autónomo.

## Distribución sugerida entre dos personas

### Persona 1

- Problema y contrato de reglas.
- Papel de `app.js` como orquestador.
- `regex.js`: string → AST.
- `dfa.js`: AST → AFD mínimo.
- Prueba en navegador y regla del trozo más largo.

### Persona 2

- Contrato final que recibe `codegen.js`.
- Serialización de tablas y tokens.
- Funcionamiento del `Lexer::next()` generado.
- Independencia del `lexer.cpp`.
- Demostración o conclusión.
