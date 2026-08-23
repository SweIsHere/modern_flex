// ===========================================================================
//  Analizador léxico generado automáticamente por ModernFlex
//  Proyecto : Proyecto sin título
//  Generado : 23/8/2026, 3:20:36 p. m.
//
//  Compilar : g++ -std=c++17 -O2 lexer.cpp -o lexer
//  Ejecutar : ./lexer            (lee de la entrada estándar)
//             ./lexer fuente.txt (lee un archivo)
//
//  Motor    : AFD mínimo (Thompson -> subconjuntos -> Hopcroft),
//             recorrido con la regla del trozo más largo.
//  Estados  : 2   Clases de caracteres: 2
//
//  Reglas (en orden de prioridad):
//      1. letras  ::=  [a-z]
// ===========================================================================

#include <cstddef>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

namespace modernflex {

// Tipos de token reconocidos por el analizador.
enum TokenType {
    TK_LETRAS = 0,
    TK_ERROR = 1,   // carácter que no encaja con ninguna regla
    TK_EOF   = 2    // fin de la entrada
};

static const char* const kTokenName[] = {
    "letras", "ERROR", "EOF"
};

// ---------------------------------------------------------------------------
// Tablas del autómata
// ---------------------------------------------------------------------------

static const int kStateCount = 2;
static const int kClassCount = 2;
static const int kStartState = 0;

// Clases de equivalencia: caracteres que el autómata trata igual.
//   clase  0 : otros
//   clase  1 : a-z
static const unsigned char kCharClass[256] = {
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,
     1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0
};

// Transiciones: kTrans[estado][clase] = estado destino, -1 = sin transición.
static const short kTrans[kStateCount][kClassCount] = {
    {  -1,   1 },   // estado   0
    {  -1,  -1 }   // estado   1  letras
};

// Estado final -> número de regla que reconoce (-1 si no es final).
static const short kAccept[kStateCount] = {
     -1,   0
};

// Regla -> token que emite (-1 = la regla descarta el lexema).
static const short kRuleToken[1] = {
      0
};

static const char* const kRuleName[1] = {
    "letras"
};

// ---------------------------------------------------------------------------
// Interfaz pública
// ---------------------------------------------------------------------------

struct Token {
    TokenType   type;    // categoría léxica
    std::string lexeme;  // texto reconocido
    int         line;    // línea donde empieza (1..n)
    int         column;  // columna donde empieza (1..n)

    const char* name() const { return kTokenName[type]; }
};

// Analizador léxico: entrega los tokens uno a uno con next().
class Lexer {
public:
    explicit Lexer(const std::string& source)
        : src_(source), pos_(0), line_(1), column_(1) {}

    // Devuelve el siguiente token; al agotar la entrada devuelve TK_EOF.
    Token next() {
        while (pos_ < src_.size()) {
            const std::size_t start = pos_;
            const int startLine = line_;
            const int startColumn = column_;

            int state = kStartState;
            int lastRule = -1;
            std::size_t lastPos = start;
            std::size_t i = start;

            // Recorrido voraz: se guarda la última posición aceptada.
            while (i < src_.size()) {
                const unsigned char ch = static_cast<unsigned char>(src_[i]);
                const short target = kTrans[state][kCharClass[ch]];
                if (target < 0) break;
                state = target;
                ++i;
                if (kAccept[state] >= 0) {
                    lastRule = kAccept[state];
                    lastPos = i;
                }
            }

            if (lastRule < 0 || lastPos == start) {
                // Ningún patrón encaja: se reporta el carácter y se avanza.
                const std::string bad = src_.substr(start, 1);
                advance(start, start + 1);
                ++errors_;
                return Token{ TK_ERROR, bad, startLine, startColumn };
            }

            const std::string lexeme = src_.substr(start, lastPos - start);
            advance(start, lastPos);
            const short token = kRuleToken[lastRule];
            if (token < 0) continue;   // regla de descarte (espacios, comentarios...)
            return Token{ static_cast<TokenType>(token), lexeme, startLine, startColumn };
        }
        return Token{ TK_EOF, std::string(), line_, column_ };
    }

    // Recorre toda la entrada de una vez.
    std::vector<Token> tokenize() {
        std::vector<Token> out;
        for (;;) {
            Token t = next();
            if (t.type == TK_EOF) break;
            out.push_back(t);
        }
        return out;
    }

    int errorCount() const { return errors_; }

private:
    void advance(std::size_t from, std::size_t to) {
        for (std::size_t k = from; k < to; ++k) {
            if (src_[k] == '\n') { ++line_; column_ = 1; }
            else { ++column_; }
        }
        pos_ = to;
    }

    std::string src_;
    std::size_t pos_;
    int line_;
    int column_;
    int errors_ = 0;
};

}  // namespace modernflex

// ---------------------------------------------------------------------------
// Programa de prueba: lee una cadena y muestra los tokens reconocidos.
// ---------------------------------------------------------------------------

namespace {

// Convierte saltos de línea y tabuladores en algo imprimible.
std::string visible(const std::string& text) {
    std::string out;
    for (char c : text) {
        if (c == '\n') out += "\\n";
        else if (c == '\t') out += "\\t";
        else if (c == '\r') out += "\\r";
        else out += c;
    }
    return out;
}

}  // namespace

int main(int argc, char** argv) {
    std::string source;

    if (argc > 1) {
        std::ifstream file(argv[1]);
        if (!file) {
            std::cerr << "No se pudo abrir el archivo: " << argv[1] << "\n";
            return 1;
        }
        std::ostringstream buffer;
        buffer << file.rdbuf();
        source = buffer.str();
    } else {
        std::cout << "Cadena a analizar: ";
        std::getline(std::cin, source);
    }

    modernflex::Lexer lexer(source);
    const std::vector<modernflex::Token> tokens = lexer.tokenize();

    std::cout << "\n" << std::left
              << std::setw(5)  << "#"
              << std::setw(18) << "TOKEN"
              << std::setw(24) << "LEXEMA"
              << std::setw(7)  << "LINEA"
              << "COL\n"
              << std::string(58, '-') << "\n";

    int n = 0;
    for (const modernflex::Token& t : tokens) {
        std::cout << std::left
                  << std::setw(5)  << ++n
                  << std::setw(18) << t.name()
                  << std::setw(24) << visible(t.lexeme)
                  << std::setw(7)  << t.line
                  << t.column << "\n";
    }

    std::cout << std::string(58, '-') << "\n"
              << tokens.size() << " token(s), "
              << lexer.errorCount() << " error(es) lexico(s)\n";
    return lexer.errorCount() == 0 ? 0 : 1;
}
