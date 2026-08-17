/* ============================================================================
 * ModernFlex · src/app.js
 * Interfaz: lista de reglas, cinta de fichas, paletas de botones, vistas de
 * salida (C++, probador, autómata, tabla) y persistencia del proyecto.
 * ==========================================================================*/
(function (global) {
  'use strict';

  var R = global.MF.regex;
  var DFA = global.MF.dfa;
  var CODEGEN = global.MF.codegen;
  var VIZ = global.MF.viz;
  var STORAGE_KEY = 'modernflex.project.v1';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ------------------------------------------------------------------
   * Estado
   * ----------------------------------------------------------------*/

  var project = null;
  var selected = 0;
  var atoms = [];
  var caret = 0;
  var compiled = null;
  var view = 'cpp';
  var automatonKind = 'min';
  var tableKind = 'min';
  var dirty = { cpp: true, test: true, diagram: true, table: true };
  var lastSvg = null;

  /* ------------------------------------------------------------------
   * Paletas de botones
   * ----------------------------------------------------------------*/

  function letters() {
    var items = [];
    'abcdefghijklmnopqrstuvwxyz'.split('').forEach(function (c) {
      items.push({ label: c, atom: c });
    });
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(function (c) {
      items.push({ label: c, atom: c });
    });
    items.push({ label: 'texto literal…', wide: true, action: 'literal',
      title: 'Inserta una palabra completa, carácter por carácter' });
    return items;
  }

  function digits() {
    var items = '0123456789'.split('').map(function (c) { return { label: c, atom: c }; });
    items.push({ label: '\\d', atom: '\\d', title: 'cualquier dígito' });
    items.push({ label: '[0-9]', atom: '[0-9]', wide: true });
    items.push({ label: '[1-9]', atom: '[1-9]', wide: true });
    items.push({ label: '[0-9a-fA-F]', atom: '[0-9a-fA-F]', wide: true, title: 'dígito hexadecimal' });
    return items;
  }

  function symbols() {
    var items = [];
    '!"#$%&\'*+,-./:;<=>?@\\^_`~|(){}[]'.split('').forEach(function (c) {
      items.push({ label: c, atom: R.escapeLiteral(c), title: 'el carácter literal ' + c });
    });
    items.push({ label: '␣ espacio', atom: ' ', wide: true, title: 'un espacio en blanco' });
    items.push({ label: '\\t', atom: '\\t', title: 'tabulador' });
    items.push({ label: '\\n', atom: '\\n', title: 'salto de línea' });
    items.push({ label: '\\r', atom: '\\r', title: 'retorno de carro' });
    return items;
  }

  function classes() {
    return [
      { label: '[a-z]', atom: '[a-z]', wide: true, title: 'minúscula' },
      { label: '[A-Z]', atom: '[A-Z]', wide: true, title: 'mayúscula' },
      { label: '[a-zA-Z]', atom: '[a-zA-Z]', wide: true, title: 'cualquier letra' },
      { label: '[a-zA-Z_]', atom: '[a-zA-Z_]', wide: true, title: 'inicio de identificador' },
      { label: '[a-zA-Z0-9_]', atom: '[a-zA-Z0-9_]', wide: true, title: 'cuerpo de identificador' },
      { label: '[ \\t\\r\\n]', atom: '[ \\t\\r\\n]', wide: true, title: 'espacio en blanco' },
      { label: '\\w', atom: '\\w', title: 'letra, dígito o _' },
      { label: '\\s', atom: '\\s', title: 'espacio en blanco' },
      { label: '.', atom: '.', title: 'cualquier carácter menos salto de línea' },
      { label: 'conjunto propio […]', atom: null, action: 'set', wide: true,
        title: 'Arma un conjunto eligiendo caracteres uno por uno' }
    ];
  }

  function operators() {
    return [
      { label: '|', atom: '|', wide: true, title: 'unión: una alternativa u otra' },
      { label: '(', atom: '(', title: 'abre grupo' },
      { label: ')', atom: ')', title: 'cierra grupo' },
      { label: '( … )', atom: null, action: 'wrap', wide: true, title: 'envuelve toda la expresión en un grupo' }
    ];
  }

  function quantifiers() {
    return [
      { label: '*', atom: '*', title: 'cero o más repeticiones' },
      { label: '+', atom: '+', title: 'una o más repeticiones' },
      { label: '?', atom: '?', title: 'opcional: cero o una vez' },
      { label: '{2}', atom: '{2}', title: 'exactamente 2 veces' },
      { label: '{3}', atom: '{3}', title: 'exactamente 3 veces' },
      { label: '{1,}', atom: '{1,}', title: 'una o más veces' },
      { label: '{n,m}…', atom: null, action: 'repeat', wide: true, title: 'elige el mínimo y el máximo' }
    ];
  }

  var PALETTE = [
    { id: 'letras', label: 'Letras', build: letters },
    { id: 'digitos', label: 'Dígitos', build: digits },
    { id: 'simbolos', label: 'Símbolos', build: symbols },
    { id: 'clases', label: 'Clases', build: classes },
    { id: 'operadores', label: 'Operadores', build: operators },
    { id: 'cuantificadores', label: 'Cuantificadores', build: quantifiers }
  ];

  function buildPalette() {
    var tabs = $('#palette-tabs');
    var body = $('#palette-body');
    tabs.innerHTML = '';
    body.innerHTML = '';

    PALETTE.forEach(function (group, i) {
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'palette__tab' + (i === 0 ? ' is-active' : '');
      tab.textContent = group.label;
      tab.setAttribute('role', 'tab');
      tab.addEventListener('click', function () {
        $$('.palette__tab').forEach(function (t) { t.classList.remove('is-active'); });
        $$('.palette__grid').forEach(function (g) { g.classList.remove('is-active'); });
        tab.classList.add('is-active');
        $('#pal-' + group.id).classList.add('is-active');
      });
      tabs.appendChild(tab);

      var grid = document.createElement('div');
      grid.className = 'palette__grid' + (i === 0 ? ' is-active' : '');
      grid.id = 'pal-' + group.id;
      group.build().forEach(function (item) {
        var key = document.createElement('button');
        key.type = 'button';
        key.className = 'key' + (item.wide ? ' key--wide' : '') +
          (item.action ? ' key--action' : '');
        key.textContent = item.label;
        if (item.title) key.title = item.title;
        key.addEventListener('click', function () {
          if (item.action) return runAction(item.action);
          insertAtoms([item.atom]);
        });
        grid.appendChild(key);
      });
      body.appendChild(grid);
    });
  }

  function runAction(name) {
    if (name === 'literal') return openLiteralModal();
    if (name === 'set') return openSetModal();
    if (name === 'repeat') return openRepeatModal();
    if (name === 'wrap') return tapeCommand('wrap');
  }

  /* ------------------------------------------------------------------
   * Cinta de fichas
   * ----------------------------------------------------------------*/

  function renderTape() {
    var tape = $('#tape');
    tape.innerHTML = '';

    if (!atoms.length) {
      var empty = document.createElement('span');
      empty.className = 'tape__empty';
      empty.textContent = 'Usa los botones de abajo para armar la expresión.';
      tape.appendChild(empty);
      tape.appendChild(makeCaret());
      return;
    }

    atoms.forEach(function (atom, i) {
      if (i === caret) tape.appendChild(makeCaret());
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip chip--' + R.atomKind(atom);
      chip.textContent = atom;
      chip.title = R.atomTitle(atom);
      chip.dataset.index = i;
      chip.addEventListener('click', function (ev) {
        var rect = chip.getBoundingClientRect();
        caret = (ev.clientX - rect.left) < rect.width / 2 ? i : i + 1;
        renderTape();
        $('#tape').focus();
      });
      tape.appendChild(chip);
    });
    if (caret >= atoms.length) tape.appendChild(makeCaret());
  }

  function makeCaret() {
    var c = document.createElement('span');
    c.className = 'tape__caret';
    return c;
  }

  function insertAtoms(list) {
    if (!project.rules.length) addRule();
    list.forEach(function (a) {
      atoms.splice(caret, 0, a);
      caret++;
    });
    commitTape();
  }

  function tapeCommand(cmd) {
    switch (cmd) {
      case 'left': caret = Math.max(0, caret - 1); renderTape(); return;
      case 'right': caret = Math.min(atoms.length, caret + 1); renderTape(); return;
      case 'home': caret = 0; renderTape(); return;
      case 'end': caret = atoms.length; renderTape(); return;
      case 'back':
        if (caret > 0) { atoms.splice(caret - 1, 1); caret--; commitTape(); }
        return;
      case 'delete':
        if (caret < atoms.length) { atoms.splice(caret, 1); commitTape(); }
        return;
      case 'clear':
        atoms = []; caret = 0; commitTape();
        return;
      case 'wrap':
        if (!atoms.length) return;
        atoms = ['('].concat(atoms, [')']);
        caret = atoms.length;
        commitTape();
        return;
    }
  }

  function commitTape() {
    if (project.rules[selected]) project.rules[selected].regex = atoms.join('');
    renderTape();
    renderRules();
    validateCurrent();
    scheduleCompile();
    save();
  }

  /** Comprueba solo la regla en edición y muestra el mensaje bajo la cinta. */
  function validateCurrent() {
    var status = $('#regex-status');
    var src = atoms.join('');
    if (!src) {
      status.className = 'status';
      status.textContent = 'La expresión está vacía.';
      return;
    }
    try {
      R.parse(src);
      status.className = 'status status--ok';
      status.textContent = 'Expresión válida · ' + atoms.length + ' ficha(s)';
    } catch (e) {
      status.className = 'status status--error';
      status.textContent = e.message;
    }
  }

  /* ------------------------------------------------------------------
   * Lista de reglas
   * ----------------------------------------------------------------*/

  function renderRules() {
    var list = $('#rule-list');
    list.innerHTML = '';

    project.rules.forEach(function (rule, i) {
      var li = document.createElement('li');
      li.className = 'rule' + (i === selected ? ' is-selected' : '') +
        (rule.enabled === false ? ' is-off' : '');
      li.style.setProperty('--rule-hue', hueFor(i));

      var head = document.createElement('div');
      head.className = 'rule__head';

      var order = document.createElement('span');
      order.className = 'rule__order';
      order.textContent = String(i + 1).padStart(2, '0');
      head.appendChild(order);

      var name = document.createElement('span');
      name.className = 'rule__name';
      name.textContent = rule.name || '(sin nombre)';
      head.appendChild(name);

      if (rule.action === 'skip') {
        var badge = document.createElement('span');
        badge.className = 'rule__badge';
        badge.textContent = 'omitir';
        head.appendChild(badge);
      }
      li.appendChild(head);

      var re = document.createElement('code');
      re.className = 'rule__regex';
      re.textContent = rule.regex || '—';
      li.appendChild(re);

      var tools = document.createElement('div');
      tools.className = 'rule__tools';
      [
        { cmd: 'up', label: '↑', title: 'Subir (más prioridad)' },
        { cmd: 'down', label: '↓', title: 'Bajar' },
        { cmd: 'toggle', label: rule.enabled === false ? '○' : '●', title: 'Activar o desactivar' },
        { cmd: 'copy', label: '⧉', title: 'Duplicar' },
        { cmd: 'remove', label: '✕', title: 'Eliminar' }
      ].forEach(function (t) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'rule__tool';
        b.textContent = t.label;
        b.title = t.title;
        b.addEventListener('click', function (ev) {
          ev.stopPropagation();
          ruleCommand(t.cmd, i);
        });
        tools.appendChild(b);
      });
      li.appendChild(tools);

      li.addEventListener('click', function () { selectRule(i); });
      list.appendChild(li);
    });
  }

  function ruleCommand(cmd, i) {
    var rules = project.rules;
    if (cmd === 'up' && i > 0) {
      rules.splice(i - 1, 0, rules.splice(i, 1)[0]);
      selected = i - 1;
    } else if (cmd === 'down' && i < rules.length - 1) {
      rules.splice(i + 1, 0, rules.splice(i, 1)[0]);
      selected = i + 1;
    } else if (cmd === 'copy') {
      var clone = JSON.parse(JSON.stringify(rules[i]));
      clone.name = uniqueName(clone.name + '_2');
      rules.splice(i + 1, 0, clone);
      selected = i + 1;
    } else if (cmd === 'remove') {
      rules.splice(i, 1);
      if (!rules.length) rules.push({ name: 'TOKEN', regex: '', action: 'emit', enabled: true });
      selected = Math.min(selected, rules.length - 1);
    } else if (cmd === 'toggle') {
      rules[i].enabled = rules[i].enabled === false;
    }
    selectRule(selected);
    scheduleCompile();
    save();
  }

  function uniqueName(base) {
    var taken = Object.create(null);
    project.rules.forEach(function (r) { taken[r.name] = true; });
    var name = base, n = 2;
    while (taken[name]) name = base + '_' + (n++);
    return name;
  }

  function selectRule(i) {
    selected = Math.max(0, Math.min(i, project.rules.length - 1));
    var rule = project.rules[selected];
    atoms = rule ? R.splitAtoms(rule.regex || '') : [];
    caret = atoms.length;
    $('#rule-name').value = rule ? rule.name : '';
    $('#rule-action').value = rule ? (rule.action || 'emit') : 'emit';
    renderRules();
    renderTape();
    validateCurrent();
  }

  function addRule() {
    project.rules.push({ name: uniqueName('TOKEN'), regex: '', action: 'emit', enabled: true });
    selectRule(project.rules.length - 1);
    scheduleCompile();
    save();
  }

  function hueFor(i) {
    var hues = [258, 34, 176, 330, 205, 96, 14, 285];
    return hues[i % hues.length];
  }

  /* ------------------------------------------------------------------
   * Compilación y vistas
   * ----------------------------------------------------------------*/

  var compileTimer = null;
  function scheduleCompile() {
    clearTimeout(compileTimer);
    compileTimer = setTimeout(recompile, 140);
  }

  function recompile() {
    compiled = DFA.compile(project.rules);
    dirty = { cpp: true, test: true, diagram: true, table: true };
    renderStatusbar();
    renderView();
  }

  function renderStatusbar() {
    var bar = $('#statusbar');
    bar.innerHTML = '';

    if (!compiled || !compiled.ok) {
      bar.className = 'statusbar statusbar--error';
      var msg = document.createElement('span');
      msg.textContent = compiled && compiled.errors.length
        ? compiled.errors[0].message
        : 'Sin reglas válidas todavía.';
      bar.appendChild(msg);
      return;
    }

    bar.className = 'statusbar';
    var s = compiled.stats;
    [
      ['AFN', s.nfa + ' estados'],
      ['AFD', s.dfa + ' estados'],
      ['mínimo', s.min + ' estados'],
      ['clases', s.classes],
      ['tabla', s.cells + ' celdas']
    ].forEach(function (pair) {
      var chip = document.createElement('span');
      chip.className = 'stat';
      chip.innerHTML = '<b>' + pair[0] + '</b> ' + VIZ.escapeHtml(pair[1]);
      bar.appendChild(chip);
    });

    var problems = compiled.errors.map(function (e) { return e.message; })
      .concat(compiled.warnings);
    problems.slice(0, 3).forEach(function (text) {
      var w = document.createElement('span');
      w.className = 'stat stat--warn';
      w.textContent = '⚠ ' + text;
      bar.appendChild(w);
    });
  }

  function renderView() {
    if (view === 'cpp' && dirty.cpp) { renderCpp(); dirty.cpp = false; }
    if (view === 'test' && dirty.test) { renderTest(); dirty.test = false; }
    if (view === 'diagram' && dirty.diagram) { renderDiagram(); dirty.diagram = false; }
    if (view === 'table' && dirty.table) { renderTable(); dirty.table = false; }
  }

  function currentCode() {
    if (!compiled || !compiled.ok) return null;
    return CODEGEN.generate(compiled, {
      projectName: project.name,
      className: project.options.className || 'Lexer',
      inputMode: project.options.inputMode || 'all'
    });
  }

  function renderCpp() {
    var host = $('#cpp-code').firstElementChild;
    var code = currentCode();
    if (!code) {
      host.textContent = '// Corrige las reglas para generar el analizador.';
      return;
    }
    host.innerHTML = highlightCpp(code);
  }

  function renderTest() {
    var stream = $('#test-stream');
    var table = $('#test-table');
    var summary = $('#test-summary');
    var text = $('#test-input').value;

    if (!compiled || !compiled.ok) {
      stream.innerHTML = '<p class="empty">El autómata todavía no compila.</p>';
      table.innerHTML = '';
      summary.textContent = '';
      return;
    }

    var tokens = DFA.tokenize(compiled, text);
    var shown = tokens.filter(function (t) { return t.error || t.action !== 'skip'; });
    var errors = tokens.filter(function (t) { return t.error; }).length;

    summary.textContent = shown.length + ' token(s) · ' + errors + ' error(es)';
    summary.className = 'chip' + (errors ? ' chip--error' : '');

    stream.innerHTML = '';
    if (!text.length) {
      stream.innerHTML = '<p class="empty">Escribe algo arriba para ver los tokens.</p>';
      table.innerHTML = '';
      return;
    }
    tokens.forEach(function (t) {
      var el = document.createElement('span');
      var kind = t.error ? 'error' : (t.action === 'skip' ? 'skip' : 'token');
      el.className = 'tok tok--' + kind;
      if (!t.error) el.style.setProperty('--tok-hue', hueFor(t.rule));
      el.innerHTML = '<b>' + VIZ.escapeHtml(t.name) + '</b>' +
        '<span>' + VIZ.escapeHtml(visible(t.lexeme)) + '</span>';
      el.title = 'línea ' + t.line + ', columna ' + t.col;
      stream.appendChild(el);
    });

    var rows = ['<table class="ttable ttable--tokens"><thead><tr><th>#</th><th>token</th>',
      '<th>lexema</th><th>línea</th><th>col</th></tr></thead><tbody>'];
    shown.forEach(function (t, i) {
      rows.push('<tr' + (t.error ? ' class="is-error"' : '') + '><td>' + (i + 1) + '</td>' +
        '<td>' + VIZ.escapeHtml(t.name) + '</td>' +
        '<td><code>' + VIZ.escapeHtml(visible(t.lexeme)) + '</code></td>' +
        '<td>' + t.line + '</td><td>' + t.col + '</td></tr>');
    });
    rows.push('</tbody></table>');
    table.innerHTML = rows.join('');
  }

  function visible(text) {
    return String(text).replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/\r/g, '\\r');
  }

  function renderDiagram() {
    var host = $('#diagram');
    if (!compiled || !compiled.ok) {
      host.innerHTML = '<p class="empty">El autómata todavía no compila.</p>';
      return;
    }
    var graph;
    if (automatonKind === 'nfa') {
      graph = VIZ.graphFromNFA(compiled.nfa, compiled.alphabet, compiled.rules);
    } else {
      var source = automatonKind === 'dfa' ? compiled.dfa : compiled.min;
      graph = VIZ.graphFromDFA(source, compiled.alphabet, compiled.rules);
    }
    lastSvg = VIZ.draw(host, graph, { maxStates: automatonKind === 'nfa' ? 90 : 140 });
  }

  function renderTable() {
    var host = $('#table-host');
    if (!compiled || !compiled.ok) {
      host.innerHTML = '<p class="empty">El autómata todavía no compila.</p>';
      $('#table-caption').textContent = '';
      return;
    }
    var source = tableKind === 'dfa' ? compiled.dfa : compiled.min;
    host.innerHTML = VIZ.transitionTable(source, compiled.alphabet, compiled.rules);
    $('#table-caption').textContent = source.count + ' estados × ' +
      compiled.alphabet.count + ' clases';
  }

  /* ------------------------------------------------------------------
   * Coloreado del C++
   * ----------------------------------------------------------------*/

  var CPP_KEYWORDS = ('auto bool break case char class const constexpr continue default ' +
    'delete do double else enum explicit extern false float for friend goto if inline int ' +
    'long namespace new nullptr operator private protected public return short signed sizeof ' +
    'static struct switch template this throw true try typedef typename union unsigned using ' +
    'virtual void while').split(' ');

  function highlightCpp(code) {
    var kw = Object.create(null);
    CPP_KEYWORDS.forEach(function (k) { kw[k] = true; });

    var out = [], i = 0, n = code.length;
    function push(cls, text) {
      out.push(cls ? '<span class="' + cls + '">' + VIZ.escapeHtml(text) + '</span>'
        : VIZ.escapeHtml(text));
    }

    while (i < n) {
      var c = code[i];
      if (c === '/' && code[i + 1] === '/') {
        var eol = code.indexOf('\n', i);
        if (eol < 0) eol = n;
        push('c-com', code.slice(i, eol));
        i = eol;
      } else if (c === '/' && code[i + 1] === '*') {
        var end = code.indexOf('*/', i + 2);
        end = end < 0 ? n : end + 2;
        push('c-com', code.slice(i, end));
        i = end;
      } else if (c === '#') {
        var lineEnd = code.indexOf('\n', i);
        if (lineEnd < 0) lineEnd = n;
        push('c-pre', code.slice(i, lineEnd));
        i = lineEnd;
      } else if (c === '"' || c === '\'') {
        var j = i + 1;
        while (j < n && code[j] !== c) {
          if (code[j] === '\\') j++;
          j++;
        }
        push('c-str', code.slice(i, Math.min(j + 1, n)));
        i = j + 1;
      } else if (/[A-Za-z_]/.test(c)) {
        var k = i;
        while (k < n && /[A-Za-z0-9_]/.test(code[k])) k++;
        var word = code.slice(i, k);
        push(kw[word] ? 'c-kw' : (/^k[A-Z]/.test(word) ? 'c-const' : null), word);
        i = k;
      } else if (/[0-9]/.test(c)) {
        var m = i;
        while (m < n && /[0-9a-fA-FxX.]/.test(code[m])) m++;
        push('c-num', code.slice(i, m));
        i = m;
      } else {
        var p = i;
        while (p < n && !/[A-Za-z0-9_#"'/]/.test(code[p])) p++;
        if (p === i) p++;
        push(null, code.slice(i, p));
        i = p;
      }
    }
    return out.join('');
  }

  /* ------------------------------------------------------------------
   * Ventanas modales
   * ----------------------------------------------------------------*/

  function openLiteralModal() {
    var dlg = $('#modal-literal');
    var input = $('#literal-text');
    input.value = '';
    dlg.returnValue = '';
    dlg.showModal();
    input.focus();
    dlg.addEventListener('close', function handler() {
      dlg.removeEventListener('close', handler);
      if (dlg.returnValue !== 'ok' || !input.value) return;
      insertAtoms(input.value.split('').map(R.escapeLiteral));
    });
  }

  function openRepeatModal() {
    var dlg = $('#modal-repeat');
    dlg.returnValue = '';
    dlg.showModal();
    dlg.addEventListener('close', function handler() {
      dlg.removeEventListener('close', handler);
      if (dlg.returnValue !== 'ok') return;
      var min = Math.max(0, parseInt($('#repeat-min').value, 10) || 0);
      var open = $('#repeat-open').checked;
      var max = Math.max(min, parseInt($('#repeat-max').value, 10) || min);
      insertAtoms(['{' + min + (open ? ',' : (max === min ? '' : ',' + max)) + '}']);
    });
  }

  var setChosen = null;

  function openSetModal() {
    var dlg = $('#modal-set');
    var grid = $('#set-grid');
    setChosen = Object.create(null);
    $('#set-negate').checked = false;
    grid.innerHTML = '';

    var specials = [[9, '\\t'], [10, '\\n'], [13, '\\r'], [32, '␣']];
    specials.forEach(function (pair) { grid.appendChild(setKey(pair[0], pair[1])); });
    for (var code = 33; code <= 126; code++) {
      grid.appendChild(setKey(code, String.fromCharCode(code)));
    }
    updateSetPreview();

    dlg.returnValue = '';
    dlg.showModal();
    dlg.addEventListener('close', function handler() {
      dlg.removeEventListener('close', handler);
      if (dlg.returnValue !== 'ok') return;
      var codes = Object.keys(setChosen).map(Number);
      if (!codes.length) return;
      insertAtoms([R.classFromCodes(codes, $('#set-negate').checked)]);
    });
  }

  function setKey(code, label) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'set-key';
    b.textContent = label;
    b.addEventListener('click', function (ev) {
      ev.preventDefault();
      if (setChosen[code]) delete setChosen[code]; else setChosen[code] = true;
      b.classList.toggle('is-on');
      updateSetPreview();
    });
    return b;
  }

  function updateSetPreview() {
    var codes = Object.keys(setChosen || {}).map(Number);
    $('#set-preview').textContent = codes.length
      ? R.classFromCodes(codes, $('#set-negate').checked)
      : '[]';
  }

  function openExamplesModal() {
    var dlg = $('#modal-examples');
    var host = $('#example-list');
    host.innerHTML = '';

    global.MF.examples.forEach(function (ex) {
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'example';
      card.innerHTML = '<span class="example__name">' + VIZ.escapeHtml(ex.name) + '</span>' +
        '<span class="example__summary">' + VIZ.escapeHtml(ex.summary) + '</span>' +
        '<span class="example__count">' + ex.rules.length + ' reglas</span>';
      card.addEventListener('click', function () {
        loadProject(JSON.parse(JSON.stringify(ex)));
        dlg.close('ok');
      });
      host.appendChild(card);
    });
    dlg.showModal();
  }

  /* ------------------------------------------------------------------
   * Proyecto: cargar, guardar, importar, exportar
   * ----------------------------------------------------------------*/

  function normalizeProject(data) {
    var p = {
      name: data.name || 'Proyecto sin título',
      options: {
        className: (data.options && data.options.className) || 'Lexer',
        inputMode: (data.options && data.options.inputMode) === 'line' ? 'line' : 'all'
      },
      sample: data.sample || '',
      rules: (data.rules || []).map(function (r) {
        return {
          name: r.name || 'TOKEN',
          regex: r.regex || '',
          action: r.action === 'skip' ? 'skip' : 'emit',
          enabled: r.enabled !== false
        };
      })
    };
    if (!p.rules.length) p.rules.push({ name: 'TOKEN', regex: '', action: 'emit', enabled: true });
    return p;
  }

  function loadProject(data) {
    project = normalizeProject(data);
    $('#project-name').value = project.name;
    $('#opt-class').value = project.options.className;
    $('#opt-input').value = project.options.inputMode;
    $('#test-input').value = project.sample || '';
    selectRule(0);
    recompile();
    save();
  }

  function save() {
    try {
      project.sample = $('#test-input').value;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch (e) { /* file:// sin almacenamiento: se sigue trabajando en memoria */ }
  }

  function restore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignorar */ }
    return null;
  }

  function download(filename, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function slug(text) {
    return String(text).toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'proyecto';
  }

  function copyToClipboard(text, button) {
    function done() {
      var old = button.textContent;
      button.textContent = '¡Copiado!';
      setTimeout(function () { button.textContent = old; }, 1400);
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* nada */ }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  /* ------------------------------------------------------------------
   * Eventos
   * ----------------------------------------------------------------*/

  function bind() {
    $('#btn-add-rule').addEventListener('click', addRule);

    $('#rule-name').addEventListener('input', function () {
      if (!project.rules[selected]) return;
      project.rules[selected].name = this.value;
      renderRules();
      scheduleCompile();
      save();
    });

    $('#rule-action').addEventListener('change', function () {
      if (!project.rules[selected]) return;
      project.rules[selected].action = this.value;
      renderRules();
      scheduleCompile();
      save();
    });

    $$('.tape__tools .btn').forEach(function (b) {
      b.addEventListener('click', function () { tapeCommand(b.dataset.cmd); });
    });

    $('#tape').addEventListener('keydown', function (ev) {
      var map = {
        ArrowLeft: 'left', ArrowRight: 'right', Home: 'home', End: 'end',
        Backspace: 'back', Delete: 'delete'
      };
      if (map[ev.key]) {
        ev.preventDefault();
        tapeCommand(map[ev.key]);
      }
    });

    $('#tape').addEventListener('click', function (ev) {
      if (ev.target === this) { caret = atoms.length; renderTape(); }
    });

    $('#project-name').addEventListener('input', function () {
      project.name = this.value;
      dirty.cpp = true;
      renderView();
      save();
    });

    $('#opt-class').addEventListener('input', function () {
      project.options.className = this.value.replace(/[^A-Za-z0-9_]/g, '') || 'Lexer';
      dirty.cpp = true;
      renderView();
      save();
    });

    $('#opt-input').addEventListener('change', function () {
      project.options.inputMode = this.value;
      dirty.cpp = true;
      renderView();
      save();
    });

    $('#test-input').addEventListener('input', function () {
      if (view === 'test') renderTest();
      dirty.test = false;
      save();
    });

    $$('#output-tabs .tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        $$('#output-tabs .tab').forEach(function (t) { t.classList.remove('is-active'); });
        $$('.view').forEach(function (v) { v.classList.remove('is-active'); });
        tab.classList.add('is-active');
        view = tab.dataset.view;
        $('#view-' + view).classList.add('is-active');
        renderView();
      });
    });

    $$('#automaton-switch .segmented__btn').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#automaton-switch .segmented__btn').forEach(function (x) { x.classList.remove('is-active'); });
        b.classList.add('is-active');
        automatonKind = b.dataset.automaton;
        renderDiagram();
      });
    });

    $$('#table-switch .segmented__btn').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#table-switch .segmented__btn').forEach(function (x) { x.classList.remove('is-active'); });
        b.classList.add('is-active');
        tableKind = b.dataset.table;
        renderTable();
      });
    });

    $('#btn-reset-view').addEventListener('click', function () {
      if (lastSvg && lastSvg.resetView) lastSvg.resetView();
    });

    $('#btn-save-svg').addEventListener('click', function () {
      if (!lastSvg) return;
      var clone = lastSvg.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      var style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
      style.textContent = AUTOMATON_SVG_CSS;
      clone.insertBefore(style, clone.firstChild);
      download(slug(project.name) + '-' + automatonKind + '.svg',
        new XMLSerializer().serializeToString(clone), 'image/svg+xml');
    });

    $('#btn-copy').addEventListener('click', function () {
      var code = currentCode();
      if (code) copyToClipboard(code, this);
    });

    $('#btn-download').addEventListener('click', function () {
      var code = currentCode();
      if (!code) {
        alert('Corrige los errores de las reglas antes de generar el código.');
        return;
      }
      download('lexer.cpp', code, 'text/x-c++src;charset=utf-8');
    });

    $('#btn-save').addEventListener('click', function () {
      save();
      download(slug(project.name) + '.json', JSON.stringify(project, null, 2), 'application/json');
    });

    $('#btn-open').addEventListener('click', function () { $('#file-input').click(); });

    $('#file-input').addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          loadProject(JSON.parse(String(reader.result)));
        } catch (e) {
          alert('El archivo no es un proyecto válido de ModernFlex.');
        }
      };
      reader.readAsText(file);
      this.value = '';
    });

    $('#btn-examples').addEventListener('click', openExamplesModal);
    $('#set-negate').addEventListener('change', updateSetPreview);

    document.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
        ev.preventDefault();
        var code = currentCode();
        if (code) download('lexer.cpp', code, 'text/x-c++src;charset=utf-8');
      }
    });
  }

  /** Estilos incrustados al exportar el diagrama como SVG suelto. */
  var AUTOMATON_SVG_CSS =
    '.node__body{fill:#fff;stroke:#28304a;stroke-width:1.6}' +
    '.node--accept .node__body{stroke:#a96b06;fill:#fffaf0}' +
    '.node__inner{fill:none;stroke:#a96b06;stroke-width:1.2}' +
    '.node__label{font:600 13px monospace;fill:#16203a}' +
    '.node__token{font:600 10px sans-serif;fill:#a96b06}' +
    '.edge__line{fill:none;stroke:#5c6889;stroke-width:1.35;color:#5c6889}' +
    '.edge--eps .edge__line{stroke:#a8b1c8;color:#a8b1c8;stroke-dasharray:4 3}' +
    '.edge__label{font:11px monospace;fill:#2c3557}' +
    '.edge__label-bg{fill:#f2f5fa;opacity:.92}';

  /* ------------------------------------------------------------------
   * Arranque
   * ----------------------------------------------------------------*/

  function init() {
    buildPalette();
    bind();
    loadProject(restore() || global.MF.blankProject);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(this);
