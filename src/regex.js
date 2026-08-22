/* ============================================================================
 * ModernFlex · src/regex.js
 * Analizador de expresiones regulares: separador de átomos (chips), parser
 * descendente recursivo y utilidades de conjuntos de caracteres.
 *
 * Gramática reconocida:
 *   alt    := cat ('|' cat)*
 *   cat    := rep*
 *   rep    := atom ('*' | '+' | '?' | '{n} | {n,} | {n,m}')*
 *   atom   := '(' alt ')' | '[' clase ']' | '.' | escape | carácter
 * ==========================================================================*/
(function (global) {
  'use strict';

  var MAXC = 255;              // universo de caracteres: bytes 0..255

  /* --------------------------------------------------------------------
   * Conjuntos de caracteres: lista ordenada y disjunta de pares [lo, hi]
   * ------------------------------------------------------------------*/

  function csNormalize(ranges) {
    var r = ranges.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var out = [];
    for (var i = 0; i < r.length; i++) {
      var lo = r[i][0], hi = r[i][1];
      if (lo > hi) continue;
      if (out.length && lo <= out[out.length - 1][1] + 1) {
        out[out.length - 1][1] = Math.max(out[out.length - 1][1], hi);
      } else {
        out.push([lo, hi]);
      }
    }
    return out;
  }

  function csChar(c) { return [[c, c]]; }
  function csRange(a, b) { return a <= b ? [[a, b]] : [[b, a]]; }
  function csUnion(a, b) { return csNormalize(a.concat(b)); }

  function csNeg(a) {
    var out = [], next = 0;
    for (var i = 0; i < a.length; i++) {
      if (a[i][0] > next) out.push([next, a[i][0] - 1]);
      next = Math.max(next, a[i][1] + 1);
    }
    if (next <= MAXC) out.push([next, MAXC]);
    return out;
  }

  function csHas(a, c) {
    for (var i = 0; i < a.length; i++) if (c >= a[i][0] && c <= a[i][1]) return true;
    return false;
  }

  function csKey(a) {
    return a.map(function (r) { return r[0] + '-' + r[1]; }).join(',');
  }

  function csSize(a) {
    return a.reduce(function (n, r) { return n + (r[1] - r[0] + 1); }, 0);
  }

  /** Nombre legible de un carácter para diagnósticos y código generado. */
  function charName(c) {
    switch (c) {
      case 9: return '\\t';
      case 10: return '\\n';
      case 11: return '\\v';
      case 12: return '\\f';
      case 13: return '\\r';
      case 32: return '␣';
      case 0: return '\\0';
    }
    if (c < 32 || c === 127) return '\\x' + c.toString(16).padStart(2, '0');
    if (c > 126) return '\\x' + c.toString(16).padStart(2, '0');
    return String.fromCharCode(c);
  }

  /** Etiqueta compacta de un conjunto: "a-z", "0-9,_", "otros". */
  function csLabel(ranges, maxParts) {
    maxParts = maxParts || 4;
    if (!ranges.length) return '∅';
    if (csSize(ranges) > 200) return 'otros';
    var parts = [];
    for (var i = 0; i < ranges.length && i < maxParts; i++) {
      var lo = ranges[i][0], hi = ranges[i][1];
      if (lo === hi) parts.push(charName(lo));
      else if (hi === lo + 1) parts.push(charName(lo) + ',' + charName(hi));
      else parts.push(charName(lo) + '-' + charName(hi));
    }
    if (ranges.length > maxParts) parts.push('…');
    return parts.join(',');
  }

  /* --------------------------------------------------------------------
   * Clases predefinidas y escapes
   * ------------------------------------------------------------------*/

  var CLASS_D = [[48, 57]];
  var CLASS_W = csNormalize([[48, 57], [65, 90], [95, 95], [97, 122]]);
  var CLASS_S = csNormalize([[9, 13], [32, 32]]);
  var ANY = csNeg([[10, 10]]);          // '.' = cualquier carácter menos \n

  var SIMPLE_ESCAPES = {
    n: 10, t: 9, r: 13, f: 12, v: 11, '0': 0, a: 7, b: 8, e: 27
  };

  function RegexError(message, pos) {
    this.name = 'RegexError';
    this.message = message;
    this.pos = pos;
  }
  RegexError.prototype = Object.create(Error.prototype);

  /* --------------------------------------------------------------------
   * splitAtoms: divide una expresión en "átomos" (las fichas de la cinta)
   * ------------------------------------------------------------------*/

  function splitAtoms(src) {
    var atoms = [], i = 0;
    while (i < src.length) {
      var c = src[i];
      if (c === '\\') {
        var len = 2;
        if (src[i + 1] === 'x') len = 4;
        atoms.push(src.substr(i, len));
        i += len;
      } else if (c === '[') {
        var j = i + 1;
        if (src[j] === '^') j++;
        if (src[j] === ']') j++;
        while (j < src.length && src[j] !== ']') {
          if (src[j] === '\\') j++;
          j++;
        }
        atoms.push(src.substring(i, Math.min(j + 1, src.length)));
        i = j + 1;
      } else if (c === '{') {
        var k = src.indexOf('}', i);
        if (k > 0 && /^\{\d+(,\d*)?\}$/.test(src.substring(i, k + 1))) {
          atoms.push(src.substring(i, k + 1));
          i = k + 1;
        } else {
          atoms.push(c);
          i++;
        }
      } else {
        atoms.push(c);
        i++;
      }
    }
    return atoms;
  }

  /** Clasifica un átomo para pintarlo en la cinta. */
  function atomKind(a) {
    if (a === '|' ) return 'alt';
    if (a === '(' || a === ')') return 'group';
    if (a === '*' || a === '+' || a === '?' || a[0] === '{') return 'quant';
    if (a[0] === '[' || a === '.' || a === '\\d' || a === '\\w' || a === '\\s' ||
        a === '\\D' || a === '\\W' || a === '\\S') return 'class';
    return 'literal';
  }

  /** Texto humano para el tooltip de cada ficha. */
  function atomTitle(a) {
    var map = {
      '|': 'unión (alternativa)', '(': 'inicio de grupo', ')': 'fin de grupo',
      '*': 'cero o más', '+': 'una o más', '?': 'opcional',
      '.': 'cualquier carácter salvo salto de línea',
      '\\d': 'dígito 0-9', '\\w': 'letra, dígito o _', '\\s': 'espacio en blanco',
      '\\D': 'no dígito', '\\W': 'no alfanumérico', '\\S': 'no espacio',
      '\\n': 'salto de línea', '\\t': 'tabulador', '\\r': 'retorno de carro'
    };
    if (map[a]) return map[a];
    if (a[0] === '{') return 'repetición ' + a;
    if (a[0] === '[') return 'conjunto ' + a;
    if (a[0] === '\\') return 'literal ' + a[1];
    return 'literal ' + a;
  }

  /* --------------------------------------------------------------------
   * Parser
   * ------------------------------------------------------------------*/

  function parse(src) {
    var i = 0;

    function peek() { return src[i]; }
    function eof() { return i >= src.length; }

    function parseAlt() {
      var node = parseCat();
      while (!eof() && peek() === '|') {
        i++;
        node = { t: 'alt', a: node, b: parseCat() };
      }
      return node;
    }

    function parseCat() {
      var node = null;
      while (!eof() && peek() !== '|' && peek() !== ')') {
        var r = parseRep();
        node = node ? { t: 'cat', a: node, b: r } : r;
      }
      return node || { t: 'eps' };
    }

    function parseRep() {
      var node = parseAtom();
      for (;;) {
        var c = peek();
        if (c === '*') { i++; node = { t: 'star', a: node }; }
        else if (c === '+') { i++; node = { t: 'plus', a: node }; }
        else if (c === '?') { i++; node = { t: 'opt', a: node }; }
        else if (c === '{') {
          var close = src.indexOf('}', i);
          var body = close < 0 ? null : src.substring(i + 1, close);
          var m = body && /^(\d+)(,(\d*))?$/.exec(body);
          if (!m) break;                       // '{' suelto: se trató como literal
          var min = parseInt(m[1], 10);
          var max = m[2] === undefined ? min : (m[3] === '' ? Infinity : parseInt(m[3], 10));
          if (max < min) throw new RegexError('En {n,m} el máximo no puede ser menor que el mínimo', i);
          if (min > 100 || (max !== Infinity && max > 100)) {
            throw new RegexError('Repetición demasiado grande (máximo 100)', i);
          }
          i = close + 1;
          node = { t: 'rep', a: node, min: min, max: max };
        } else break;
      }
      return node;
    }

    function parseAtom() {
      if (eof()) throw new RegexError('Se esperaba un símbolo', i);
      var c = src[i];

      if (c === '(') {
        i++;
        var inner = parseAlt();
        if (peek() !== ')') throw new RegexError('Falta cerrar el paréntesis "("', i);
        i++;
        return inner;
      }
      if (c === ')') throw new RegexError('Paréntesis ")" sin abrir', i);
      if (c === '*' || c === '+' || c === '?') {
        throw new RegexError('El cuantificador "' + c + '" necesita algo delante', i);
      }
      if (c === '|') throw new RegexError('Falta una alternativa antes de "|"', i);
      if (c === '[') return { t: 'set', set: parseClass(), src: classSource() };
      if (c === '.') { i++; return { t: 'set', set: ANY, src: '.' }; }
      if (c === '\\') {
        var start = i;
        var set = parseEscape();
        return { t: 'set', set: set, src: src.substring(start, i) };
      }
      i++;
      return { t: 'set', set: csChar(c.charCodeAt(0)), src: c };
    }

    function classSource() { return null; }

    function parseEscape() {
      i++;                                     // consume '\'
      if (eof()) throw new RegexError('Escape "\\" incompleto', i);
      var c = src[i++];
      if (c === 'd') return CLASS_D;
      if (c === 'D') return csNeg(CLASS_D);
      if (c === 'w') return CLASS_W;
      if (c === 'W') return csNeg(CLASS_W);
      if (c === 's') return CLASS_S;
      if (c === 'S') return csNeg(CLASS_S);
      if (c === 'x') {
        var hex = src.substr(i, 2);
        if (!/^[0-9a-fA-F]{2}$/.test(hex)) throw new RegexError('Escape hexadecimal inválido', i);
        i += 2;
        return csChar(parseInt(hex, 16));
      }
      if (SIMPLE_ESCAPES[c] !== undefined) return csChar(SIMPLE_ESCAPES[c]);
      return csChar(c.charCodeAt(0));
    }

    function parseClass() {
      var open = i;
      i++;                                     // consume '['
      var negate = false;
      if (peek() === '^') { negate = true; i++; }
      var set = [];
      var first = true;
      while (!eof() && (peek() !== ']' || first)) {
        first = false;
        var lo;
        if (peek() === '\\') {
          var esc = parseEscape();
          if (csSize(esc) > 1) { set = set.concat(esc); continue; }   // \d, \w, \s dentro de []
          lo = esc[0][0];
        } else {
          lo = src.charCodeAt(i); i++;
        }
        if (peek() === '-' && src[i + 1] !== ']' && i + 1 < src.length) {
          i++;
          var hi;
          if (peek() === '\\') {
            var e2 = parseEscape();
            hi = e2[0][0];
          } else { hi = src.charCodeAt(i); i++; }
          set = set.concat(csRange(lo, hi));
        } else {
          set.push([lo, lo]);
        }
      }
      if (peek() !== ']') throw new RegexError('Falta cerrar el conjunto "["', open);
      i++;
      set = csNormalize(set);
      if (!set.length) throw new RegexError('Conjunto "[]" vacío', open);
      return negate ? csNeg(set) : set;
    }

    var ast = parseAlt();
    if (!eof()) throw new RegexError('Símbolo inesperado "' + src[i] + '"', i);
    return ast;
  }

  /** Escapa un carácter para usarlo como literal dentro de una expresión. */
  function escapeLiteral(ch) {
    if ('\\|()[]{}*+?.^$-/'.indexOf(ch) >= 0) return '\\' + ch;
    var code = ch.charCodeAt(0);
    if (code === 10) return '\\n';
    if (code === 9) return '\\t';
    if (code === 13) return '\\r';
    if (code < 32 || code > 126) return '\\x' + code.toString(16).padStart(2, '0');
    return ch;
  }

  /** Construye "[...]" a partir de una lista de códigos de carácter. */
  function classFromCodes(codes, negate) {
    var sorted = codes.slice().sort(function (a, b) { return a - b; });
    var ranges = [];
    for (var i = 0; i < sorted.length; i++) {
      var lo = sorted[i];
      while (i + 1 < sorted.length && sorted[i + 1] === sorted[i] + 1) i++;
      ranges.push([lo, sorted[i]]);
    }
    var body = ranges.map(function (r) {
      var a = escapeClassChar(r[0]), b = escapeClassChar(r[1]);
      if (r[0] === r[1]) return a;
      if (r[1] === r[0] + 1) return a + b;
      return a + '-' + b;
    }).join('');
    return '[' + (negate ? '^' : '') + body + ']';
  }

  function escapeClassChar(code) {
    var ch = String.fromCharCode(code);
    if ('\\]^-['.indexOf(ch) >= 0) return '\\' + ch;
    if (code === 10) return '\\n';
    if (code === 9) return '\\t';
    if (code === 13) return '\\r';
    if (code < 32 || code > 126) return '\\x' + code.toString(16).padStart(2, '0');
    return ch;
  }

  global.MF = global.MF || {};
  global.MF.regex = {
    MAXC: MAXC,
    parse: parse,
    splitAtoms: splitAtoms,
    atomKind: atomKind,
    atomTitle: atomTitle,
    escapeLiteral: escapeLiteral,
    classFromCodes: classFromCodes,
    RegexError: RegexError,
    cs: {
      normalize: csNormalize, char: csChar, range: csRange, union: csUnion,
      neg: csNeg, has: csHas, key: csKey, size: csSize, label: csLabel
    },
    charName: charName
  };
})(this);
