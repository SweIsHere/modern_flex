/* ============================================================================
 * ModernFlex · src/viz.js
 * Dibuja autómatas (SVG con desplazamiento y zoom) y tablas de transiciones.
 * ==========================================================================*/
(function (global) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var RADIUS = 22;
  var DX = 165;
  var DY = 92;
  var PAD = 60;

  function el(name, attrs, parent) {
    var node = document.createElementNS(NS, name);
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(node);
    return node;
  }

  /* ------------------------------------------------------------------
   * Modelo intermedio para dibujar
   * ----------------------------------------------------------------*/

  /** AFD (o AFD mínimo) -> grafo. */
  function graphFromDFA(dfa, alphabet, rules) {
    var edges = Object.create(null);
    for (var s = 0; s < dfa.count; s++) {
      for (var c = 0; c < alphabet.count; c++) {
        var t = dfa.trans[s][c];
        if (t < 0) continue;
        var key = s + '>' + t;
        (edges[key] || (edges[key] = { from: s, to: t, labels: [] })).labels.push(alphabet.classes[c].label);
      }
    }
    var accept = Object.create(null);
    dfa.accept.forEach(function (a, i) {
      if (a >= 0) accept[i] = rules[a] ? rules[a].name : String(a);
    });
    return {
      count: dfa.count,
      start: dfa.start,
      accept: accept,
      edges: Object.keys(edges).map(function (k) {
        var e = edges[k];
        return { from: e.from, to: e.to, label: e.labels.join(', ') };
      })
    };
  }

  /** AFN de Thompson -> grafo (incluye las transiciones ε). */
  function graphFromNFA(nfa, alphabet, rules) {
    var edges = Object.create(null);
    function add(from, to, label) {
      var key = from + '>' + to;
      var e = edges[key] || (edges[key] = { from: from, to: to, labels: [] });
      if (e.labels.indexOf(label) < 0) e.labels.push(label);
    }
    nfa.eps.forEach(function (list, s) {
      list.forEach(function (t) { add(s, t, 'ε'); });
    });
    nfa.moves.forEach(function (list, s) {
      list.forEach(function (m) { add(s, m[1], alphabet.classes[m[0]].label); });
    });
    var accept = Object.create(null);
    nfa.acceptOf.forEach(function (a, i) {
      if (a >= 0) accept[i] = rules[a] ? rules[a].name : String(a);
    });
    return {
      count: nfa.count,
      start: nfa.start,
      accept: accept,
      edges: Object.keys(edges).map(function (k) {
        var e = edges[k];
        return { from: e.from, to: e.to, label: e.labels.join(', ') };
      })
    };
  }

  /* ------------------------------------------------------------------
   * Disposición por capas (BFS desde el estado inicial)
   * ----------------------------------------------------------------*/

  function layout(graph) {
    var layer = new Array(graph.count).fill(-1);
    var adj = [];
    for (var i = 0; i < graph.count; i++) adj.push([]);
    graph.edges.forEach(function (e) { if (e.from !== e.to) adj[e.from].push(e.to); });

    var queue = [graph.start];
    layer[graph.start] = 0;
    while (queue.length) {
      var s = queue.shift();
      adj[s].forEach(function (t) {
        if (layer[t] < 0) { layer[t] = layer[s] + 1; queue.push(t); }
      });
    }
    var maxLayer = 0;
    layer.forEach(function (l) { if (l > maxLayer) maxLayer = l; });
    for (var k = 0; k < graph.count; k++) if (layer[k] < 0) layer[k] = ++maxLayer;

    var buckets = [];
    for (var b = 0; b <= maxLayer; b++) buckets.push([]);
    layer.forEach(function (l, state) { buckets[l].push(state); });

    var tallest = buckets.reduce(function (m, col) { return Math.max(m, col.length); }, 1);
    var pos = [];
    buckets.forEach(function (col, li) {
      var height = (col.length - 1) * DY;
      var top = ((tallest - 1) * DY - height) / 2;
      col.forEach(function (state, idx) {
        pos[state] = { x: PAD + li * DX, y: PAD + top + idx * DY };
      });
    });

    return {
      pos: pos,
      width: PAD * 2 + maxLayer * DX,
      height: PAD * 2 + (tallest - 1) * DY
    };
  }

  /* ------------------------------------------------------------------
   * Dibujo
   * ----------------------------------------------------------------*/

  function draw(container, graph, options) {
    options = options || {};
    container.innerHTML = '';

    if (graph.count > (options.maxStates || 120)) {
      var warn = document.createElement('p');
      warn.className = 'empty';
      warn.textContent = 'El autómata tiene ' + graph.count +
        ' estados: demasiados para dibujarlos de forma legible. Usa la pestaña Tabla.';
      container.appendChild(warn);
      return null;
    }

    var lay = layout(graph);
    var svg = el('svg', {
      class: 'automaton',
      viewBox: '0 0 ' + lay.width + ' ' + lay.height,
      preserveAspectRatio: 'xMidYMid meet'
    }, container);

    var defs = el('defs', null, svg);
    var marker = el('marker', {
      id: 'mf-arrow', viewBox: '0 0 10 10', refX: '9', refY: '5',
      markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse'
    }, defs);
    el('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: 'currentColor' }, marker);

    var gEdges = el('g', { class: 'edges' }, svg);
    var gNodes = el('g', { class: 'nodes' }, svg);

    // Pares con arista de ida y vuelta: se curvan para no solaparse.
    var pairs = Object.create(null);
    graph.edges.forEach(function (e) { pairs[e.from + '>' + e.to] = true; });

    graph.edges.forEach(function (e) {
      var a = lay.pos[e.from], b = lay.pos[e.to];
      if (!a || !b) return;
      var group = el('g', { class: 'edge' + (e.label === 'ε' ? ' edge--eps' : '') }, gEdges);
      var labelPoint;

      if (e.from === e.to) {
        var d = 'M ' + (a.x - 12) + ' ' + (a.y - RADIUS + 4) +
          ' C ' + (a.x - 46) + ' ' + (a.y - RADIUS - 52) + ', ' +
          (a.x + 46) + ' ' + (a.y - RADIUS - 52) + ', ' +
          (a.x + 12) + ' ' + (a.y - RADIUS + 4);
        el('path', { d: d, class: 'edge__line', 'marker-end': 'url(#mf-arrow)' }, group);
        labelPoint = { x: a.x, y: a.y - RADIUS - 34 };
      } else {
        var dx = b.x - a.x, dy = b.y - a.y;
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var bend = pairs[e.to + '>' + e.from] ? 26 : (a.x === b.x ? 34 : 14);
        var mx = (a.x + b.x) / 2 - (dy / len) * bend;
        var my = (a.y + b.y) / 2 + (dx / len) * bend;
        var p1 = trim(a, { x: mx, y: my }, RADIUS + 2);
        var p2 = trim(b, { x: mx, y: my }, RADIUS + 6);
        el('path', {
          d: 'M ' + p1.x + ' ' + p1.y + ' Q ' + mx + ' ' + my + ' ' + p2.x + ' ' + p2.y,
          class: 'edge__line', 'marker-end': 'url(#mf-arrow)'
        }, group);
        labelPoint = {
          x: 0.25 * p1.x + 0.5 * mx + 0.25 * p2.x,
          y: 0.25 * p1.y + 0.5 * my + 0.25 * p2.y
        };
      }

      var text = e.label.length > 20 ? e.label.slice(0, 19) + '…' : e.label;
      var label = el('text', {
        x: labelPoint.x, y: labelPoint.y, class: 'edge__label',
        'text-anchor': 'middle', 'dominant-baseline': 'middle'
      }, group);
      label.textContent = text;
      if (text !== e.label) el('title', null, label).textContent = e.label;
      // Fondo del texto: rectángulo aproximado bajo la etiqueta.
      var w = text.length * 6.6 + 8;
      var bg = el('rect', {
        x: labelPoint.x - w / 2, y: labelPoint.y - 9, width: w, height: 18,
        rx: 5, class: 'edge__label-bg'
      });
      group.insertBefore(bg, label);
    });

    Object.keys(lay.pos).forEach(function (key) {
      var state = +key;
      var p = lay.pos[state];
      var isAccept = graph.accept[state] !== undefined;
      var g = el('g', {
        class: 'node' + (isAccept ? ' node--accept' : '') + (state === graph.start ? ' node--start' : ''),
        transform: 'translate(' + p.x + ',' + p.y + ')'
      }, gNodes);

      if (state === graph.start) {
        el('path', {
          d: 'M ' + (-RADIUS - 34) + ' 0 L ' + (-RADIUS - 4) + ' 0',
          class: 'edge__line', 'marker-end': 'url(#mf-arrow)'
        }, g);
      }
      el('circle', { r: RADIUS, class: 'node__body' }, g);
      if (isAccept) el('circle', { r: RADIUS - 4.5, class: 'node__inner' }, g);
      var t = el('text', { class: 'node__label', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
      t.textContent = state;
      if (isAccept) {
        var tag = el('text', {
          class: 'node__token', y: RADIUS + 16, 'text-anchor': 'middle'
        }, g);
        tag.textContent = graph.accept[state];
      }
    });

    enablePanZoom(svg, lay);
    return svg;
  }

  /** Punto sobre la circunferencia del nodo `c` en dirección a `towards`. */
  function trim(c, towards, r) {
    var dx = towards.x - c.x, dy = towards.y - c.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: c.x + (dx / len) * r, y: c.y + (dy / len) * r };
  }

  function enablePanZoom(svg, lay) {
    var view = { x: 0, y: 0, w: lay.width, h: lay.height };
    var dragging = false, last = null;

    function apply() {
      svg.setAttribute('viewBox', view.x + ' ' + view.y + ' ' + view.w + ' ' + view.h);
    }

    svg.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var factor = ev.deltaY > 0 ? 1.12 : 0.89;
      var rect = svg.getBoundingClientRect();
      var px = (ev.clientX - rect.left) / rect.width;
      var py = (ev.clientY - rect.top) / rect.height;
      var nw = Math.min(Math.max(view.w * factor, 120), lay.width * 6);
      var nh = nw * (view.h / view.w);
      view.x += (view.w - nw) * px;
      view.y += (view.h - nh) * py;
      view.w = nw; view.h = nh;
      apply();
    }, { passive: false });

    svg.addEventListener('pointerdown', function (ev) {
      dragging = true;
      last = { x: ev.clientX, y: ev.clientY };
      svg.setPointerCapture(ev.pointerId);
      svg.classList.add('is-dragging');
    });
    svg.addEventListener('pointermove', function (ev) {
      if (!dragging) return;
      var rect = svg.getBoundingClientRect();
      view.x -= (ev.clientX - last.x) * (view.w / rect.width);
      view.y -= (ev.clientY - last.y) * (view.h / rect.height);
      last = { x: ev.clientX, y: ev.clientY };
      apply();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (name) {
      svg.addEventListener(name, function () {
        dragging = false;
        svg.classList.remove('is-dragging');
      });
    });

    svg.resetView = function () {
      view = { x: 0, y: 0, w: lay.width, h: lay.height };
      apply();
    };
  }

  /* ------------------------------------------------------------------
   * Tabla de transiciones
   * ----------------------------------------------------------------*/

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function transitionTable(dfa, alphabet, rules) {
    var html = ['<table class="ttable"><thead><tr>',
      '<th class="ttable__corner">estado</th>'];
    alphabet.classes.forEach(function (k, i) {
      html.push('<th title="clase ' + i + ': ' + escapeHtml(k.label) + '"><span class="ttable__cls">c' + i +
        '</span><span class="ttable__range">' + escapeHtml(k.label) + '</span></th>');
    });
    html.push('<th class="ttable__accept">token</th></tr></thead><tbody>');

    for (var s = 0; s < dfa.count; s++) {
      var accept = dfa.accept[s];
      html.push('<tr' + (accept >= 0 ? ' class="is-accept"' : '') + '>');
      html.push('<th scope="row">' + (s === dfa.start ? '→ ' : '') + s + '</th>');
      for (var c = 0; c < alphabet.count; c++) {
        var t = dfa.trans[s][c];
        html.push(t < 0 ? '<td class="is-empty">·</td>' : '<td>' + t + '</td>');
      }
      html.push('<td class="ttable__accept">' +
        (accept >= 0 ? escapeHtml(rules[accept].name) : '') + '</td></tr>');
    }
    html.push('</tbody></table>');
    return html.join('');
  }

  global.MF.viz = {
    graphFromDFA: graphFromDFA,
    graphFromNFA: graphFromNFA,
    draw: draw,
    transitionTable: transitionTable,
    escapeHtml: escapeHtml
  };
})(this);
