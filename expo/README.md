# Exposición: ModernFlex enfocado en C++

Material para una grabación de aproximadamente 8 minutos, dividida entre dos personas. Esta versión corresponde a la rama `expo`, donde se retiraron el generador de diagramas, la tabla de transiciones visual y la exportación SVG de la aplicación.

## Qué contar

La exposición responde una sola pregunta: **¿cómo convierte ModernFlex reglas regulares en un lexer C++ autónomo?**

El recorrido es: reglas → AST → clases de caracteres → Thompson → subconjuntos → Hopcroft → `codegen.js` → `lexer.cpp`. Los autómatas intermedios se explican únicamente como pasos internos del compilador; no son outputs del producto.

## Archivos

1. [GUION-8-MIN.md](./GUION-8-MIN.md): texto palabra por palabra, tiempos y acciones.
2. [CHECKLIST-GRABACION.md](./CHECKLIST-GRABACION.md): preparación de pantalla y orden de pestañas.
3. [MAPA-DE-CODIGO.md](./MAPA-DE-CODIGO.md): referencias rápidas y respuestas técnicas.
4. [PROMPTS-IMAGEN.md](./PROMPTS-IMAGEN.md): prompts y procedencia de los recursos visuales.
5. `ModernFlex-presentacion-guion.pptx`: presentación 16:9 sincronizada con cada parte del guion y con notas del orador.
6. `build-presentation.ps1`: generador reproducible de la presentación y su copia en PDF.

## Seis apoyos visuales

- `01-reglas-a-codigo.png`: promesa de la exposición.
- `02-pipeline-compilacion.png`: etapas internas del compilador.
- `03-anatomia-cpp.png`: piezas serializadas en el C++.
- `04-trozo-mas-largo.png`: recorrido *maximal munch*.
- `05-prioridad-reglas.png`: empate resuelto por orden.
- `06-cpp-independiente.png`: separación entre generación y ejecución.

Los recursos `02` y `03` también tienen originales SVG escalables. Las cuatro ilustraciones conceptuales se generaron con la herramienta integrada de imágenes.
