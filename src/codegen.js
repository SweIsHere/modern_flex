/* ============================================================================
 * ModernFlex · src/codegen.js
 * Emite el analizador léxico en C++ (una sola unidad de compilación, sin
 * dependencias externas) a partir del AFD mínimo.
 * ==========================================================================*/
(function (global) {
  'use strict';

  var R = global.MF.regex;

  function sanitize(name, used) {
    var id = String(name || 'TOKEN').toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (/^[0-9]/.test(id)) id = 'T' + id;
    id = 'TK_' + id;
    if (used) {
      var base = id, n = 2;
      while (used[id]) id = base + '_' + (n++);
      used[id] = true;
    }
    return id;
  }

  function cppString(s) {
    return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')
      .replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/\r/g, '\\r') + '"';
  }

  function rows(values, perLine, indent) {
    var out = [], line = [];
    for (var i = 0; i < values.length; i++) {
      line.push(values[i]);
      if (line.length === perLine || i === values.length - 1) {
        out.push(indent + line.join(', ') + (i === values.length - 1 ? '' : ','));
        line = [];
      }
    }
    return out.join('\n');
  }

  function pad(s, n) {
    s = String(s);
    while (s.length < n) s = ' ' + s;
    return s;
  }

  function generate(compiled, options) {
    var opt = Object.assign({
      projectName: 'Analizador léxico',
      className: 'Lexer',
      inputMode: 'all',        // 'all' = todo el texto, 'line' = una sola línea
      emitMain: true,
      trackPosition: true
    }, options || {});

    var min = compiled.min;
    var alpha = compiled.alphabet;
    var rules = compiled.rules;
    var nclasses = alpha.count;

    // --- Tokens: solo las reglas que emiten -------------------------------
    var used = Object.create(null);
    var tokenIds = [];       // por regla: nombre C++ o null si se omite
    var tokenNames = [];     // nombres en el orden del enum
    rules.forEach(function (rule) {
      if (rule.action === 'skip') { tokenIds.push(null); return; }
      var id = sanitize(rule.name, used);
      tokenIds.push(id);
      tokenNames.push({ id: id, label: rule.name });
    });

    var ruleToken = rules.map(function (rule, i) {
      if (tokenIds[i] === null) return -1;
      return tokenNames.findIndex(function (t) { return t.id === tokenIds[i]; });
    });

    var L = [];
    var date = new Date().toLocaleString('es-PE');

    L.push('// ===========================================================================');
    L.push('//  Analizador léxico generado automáticamente por ModernFlex');
    L.push('//  Proyecto : ' + opt.projectName);
    L.push('//  Generado : ' + date);
    L.push('//');
    L.push('//  Compilar : g++ -std=c++17 -O2 lexer.cpp -o lexer');
    L.push('//  Ejecutar : ./lexer            (lee de la entrada estándar)');
    L.push('//             ./lexer fuente.txt (lee un archivo)');
    L.push('//');
    L.push('//  Motor    : AFD mínimo (Thompson -> subconjuntos -> Hopcroft),');
    L.push('//             recorrido con la regla del trozo más largo.');
    L.push('//  Estados  : ' + min.count + '   Clases de caracteres: ' + nclasses);
    L.push('//');
    L.push('//  Reglas (en orden de prioridad):');
    rules.forEach(function (rule, i) {
      L.push('//    ' + pad(i + 1, 3) + '. ' + rule.name +
        (rule.action === 'skip' ? '  [omitido]' : '') + '  ::=  ' + rule.regex);
    });
    L.push('// ===========================================================================');
    L.push('');
    L.push('#include <cstddef>');
    L.push('#include <fstream>');
    L.push('#include <iomanip>');
    L.push('#include <iostream>');
    L.push('#include <sstream>');
    L.push('#include <string>');
    L.push('#include <vector>');
    L.push('');
    L.push('namespace modernflex {');
    L.push('');

    // --- enum -------------------------------------------------------------
    L.push('// Tipos de token reconocidos por el analizador.');
    L.push('enum TokenType {');
    tokenNames.forEach(function (t, i) {
      L.push('    ' + t.id + ' = ' + i + ',');
    });
    L.push('    TK_ERROR = ' + tokenNames.length + ',   // carácter que no encaja con ninguna regla');
    L.push('    TK_EOF   = ' + (tokenNames.length + 1) + '    // fin de la entrada');
    L.push('};');
    L.push('');
    L.push('static const char* const kTokenName[] = {');
    L.push(rows(tokenNames.map(function (t) { return cppString(t.label); }).concat([cppString('ERROR'), cppString('EOF')]), 6, '    '));
    L.push('};');
    L.push('');

    // --- tablas -----------------------------------------------------------
    L.push('// ---------------------------------------------------------------------------');
    L.push('// Tablas del autómata');
    L.push('// ---------------------------------------------------------------------------');
    L.push('');
    L.push('static const int kStateCount = ' + min.count + ';');
    L.push('static const int kClassCount = ' + nclasses + ';');
    L.push('static const int kStartState = ' + min.start + ';');
    L.push('');
    L.push('// Clases de equivalencia: caracteres que el autómata trata igual.');
    alpha.classes.forEach(function (k, i) {
      L.push('//   clase ' + pad(i, 2) + ' : ' + k.label);
    });
    L.push('static const unsigned char kCharClass[256] = {');
    L.push(rows(Array.from(alpha.classOf).map(function (v) { return pad(v, 2); }), 16, '    '));
    L.push('};');
    L.push('');

    L.push('// Transiciones: kTrans[estado][clase] = estado destino, -1 = sin transición.');
    L.push('static const short kTrans[kStateCount][kClassCount] = {');
    for (var s = 0; s < min.count; s++) {
      var row = [];
      for (var c = 0; c < nclasses; c++) row.push(pad(min.trans[s][c], 3));
      var acc = min.accept[s] >= 0 ? '  ' + rules[min.accept[s]].name : '';
      L.push('    { ' + row.join(', ') + ' }' + (s === min.count - 1 ? '' : ',') +
        '   // estado ' + pad(s, 3) + acc);
    }
    L.push('};');
    L.push('');

    L.push('// Estado final -> número de regla que reconoce (-1 si no es final).');
    L.push('static const short kAccept[kStateCount] = {');
    L.push(rows(min.accept.map(function (v) { return pad(v, 3); }), 16, '    '));
    L.push('};');
    L.push('');

    L.push('// Regla -> token que emite (-1 = la regla descarta el lexema).');
    L.push('static const short kRuleToken[' + rules.length + '] = {');
    L.push(rows(ruleToken.map(function (v) { return pad(v, 3); }), 16, '    '));
    L.push('};');
    L.push('');
    L.push('static const char* const kRuleName[' + rules.length + '] = {');
    L.push(rows(rules.map(function (r) { return cppString(r.name); }), 4, '    '));
    L.push('};');
    L.push('');

    // --- Token ------------------------------------------------------------
    L.push('// ---------------------------------------------------------------------------');
    L.push('// Interfaz pública');
    L.push('// ---------------------------------------------------------------------------');
    L.push('');
    L.push('struct Token {');
    L.push('    TokenType   type;    // categoría léxica');
    L.push('    std::string lexeme;  // texto reconocido');
    L.push('    int         line;    // línea donde empieza (1..n)');
    L.push('    int         column;  // columna donde empieza (1..n)');
    L.push('');
    L.push('    const char* name() const { return kTokenName[type]; }');
    L.push('};');
    L.push('');
    L.push('// Analizador léxico: entrega los tokens uno a uno con next().');
    L.push('class ' + opt.className + ' {');
    L.push('public:');
    L.push('    explicit ' + opt.className + '(const std::string& source)');
    L.push('        : src_(source), pos_(0), line_(1), column_(1) {}');
    L.push('');
    L.push('    // Devuelve el siguiente token; al agotar la entrada devuelve TK_EOF.');
    L.push('    Token next() {');
    L.push('        while (pos_ < src_.size()) {');
    L.push('            const std::size_t start = pos_;');
    L.push('            const int startLine = line_;');
    L.push('            const int startColumn = column_;');
    L.push('');
    L.push('            int state = kStartState;');
    L.push('            int lastRule = -1;');
    L.push('            std::size_t lastPos = start;');
    L.push('            std::size_t i = start;');
    L.push('');
    L.push('            // Recorrido voraz: se guarda la última posición aceptada.');
    L.push('            while (i < src_.size()) {');
    L.push('                const unsigned char ch = static_cast<unsigned char>(src_[i]);');
    L.push('                const short target = kTrans[state][kCharClass[ch]];');
    L.push('                if (target < 0) break;');
    L.push('                state = target;');
    L.push('                ++i;');
    L.push('                if (kAccept[state] >= 0) {');
    L.push('                    lastRule = kAccept[state];');
    L.push('                    lastPos = i;');
    L.push('                }');
    L.push('            }');
    L.push('');
    L.push('            if (lastRule < 0 || lastPos == start) {');
    L.push('                // Ningún patrón encaja: se reporta el carácter y se avanza.');
    L.push('                const std::string bad = src_.substr(start, 1);');
    L.push('                advance(start, start + 1);');
    L.push('                ++errors_;');
    L.push('                return Token{ TK_ERROR, bad, startLine, startColumn };');
    L.push('            }');
    L.push('');
    L.push('            const std::string lexeme = src_.substr(start, lastPos - start);');
    L.push('            advance(start, lastPos);');
    L.push('            const short token = kRuleToken[lastRule];');
    L.push('            if (token < 0) continue;   // regla de descarte (espacios, comentarios...)');
    L.push('            return Token{ static_cast<TokenType>(token), lexeme, startLine, startColumn };');
    L.push('        }');
    L.push('        return Token{ TK_EOF, std::string(), line_, column_ };');
    L.push('    }');
    L.push('');
    L.push('    // Recorre toda la entrada de una vez.');
    L.push('    std::vector<Token> tokenize() {');
    L.push('        std::vector<Token> out;');
    L.push('        for (;;) {');
    L.push('            Token t = next();');
    L.push('            if (t.type == TK_EOF) break;');
    L.push('            out.push_back(t);');
    L.push('        }');
    L.push('        return out;');
    L.push('    }');
    L.push('');
    L.push('    int errorCount() const { return errors_; }');
    L.push('');
    L.push('private:');
    L.push('    void advance(std::size_t from, std::size_t to) {');
    L.push('        for (std::size_t k = from; k < to; ++k) {');
    L.push('            if (src_[k] == \'\\n\') { ++line_; column_ = 1; }');
    L.push('            else { ++column_; }');
    L.push('        }');
    L.push('        pos_ = to;');
    L.push('    }');
    L.push('');
    L.push('    std::string src_;');
    L.push('    std::size_t pos_;');
    L.push('    int line_;');
    L.push('    int column_;');
    L.push('    int errors_ = 0;');
    L.push('};');
    L.push('');
    L.push('}  // namespace modernflex');
    L.push('');

    if (opt.emitMain) {
      L.push('// ---------------------------------------------------------------------------');
      L.push('// Programa de prueba: lee una cadena y muestra los tokens reconocidos.');
      L.push('// ---------------------------------------------------------------------------');
      L.push('');
      L.push('namespace {');
      L.push('');
      L.push('// Convierte saltos de línea y tabuladores en algo imprimible.');
      L.push('std::string visible(const std::string& text) {');
      L.push('    std::string out;');
      L.push('    for (char c : text) {');
      L.push('        if (c == \'\\n\') out += "\\\\n";');
      L.push('        else if (c == \'\\t\') out += "\\\\t";');
      L.push('        else if (c == \'\\r\') out += "\\\\r";');
      L.push('        else out += c;');
      L.push('    }');
      L.push('    return out;');
      L.push('}');
      L.push('');
      L.push('}  // namespace');
      L.push('');
      L.push('int main(int argc, char** argv) {');
      L.push('    std::string source;');
      L.push('');
      L.push('    if (argc > 1) {');
      L.push('        std::ifstream file(argv[1]);');
      L.push('        if (!file) {');
      L.push('            std::cerr << "No se pudo abrir el archivo: " << argv[1] << "\\n";');
      L.push('            return 1;');
      L.push('        }');
      L.push('        std::ostringstream buffer;');
      L.push('        buffer << file.rdbuf();');
      L.push('        source = buffer.str();');
      L.push('    } else {');
      if (opt.inputMode === 'line') {
        L.push('        std::cout << "Cadena a analizar: ";');
        L.push('        std::getline(std::cin, source);');
      } else {
        L.push('        std::cout << "Texto a analizar. Para terminar, en una linea vacia:\\n"');
        L.push('                     "  Windows      -> Enter, Ctrl+Z, Enter\\n"');
        L.push('                     "  Linux/macOS  -> Ctrl+D\\n"');
        L.push('                     "Tambien puedes pasar un archivo: lexer fuente.txt\\n\\n";');
        L.push('        std::ostringstream buffer;');
        L.push('        buffer << std::cin.rdbuf();');
        L.push('        source = buffer.str();');
      }
      L.push('    }');
      L.push('');
      L.push('    modernflex::' + opt.className + ' lexer(source);');
      L.push('    const std::vector<modernflex::Token> tokens = lexer.tokenize();');
      L.push('');
      L.push('    std::cout << "\\n" << std::left');
      L.push('              << std::setw(5)  << "#"');
      L.push('              << std::setw(18) << "TOKEN"');
      L.push('              << std::setw(24) << "LEXEMA"');
      L.push('              << std::setw(7)  << "LINEA"');
      L.push('              << "COL\\n"');
      L.push('              << std::string(58, \'-\') << "\\n";');
      L.push('');
      L.push('    int n = 0;');
      L.push('    for (const modernflex::Token& t : tokens) {');
      L.push('        std::cout << std::left');
      L.push('                  << std::setw(5)  << ++n');
      L.push('                  << std::setw(18) << t.name()');
      L.push('                  << std::setw(24) << visible(t.lexeme)');
      L.push('                  << std::setw(7)  << t.line');
      L.push('                  << t.column << "\\n";');
      L.push('    }');
      L.push('');
      L.push('    std::cout << std::string(58, \'-\') << "\\n"');
      L.push('              << tokens.size() << " token(s), "');
      L.push('              << lexer.errorCount() << " error(es) lexico(s)\\n";');
      L.push('    return lexer.errorCount() == 0 ? 0 : 1;');
      L.push('}');
    }

    L.push('');
    return L.join('\n');
  }

  global.MF.codegen = { generate: generate, sanitize: sanitize };
})(this);
