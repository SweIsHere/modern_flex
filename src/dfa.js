/* ============================================================================
 * ModernFlex · src/dfa.js
 * Del conjunto de reglas al autómata mínimo:
 *   1. partición del alfabeto en clases de equivalencia (tablas compactas)
 *   2. construcción de Thompson  -> AFN con transiciones ε
 *   3. construcción de subconjuntos -> AFD
 *   4. minimización de Hopcroft -> AFD mínimo
 *   5. simulación con la regla del trozo más largo (maximal munch)
 * ==========================================================================*/
(function (global) {
  'use strict';

  var R = global.MF.regex;

  /* ------------------------------------------------------------------
   * 1. Clases de equivalencia de caracteres
   * ----------------------------------------------------------------*/

  function buildAlphabet(sets) {
    var boundary = new Uint8Array(257);
    boundary[0] = 1;
    sets.forEach(function (s) {
      s.forEach(function (r) {
        boundary[r[0]] = 1;
        if (r[1] + 1 <= 256) boundary[r[1] + 1] = 1;
      });
    });

    // Tramos contiguos donde todos los caracteres se comportan igual.
    var runs = [], start = 0;
    for (var c = 1; c <= 256; c++) {
      if (c === 256 || boundary[c]) {
        runs.push([start, c - 1]);
        start = c;
      }
    }

    // Dos tramos con la misma pertenencia a todos los conjuntos son la misma clase.
    var bySig = Object.create(null), classes = [];
    runs.forEach(function (run) {
      var sig = '';
      for (var i = 0; i < sets.length; i++) sig += R.cs.has(sets[i], run[0]) ? '1' : '0';
      var id = bySig[sig];
      if (id === undefined) {
        id = classes.length;
        bySig[sig] = id;
        classes.push({ ranges: [], sig: sig });
      }
      classes[id].ranges.push(run);
    });

    var classOf = new Int32Array(256);
    classes.forEach(function (k, id) {
      k.ranges.forEach(function (r) {
        for (var c = r[0]; c <= r[1]; c++) classOf[c] = id;
      });
      k.ranges = R.cs.normalize(k.ranges);
      k.label = R.cs.label(k.ranges);
    });

    return {
      count: classes.length,
      classOf: classOf,
      classes: classes,
      // Clases que cubre el conjunto número `setIndex`.
      classesOfSet: function (setIndex) {
        var out = [];
        for (var id = 0; id < classes.length; id++) {
          if (classes[id].sig[setIndex] === '1') out.push(id);
        }
        return out;
      }
    };
  }

  /* ------------------------------------------------------------------
   * 2. AFN de Thompson
   * ----------------------------------------------------------------*/

  function collectSets(node, out, seen) {
    if (!node) return;
    if (node.t === 'set') {
      var key = R.cs.key(node.set);
      if (seen[key] === undefined) {
        seen[key] = out.length;
        out.push(node.set);
      }
      node.setIndex = seen[key];
      return;
    }
    collectSets(node.a, out, seen);
    collectSets(node.b, out, seen);
  }

  function buildNFA(asts, alphabet) {
    var eps = [], moves = [], acceptOf = [];

    function newState() {
      eps.push([]);
      moves.push([]);
      acceptOf.push(-1);
      return eps.length - 1;
    }
    function link(a, b) { eps[a].push(b); }
    function move(a, cls, b) { moves[a].push([cls, b]); }

    function frag(node) {
      var s, e, f, f2, i;
      switch (node.t) {
        case 'eps':
          s = newState(); e = newState(); link(s, e);
          return { s: s, e: e };
        case 'set':
          s = newState(); e = newState();
          alphabet.classesOfSet(node.setIndex).forEach(function (cls) { move(s, cls, e); });
          return { s: s, e: e };
        case 'cat':
          f = frag(node.a); f2 = frag(node.b);
          link(f.e, f2.s);
          return { s: f.s, e: f2.e };
        case 'alt':
          s = newState(); e = newState();
          f = frag(node.a); f2 = frag(node.b);
          link(s, f.s); link(s, f2.s); link(f.e, e); link(f2.e, e);
          return { s: s, e: e };
        case 'star':
          s = newState(); e = newState(); f = frag(node.a);
          link(s, f.s); link(s, e); link(f.e, f.s); link(f.e, e);
          return { s: s, e: e };
        case 'plus':
          s = newState(); e = newState(); f = frag(node.a);
          link(s, f.s); link(f.e, f.s); link(f.e, e);
          return { s: s, e: e };
        case 'opt':
          s = newState(); e = newState(); f = frag(node.a);
          link(s, f.s); link(s, e); link(f.e, e);
          return { s: s, e: e };
        case 'rep':
          s = newState();
          var cur = s;
          for (i = 0; i < node.min; i++) {
            f = frag(node.a);
            link(cur, f.s);
            cur = f.e;
          }
          e = newState();
          if (node.max === Infinity) {
            f = frag({ t: 'star', a: node.a });
            link(cur, f.s); link(f.e, e);
          } else {
            for (i = node.min; i < node.max; i++) {
              f = frag(node.a);
              link(cur, f.s); link(cur, e);
              cur = f.e;
            }
            link(cur, e);
          }
          return { s: s, e: e };
      }
      throw new Error('Nodo desconocido: ' + node.t);
    }

    var start = newState();
    asts.forEach(function (item) {
      var f = frag(item.ast);
      link(start, f.s);
      var acc = newState();
      link(f.e, acc);
      acceptOf[acc] = item.ruleIndex;
    });

    return { start: start, count: eps.length, eps: eps, moves: moves, acceptOf: acceptOf };
  }

  /* ------------------------------------------------------------------
   * 3. Construcción de subconjuntos
   * ----------------------------------------------------------------*/

  function epsClosure(nfa, seeds) {
    var stack = seeds.slice(), seen = Object.create(null), out = [];
    while (stack.length) {
      var s = stack.pop();
      if (seen[s]) continue;
      seen[s] = true;
      out.push(s);
      var e = nfa.eps[s];
      for (var i = 0; i < e.length; i++) if (!seen[e[i]]) stack.push(e[i]);
    }
    out.sort(function (a, b) { return a - b; });
    return out;
  }

  function subsetConstruction(nfa, nclasses) {
    var index = Object.create(null), states = [], trans = [], queue = [];

    function intern(set) {
      var key = set.join(',');
      if (index[key] !== undefined) return index[key];
      var id = states.length;
      index[key] = id;
      var accept = -1;
      for (var i = 0; i < set.length; i++) {
        var a = nfa.acceptOf[set[i]];
        if (a >= 0 && (accept < 0 || a < accept)) accept = a;   // prioridad = orden de la regla
      }
      states.push({ set: set, accept: accept });
      var row = new Int32Array(nclasses).fill(-1);
      trans.push(row);
      queue.push(id);
      return id;
    }

    intern(epsClosure(nfa, [nfa.start]));

    while (queue.length) {
      var id = queue.shift();
      var set = states[id].set;
      var buckets = Object.create(null);
      for (var i = 0; i < set.length; i++) {
        var m = nfa.moves[set[i]];
        for (var j = 0; j < m.length; j++) {
          var cls = m[j][0];
          (buckets[cls] || (buckets[cls] = [])).push(m[j][1]);
        }
      }
      Object.keys(buckets).forEach(function (cls) {
        trans[id][cls] = intern(epsClosure(nfa, buckets[cls]));
      });
    }

    return {
      start: 0,
      count: states.length,
      trans: trans,
      accept: states.map(function (s) { return s.accept; }),
      nfaSets: states.map(function (s) { return s.set; })
    };
  }

  /* ------------------------------------------------------------------
   * 4. Minimización de Hopcroft
   * ----------------------------------------------------------------*/

  function minimize(dfa, nclasses) {
    var n = dfa.count;
    var SINK = n;                       // estado sumidero: completa la función δ
    var total = n + 1;

    var delta = [];
    for (var s = 0; s < total; s++) {
      var row = new Int32Array(nclasses);
      for (var c = 0; c < nclasses; c++) {
        var t = s === SINK ? -1 : dfa.trans[s][c];
        row[c] = t < 0 ? SINK : t;
      }
      delta.push(row);
    }

    // Predecesores por clase, para calcular δ⁻¹(A, c) sin recorrer todo.
    var inverse = [];
    for (var c2 = 0; c2 < nclasses; c2++) {
      var byTarget = [];
      for (var k = 0; k < total; k++) byTarget.push([]);
      for (var st = 0; st < total; st++) byTarget[delta[st][c2]].push(st);
      inverse.push(byTarget);
    }

    // Partición inicial: un bloque por token aceptado (y uno para los no finales).
    var groups = Object.create(null);
    for (var q = 0; q < total; q++) {
      var acc = q === SINK ? -1 : dfa.accept[q];
      (groups[acc] || (groups[acc] = [])).push(q);
    }
    var P = Object.keys(groups).map(function (key) { return new Set(groups[key]); });
    var blockOf = new Int32Array(total);
    P.forEach(function (b, i) { b.forEach(function (q) { blockOf[q] = i; }); });

    var W = [];
    P.forEach(function (b, i) { W.push(i); });
    var inW = P.map(function () { return true; });

    while (W.length) {
      var ai = W.pop();
      inW[ai] = false;
      var A = P[ai];
      if (!A) continue;
      var Asnapshot = Array.from(A);

      for (var c3 = 0; c3 < nclasses; c3++) {
        // X = { s : δ(s, c) ∈ A }
        var X = new Set();
        for (var ii = 0; ii < Asnapshot.length; ii++) {
          var preds = inverse[c3][Asnapshot[ii]];
          for (var pi = 0; pi < preds.length; pi++) X.add(preds[pi]);
        }
        if (!X.size) continue;

        // Bloques tocados por X (candidatos a dividirse).
        var touched = Object.create(null);
        X.forEach(function (q2) { touched[blockOf[q2]] = true; });

        Object.keys(touched).forEach(function (key) {
          var yi = +key;
          var Y = P[yi];
          if (!Y || Y.size < 2) return;
          var inter = new Set(), diff = new Set();
          Y.forEach(function (q3) { (X.has(q3) ? inter : diff).add(q3); });
          if (!inter.size || !diff.size) return;

          P[yi] = inter;
          var ni = P.length;
          P.push(diff);
          diff.forEach(function (q4) { blockOf[q4] = ni; });

          if (inW[yi]) {
            W.push(ni); inW[ni] = true;
          } else if (inter.size <= diff.size) {
            W.push(yi); inW[yi] = true; inW[ni] = false;
          } else {
            W.push(ni); inW[ni] = true;
          }
        });
      }
    }

    // Reconstrucción: recorrido en anchura desde el bloque inicial.
    var startBlock = blockOf[dfa.start];
    var remap = Object.create(null);
    var order = [], queue = [startBlock];
    remap[startBlock] = 0;
    order.push(startBlock);
    while (queue.length) {
      var b = queue.shift();
      var rep = P[b].values().next().value;
      for (var c4 = 0; c4 < nclasses; c4++) {
        var tb = blockOf[delta[rep][c4]];
        if (isDeadBlock(tb)) continue;
        if (remap[tb] === undefined) {
          remap[tb] = order.length;
          order.push(tb);
          queue.push(tb);
        }
      }
    }

    function isDeadBlock(bi) {
      var block = P[bi];
      if (!block) return true;
      var rp = block.values().next().value;
      if (rp !== SINK && dfa.accept[rp] >= 0) return false;
      // No final y sin salida hacia estados útiles: es el sumidero.
      for (var c5 = 0; c5 < nclasses; c5++) {
        if (blockOf[delta[rp][c5]] !== bi) return false;
      }
      return true;
    }

    var count = order.length;
    var trans = [], accept = [], members = [];
    for (var i2 = 0; i2 < count; i2++) {
      var bi2 = order[i2];
      var rep2 = P[bi2].values().next().value;
      var r2 = new Int32Array(nclasses).fill(-1);
      for (var c6 = 0; c6 < nclasses; c6++) {
        var tgt = blockOf[delta[rep2][c6]];
        r2[c6] = remap[tgt] === undefined ? -1 : remap[tgt];
      }
      trans.push(r2);
      accept.push(rep2 === SINK ? -1 : dfa.accept[rep2]);
      members.push(Array.from(P[bi2]).filter(function (x) { return x !== SINK; }).sort(function (a, b) { return a - b; }));
    }

    return { start: 0, count: count, trans: trans, accept: accept, members: members };
  }

  /* ------------------------------------------------------------------
   * 5. Compilación completa
   * ----------------------------------------------------------------*/

  function compile(rules) {
    var errors = [], warnings = [], asts = [], sets = [], seen = Object.create(null);
    var active = [];

    rules.forEach(function (rule, i) {
      if (rule.enabled === false) return;
      if (!rule.regex || !rule.regex.length) {
        errors.push({ rule: i, message: 'La regla "' + rule.name + '" no tiene expresión regular' });
        return;
      }
      try {
        var ast = R.parse(rule.regex);
        collectSets(ast, sets, seen);
        asts.push({ ast: ast, ruleIndex: active.length });
        active.push(rule);
      } catch (e) {
        errors.push({ rule: i, message: rule.name + ': ' + e.message, pos: e.pos });
      }
    });

    if (!active.length) {
      return { ok: false, errors: errors.length ? errors : [{ message: 'No hay reglas definidas' }], warnings: warnings };
    }

    var alphabet = buildAlphabet(sets);
    var nfa = buildNFA(asts, alphabet);
    var dfa = subsetConstruction(nfa, alphabet.count);
    var min = minimize(dfa, alphabet.count);

    if (min.accept[min.start] >= 0) {
      warnings.push('La regla "' + active[min.accept[min.start]].name +
        '" acepta la cadena vacía; el generador la ignorará para no quedarse en bucle.');
    }
    // Reglas que nunca ganan: quedan tapadas por otra de mayor prioridad.
    var reachable = Object.create(null);
    min.accept.forEach(function (a) { if (a >= 0) reachable[a] = true; });
    active.forEach(function (rule, i) {
      if (!reachable[i]) warnings.push('La regla "' + rule.name + '" nunca se activa: otra regla anterior reconoce lo mismo.');
    });

    return {
      ok: true, errors: errors, warnings: warnings,
      rules: active, alphabet: alphabet, nfa: nfa, dfa: dfa, min: min,
      stats: {
        nfa: nfa.count, dfa: dfa.count, min: min.count,
        classes: alphabet.count,
        cells: min.count * alphabet.count
      }
    };
  }

  /* ------------------------------------------------------------------
   * 6. Simulación (probador en vivo) — trozo más largo + prioridad
   * ----------------------------------------------------------------*/

  function tokenize(compiled, text, maxTokens) {
    maxTokens = maxTokens || 20000;
    var min = compiled.min, classOf = compiled.alphabet.classOf;
    var tokens = [], pos = 0, line = 1, col = 1;

    while (pos < text.length && tokens.length < maxTokens) {
      var state = min.start, lastAccept = -1, lastPos = pos, i = pos;

      if (min.accept[state] >= 0) { lastAccept = min.accept[state]; lastPos = pos; }

      while (i < text.length) {
        var code = text.charCodeAt(i);
        if (code > 255) break;
        var next = min.trans[state][classOf[code]];
        if (next < 0) break;
        state = next;
        i++;
        if (min.accept[state] >= 0) { lastAccept = min.accept[state]; lastPos = i; }
      }

      var tok;
      if (lastAccept < 0 || lastPos === pos) {
        tok = { rule: -1, name: 'ERROR', lexeme: text[pos], line: line, col: col, error: true };
        lastPos = pos + 1;
      } else {
        var rule = compiled.rules[lastAccept];
        tok = {
          rule: lastAccept, name: rule.name, action: rule.action,
          lexeme: text.substring(pos, lastPos), line: line, col: col, error: false
        };
      }
      tokens.push(tok);

      for (var k = pos; k < lastPos; k++) {
        if (text[k] === '\n') { line++; col = 1; } else { col++; }
      }
      pos = lastPos;
    }
    return tokens;
  }

  global.MF.dfa = {
    compile: compile,
    tokenize: tokenize,
    buildAlphabet: buildAlphabet,
    minimize: minimize
  };
})(this);
