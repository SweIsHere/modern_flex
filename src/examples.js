/* ============================================================================
 * ModernFlex · src/examples.js
 * Proyectos de ejemplo listos para cargar (van embebidos para que la
 * aplicación funcione abriendo index.html directamente, sin servidor).
 * ==========================================================================*/
(function (global) {
  'use strict';

  var raw = String.raw;

  var EXAMPLES = [
    {
      id: 'calculadora',
      name: 'Calculadora',
      summary: 'Números, variables y operadores aritméticos.',
      options: { className: 'Lexer', inputMode: 'line' },
      sample: 'area = (3 + 4.5) * radio / 2.0e1',
      rules: [
        { name: 'ESPACIO',       regex: raw`[ \t\r\n]+`, action: 'skip' },
        { name: 'REAL',          regex: raw`[0-9]+\.[0-9]+([eE][+\-]?[0-9]+)?`, action: 'emit' },
        { name: 'ENTERO',        regex: raw`[0-9]+`, action: 'emit' },
        { name: 'IDENTIFICADOR', regex: raw`[a-zA-Z_][a-zA-Z0-9_]*`, action: 'emit' },
        { name: 'SUMA',          regex: raw`\+`, action: 'emit' },
        { name: 'RESTA',         regex: raw`\-`, action: 'emit' },
        { name: 'MULTIPLICA',    regex: raw`\*`, action: 'emit' },
        { name: 'DIVIDE',        regex: raw`/`, action: 'emit' },
        { name: 'POTENCIA',      regex: raw`\^`, action: 'emit' },
        { name: 'ASIGNA',        regex: raw`=`, action: 'emit' },
        { name: 'PAR_IZQ',       regex: raw`\(`, action: 'emit' },
        { name: 'PAR_DER',       regex: raw`\)`, action: 'emit' },
        { name: 'COMA',          regex: raw`,`, action: 'emit' }
      ]
    },
    {
      id: 'mini-c',
      name: 'Mini-C',
      summary: 'Palabras reservadas, cadenas, comentarios y operadores.',
      options: { className: 'Lexer', inputMode: 'all' },
      sample: 'int main() {\n    /* suma los primeros n enteros */\n    int n = 10, total = 0;\n    while (n > 0) {\n        total += n;   // acumula\n        n = n - 1;\n    }\n    printf("total = %d\\n", total);\n    return 0;\n}',
      rules: [
        { name: 'COMENTARIO_LINEA',  regex: raw`//[^\n]*`, action: 'skip' },
        { name: 'COMENTARIO_BLOQUE', regex: raw`/\*([^*]|\*+[^*/])*\*+/`, action: 'skip' },
        { name: 'ESPACIO',           regex: raw`[ \t\r\n]+`, action: 'skip' },
        { name: 'RESERVADA',         regex: raw`int|float|char|void|if|else|while|for|do|return|break|continue|struct`, action: 'emit' },
        { name: 'IDENTIFICADOR',     regex: raw`[a-zA-Z_][a-zA-Z0-9_]*`, action: 'emit' },
        { name: 'REAL',              regex: raw`[0-9]+\.[0-9]+`, action: 'emit' },
        { name: 'ENTERO',            regex: raw`[0-9]+`, action: 'emit' },
        { name: 'CADENA',            regex: raw`"([^"\\\n]|\\.)*"`, action: 'emit' },
        { name: 'CARACTER',          regex: raw`'([^'\\\n]|\\.)'`, action: 'emit' },
        { name: 'OP_RELACIONAL',     regex: raw`==|!=|<=|>=|<|>`, action: 'emit' },
        { name: 'OP_LOGICO',         regex: raw`&&|\|\||!`, action: 'emit' },
        { name: 'OP_ASIGNACION',     regex: raw`=|\+=|\-=|\*=|/=`, action: 'emit' },
        { name: 'OP_ARITMETICO',     regex: raw`\+|\-|\*|/|%`, action: 'emit' },
        { name: 'PUNTUACION',        regex: raw`;|,|\(|\)|\{|\}|\[|\]`, action: 'emit' }
      ]
    },
    {
      id: 'json',
      name: 'JSON',
      summary: 'La gramática léxica completa de JSON en diez reglas.',
      options: { className: 'JsonLexer', inputMode: 'all' },
      sample: '{\n  "curso": "Compiladores",\n  "creditos": 4,\n  "activo": true,\n  "notas": [15.5, 18, 12.75],\n  "docente": null\n}',
      rules: [
        { name: 'ESPACIO',    regex: raw`[ \t\r\n]+`, action: 'skip' },
        { name: 'CADENA',     regex: raw`"([^"\\]|\\["\\/bfnrt]|\\u[0-9a-fA-F]{4})*"`, action: 'emit' },
        { name: 'NUMERO',     regex: raw`\-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+\-]?[0-9]+)?`, action: 'emit' },
        { name: 'LITERAL',    regex: raw`true|false|null`, action: 'emit' },
        { name: 'LLAVE_IZQ',  regex: raw`\{`, action: 'emit' },
        { name: 'LLAVE_DER',  regex: raw`\}`, action: 'emit' },
        { name: 'COR_IZQ',    regex: raw`\[`, action: 'emit' },
        { name: 'COR_DER',    regex: raw`\]`, action: 'emit' },
        { name: 'DOS_PUNTOS', regex: raw`:`, action: 'emit' },
        { name: 'COMA',       regex: raw`,`, action: 'emit' }
      ]
    },
    {
      id: 'placas',
      name: 'Placas y fechas',
      summary: 'Formatos de longitud fija: buen ejemplo de {n,m}.',
      options: { className: 'Lexer', inputMode: 'line' },
      sample: 'ABC-123 el 05/09/2026 a las 14:30 con DNI 70123456',
      rules: [
        { name: 'ESPACIO', regex: raw`[ \t\r\n]+`, action: 'skip' },
        { name: 'PLACA',   regex: raw`[A-Z]{3}\-[0-9]{3}`, action: 'emit' },
        { name: 'FECHA',   regex: raw`[0-9]{2}/[0-9]{2}/[0-9]{4}`, action: 'emit' },
        { name: 'HORA',    regex: raw`[0-9]{1,2}:[0-9]{2}`, action: 'emit' },
        { name: 'DNI',     regex: raw`[0-9]{8}`, action: 'emit' },
        { name: 'PALABRA', regex: raw`[a-zA-Z]+`, action: 'emit' },
        { name: 'NUMERO',  regex: raw`[0-9]+`, action: 'emit' }
      ]
    }
  ];

  var BLANK = {
    name: 'Proyecto sin título',
    options: { className: 'Lexer', inputMode: 'all' },
    sample: 'total = conteo + 42',
    rules: [
      { name: 'ESPACIO',       regex: raw`[ \t\r\n]+`, action: 'skip' },
      { name: 'IDENTIFICADOR', regex: raw`[a-zA-Z_][a-zA-Z0-9_]*`, action: 'emit' },
      { name: 'ENTERO',        regex: raw`[0-9]+`, action: 'emit' }
    ]
  };

  global.MF = global.MF || {};
  global.MF.examples = EXAMPLES;
  global.MF.blankProject = BLANK;
})(this);
