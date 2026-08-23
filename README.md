# ModernFlex

**Generador visual de analizadores léxicos.** Armas las reglas con botones, ves el autómata trabajar en vivo y descargas un `lexer.cpp` autocontenido que compila con `g++` sin dependencias.

Todo corre en el navegador: es HTML + JavaScript plano, sin build, sin `npm install`, sin servidor.

---

## 🎥 Video de presentación

<video src="https://github.com/SweIsHere/modern_flex/raw/expo/VIDEO.mp4" controls width="100%"></video>

> Si el reproductor no carga en tu visor de Markdown, abre el archivo directamente: **[VIDEO.mp4](VIDEO.mp4)**

---

## 🧬 Cómo entran tus reglas al `.cpp`

Esta es la parte central del proyecto: **el `.cpp` no se escribe a mano ni se rellena con plantillas de texto**. Lo que el usuario escribe en la interfaz se convierte en un autómata, y el autómata se convierte en **tablas de números** que se incrustan en el código C++.

![Proceso del lexer a C++](diagrama-proceso-lexer-cpp.png)

### El recorrido, paso a paso

| # | Etapa | Archivo | Qué produce |
|---|-------|---------|-------------|
| 1 | El usuario escribe la regla | [index.html](index.html) | `{ name, regex, action }` |
| 2 | Parseo de la expresión regular | [src/regex.js](src/regex.js) | AST de la regex |
| 3 | Clases de equivalencia | [src/dfa.js:19](src/dfa.js#L19) | alfabeto comprimido (0–255 → *n* clases) |
| 4 | Thompson | [src/dfa.js:95](src/dfa.js#L95) | AFN con transiciones ε |
| 5 | Construcción de subconjuntos | [src/dfa.js:193](src/dfa.js#L193) | AFD determinista |
| 6 | Hopcroft | [src/dfa.js:244](src/dfa.js#L244) | **AFD mínimo** |
| 7 | Emisión de código | [src/codegen.js:46](src/codegen.js#L46) | `lexer.cpp` |

**1. La regla nace en el panel izquierdo.** Cada regla es un objeto con tres datos: un *nombre de token*, una *expresión regular* (construida con las fichas de la paleta, no tecleada) y una *acción*: `emit` (emitir el token) o `skip` (descartarlo, como los espacios).

```js
{ name: 'IDENTIFICADOR', regex: '[a-zA-Z_][a-zA-Z0-9_]*', action: 'emit' }
```

**2. `regex.js` la convierte en un árbol.** El parser recorre la expresión y devuelve un AST donde cada hoja es un *conjunto de caracteres* (rangos de bytes), no un carácter suelto.

**3. `dfa.js` fusiona los caracteres que se comportan igual.** Si `a`, `b`, …, `z` siempre aparecen juntas en todas las reglas, no hacen falta 26 columnas: son **una sola clase de equivalencia**. Por eso el `.cpp` generado tiene tablas diminutas aunque el alfabeto sea de 256 bytes.

**4–6. Thompson → subconjuntos → Hopcroft.** Todas las reglas se unen en **un solo autómata** (por eso el orden importa: el estado final recuerda *qué regla, la de menor índice*, lo aceptó), se determiniza y se minimiza.

**7. `codegen.js` vuelca el autómata mínimo como arreglos `static const`.** Aquí es donde tus reglas literalmente *entran* al C++:

| Lo que pusiste en la interfaz | Dónde aparece en el `.cpp` |
|---|---|
| Nombre de cada regla con `emit` | `enum TokenType { TK_IDENTIFICADOR, … }` y `kTokenName[]` |
| Las reglas y su regex | comentario de cabecera *"Reglas (en orden de prioridad)"* |
| Los caracteres que usan tus regex | `kCharClass[256]` — byte → clase de equivalencia |
| La forma del autómata | `kTrans[estado][clase]` — la tabla de transiciones |
| Qué regla reconoce cada estado final | `kAccept[estado]` |
| La acción `emit` / `skip` | `kRuleToken[regla]` — vale `-1` si la regla descarta |
| El campo *clase* de la barra de salida | nombre de la clase C++ (`class Lexer { … }`) |
| El selector *entrada* (`todo el texto` / `una línea`) | cómo lee `main()` de `stdin` |

El motor de recorrido (`Lexer::next()`) es **siempre el mismo código**: avanza mientras haya transición, recuerda la última posición aceptada y aplica la regla del **trozo más largo**; ante un empate gana la regla que esté **más arriba** en la lista. Lo único que cambia entre un proyecto y otro son los números de las tablas.

```cpp
// Ejemplo real de la salida: una sola regla `letras ::= [a-z]`
static const short kTrans[kStateCount][kClassCount] = {
    {  -1,   1 },   // estado   0
    {  -1,  -1 }    // estado   1  letras
};
static const short kAccept[kStateCount] = { -1,   0 };
static const short kRuleToken[1]        = {  0 };   // 0 = emite, -1 = descarta
```

---

## 🚀 Uso

### 1. Abrir la aplicación

```bash
git clone https://github.com/SweIsHere/modern_flex.git
cd modern_flex
```

Abre **`index.html`** con doble clic. No hace falta nada más — funciona bajo `file://`.

### 2. Definir las reglas

* **Reglas** (panel izquierdo): `+ Nueva regla` crea una entrada. **El orden decide los empates**, así que las palabras reservadas van antes que los identificadores.
* **Expresión regular** (panel central): se arma **haciendo clic en la paleta** (letras, dígitos, símbolos, clases, operadores, cuantificadores). La cinta muestra cada ficha por separado y se navega con `◀ ▶ ⇤ ⇥ ⌫`.
  * `Texto literal` inserta una palabra ya escapada (ideal para `while`, `return`, …).
  * `Conjunto` abre una cuadrícula de caracteres y genera el `[…]`, con opción de negar.
  * `{n,m}` repite la ficha anterior entre *n* y *m* veces.
* **Al reconocerlo**: `emitir token` o `descartar` (espacios y comentarios).

Sintaxis soportada: `|` `*` `+` `?` `{n,m}` `( )` `[ ]` `[^ ]` `.` `\d \D \w \W \s \S \xHH` y escapes simples. El universo son los bytes `0..255`; `.` no incluye `\n`; el máximo de repetición es 100.

### 3. Probar sin compilar

Pestaña **Probador**: escribes un texto y ves cómo el autómata lo parte en tokens, con línea, columna y errores léxicos marcados en rojo. La barra inferior reporta estados del AFN, del AFD, del mínimo y las clases de caracteres, además de advertencias útiles (*"esta regla nunca se activa"*, *"acepta la cadena vacía"*).

### 4. Generar y compilar

Pestaña **Código C++** → botón **`Descargar lexer.cpp`** (o `Ctrl+S`). Luego:

```bash
g++ -std=c++17 -O2 lexer.cpp -o lexer

./lexer                 # lee de la entrada estándar
./lexer fuente.txt      # lee un archivo
```

Salida del programa generado:

```
#    TOKEN             LEXEMA                  LINEA  COL
----------------------------------------------------------
1    IDENTIFICADOR     total                   1      1
2    ASIGNA            =                       1      7
3    ENTERO            42                      1      9
----------------------------------------------------------
3 token(s), 0 error(es) lexico(s)
```

El programa devuelve `0` si no hubo errores léxicos y `1` si los hubo.

### 5. Guardar el trabajo

* **Guardar** descarga el proyecto como `.json`; **Abrir…** lo vuelve a cargar.
* Además, todo se autoguarda en `localStorage`, así que al reabrir `index.html` sigues donde lo dejaste.
* **Ejemplos** carga proyectos ya armados: **Calculadora**, **Mini-C**, **JSON** y **Placas y fechas**.

---

## 📂 Estructura

```
modern_flex/
├── index.html                      # la interfaz completa
├── src/
│   ├── regex.js                    # conjuntos de caracteres + parser de regex → AST
│   ├── dfa.js                      # alfabeto, Thompson, subconjuntos, Hopcroft, simulador
│   ├── codegen.js                  # AFD mínimo → lexer.cpp
│   ├── examples.js                 # proyectos de ejemplo embebidos
│   ├── app.js                      # interfaz: paleta, cinta, reglas, probador, guardado
│   └── styles.css
├── lexer.cpp                       # ejemplos de salida generada
├── diagrama-proceso-lexer-cpp.png
├── VIDEO.mp4
└── ModernFlex-exposicion-universitaria.pptx
```

### Formato del proyecto `.json`

```json
{
  "name": "Mi lenguaje",
  "options": { "className": "Lexer", "inputMode": "all" },
  "sample": "total = conteo + 42",
  "rules": [
    { "name": "ESPACIO",       "regex": "[ \\t\\r\\n]+",        "action": "skip", "enabled": true },
    { "name": "IDENTIFICADOR", "regex": "[a-zA-Z_][a-zA-Z0-9_]*", "action": "emit", "enabled": true }
  ]
}
```

---

## ⚠️ Límites conocidos

* Alfabeto de **bytes 0–255**: no hay soporte Unicode multibyte (el probador ignora caracteres por encima de 255).
* Sin *lookahead*, anclas (`^` `$` fuera de `[]`), grupos de captura ni referencias hacia atrás — es un generador léxico, no un motor de regex de propósito general.
* Una regla que acepta la cadena vacía se ignora al generar, para no dejar el analizador en bucle.
* Repeticiones `{n,m}` limitadas a 100.
