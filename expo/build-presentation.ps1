param(
    [string]$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Get-Rgb([string]$Hex) {
    $value = $Hex.TrimStart('#')
    $red = [Convert]::ToInt32($value.Substring(0, 2), 16)
    $green = [Convert]::ToInt32($value.Substring(2, 2), 16)
    $blue = [Convert]::ToInt32($value.Substring(4, 2), 16)
    return $red + (256 * $green) + (65536 * $blue)
}

$colors = @{
    Navy = Get-Rgb "07162E"
    Deep = Get-Rgb "030B1C"
    Panel = Get-Rgb "112446"
    Cyan = Get-Rgb "45D3FF"
    Teal = Get-Rgb "24C7BE"
    Orange = Get-Rgb "FFAA32"
    White = Get-Rgb "F7FAFF"
    Muted = Get-Rgb "AAB9D5"
}

function Add-Rect($Slide, [double]$X, [double]$Y, [double]$W, [double]$H, [int]$Fill, [double]$Transparency = 0, [int]$Line = -1, [double]$Radius = 0) {
    $shapeType = if ($Radius -gt 0) { 5 } else { 1 }
    $shape = $Slide.Shapes.AddShape($shapeType, $X, $Y, $W, $H)
    $shape.Fill.ForeColor.RGB = $Fill
    $shape.Fill.Transparency = $Transparency / 100
    if ($Line -eq -1) {
        $shape.Line.Visible = 0
    } else {
        $shape.Line.Visible = -1
        $shape.Line.ForeColor.RGB = $Line
        $shape.Line.Weight = 1.5
    }
    return $shape
}

function Add-Text($Slide, [string]$Text, [double]$X, [double]$Y, [double]$W, [double]$H, [double]$Size, [int]$Color, [string]$Font = "Aptos", [bool]$Bold = $false, [int]$Align = 1) {
    $shape = $Slide.Shapes.AddTextbox(1, $X, $Y, $W, $H)
    $shape.Fill.Visible = 0
    $shape.Line.Visible = 0
    $shape.TextFrame.MarginLeft = 0
    $shape.TextFrame.MarginRight = 0
    $shape.TextFrame.MarginTop = 0
    $shape.TextFrame.MarginBottom = 0
    $shape.TextFrame.WordWrap = -1
    $shape.TextFrame.VerticalAnchor = 3
    $range = $shape.TextFrame.TextRange
    $range.Text = $Text
    $range.Font.Name = $Font
    $range.Font.Size = $Size
    $range.Font.Color.RGB = $Color
    $range.Font.Bold = if ($Bold) { -1 } else { 0 }
    $range.ParagraphFormat.Alignment = $Align
    return $shape
}

function Add-Picture($Slide, [string]$Path, [double]$X, [double]$Y, [double]$W, [double]$H) {
    return $Slide.Shapes.AddPicture($Path, 0, -1, $X, $Y, $W, $H)
}

function Add-Background($Slide, [int]$Color) {
    $Slide.FollowMasterBackground = 0
    $Slide.Background.Fill.Solid()
    $Slide.Background.Fill.ForeColor.RGB = $Color
}

function Add-Step($Slide, [string]$Label, [string]$Meta, [int]$Accent, [double]$BadgeX = 28, [double]$BadgeY = 22) {
    $pill = Add-Rect $Slide $BadgeX $BadgeY 116 34 $colors.Deep 8 $Accent 14
    $null = Add-Text $Slide $Label ($BadgeX + 11) ($BadgeY + 5) 94 23 15 $colors.White "Aptos Display" $true 2
    $null = Add-Text $Slide $Meta 670 26 260 24 12 $colors.White "Aptos" $true 3
}

function Add-Notes($Slide, [string]$Notes) {
    try {
        $placeholders = $Slide.NotesPage.Shapes.Placeholders
        for ($index = 1; $index -le $placeholders.Count; $index++) {
            $placeholder = $placeholders.Item($index)
            if ($placeholder.PlaceholderFormat.Type -eq 2) {
                $placeholder.TextFrame.TextRange.Text = $Notes
                return
            }
        }
    } catch {
        Write-Warning "No se pudieron agregar notas a la diapositiva $($Slide.SlideIndex): $($_.Exception.Message)"
    }
}

function Add-SlideNumber($Slide, [int]$Number) {
    $null = Add-Text $Slide ("{0:00}" -f $Number) 892 505 38 20 10 $colors.Muted "Aptos" $true 3
}

$assetsPath = Join-Path $ProjectRoot "expo\assets"
$diagramPath = Join-Path $ProjectRoot "diagrama-proceso-lexer-cpp.png"
$outputPath = Join-Path $ProjectRoot "expo\ModernFlex-presentacion-guion.pptx"
$pdfPath = Join-Path $ProjectRoot "expo\ModernFlex-presentacion-guion.pdf"
$buildId = [Guid]::NewGuid().ToString("N")
$tempOutputPath = Join-Path $ProjectRoot "expo\ModernFlex-presentacion-guion-$buildId.pptx"
$tempPdfPath = Join-Path $ProjectRoot "expo\ModernFlex-presentacion-guion-$buildId.pdf"

$powerPoint = New-Object -ComObject PowerPoint.Application
$powerPoint.Visible = -1
$presentation = $powerPoint.Presentations.Add()
$presentation.PageSetup.SlideWidth = 960
$presentation.PageSetup.SlideHeight = 540

try {
    # 1 — Apertura
    $slide = $presentation.Slides.Add(1, 12)
    Add-Background $slide $colors.White
    $null = Add-Picture $slide $diagramPath 0 0 960 540
    $null = Add-Rect $slide 0 0 960 82 $colors.Navy 0
    $null = Add-Rect $slide 0 78 960 4 $colors.Orange 0
    $null = Add-Text $slide "ModernFlex" 34 13 300 38 31 $colors.White "Aptos Display" $true
    $null = Add-Text $slide "De reglas a un lexer C++ autónomo" 34 48 470 22 15 $colors.Muted
    $null = Add-Text $slide "0:00–0:30 · Persona 1" 686 31 240 20 12 $colors.White "Aptos" $true 3
    Add-SlideNumber $slide 1
    Add-Notes $slide "ModernFlex convierte reglas escritas por una persona en un lexer C++ que puede trabajar por sí solo. No vamos a explicar el código línea por línea. Seguiremos los cinco pasos del diagrama: definimos las reglas, las interpretamos, construimos el autómata, generamos el programa C++ y finalmente obtenemos tokens. Así veremos cómo la salida de cada etapa se convierte en la entrada de la siguiente."

    # 2 — Reglas
    $slide = $presentation.Slides.Add(2, 12)
    Add-Background $slide $colors.Deep
    $null = Add-Picture $slide (Join-Path $assetsPath "01-reglas-a-codigo.png") 0 0 960 540
    $null = Add-Rect $slide 0 0 960 92 $colors.Deep 12
    Add-Step $slide "PASO 1" "0:30–1:20 · Persona 1" $colors.Orange
    $null = Add-Text $slide "Reglas y expresiones regulares" 170 23 470 38 28 $colors.White "Aptos Display" $true
    $null = Add-Rect $slide 74 444 812 66 $colors.Deep 8 $colors.Cyan 12
    $null = Add-Text $slide "nombre  +  regex  +  emit / skip  +  posición" 105 457 750 35 22 $colors.White "Aptos" $true 2
    Add-SlideNumber $slide 2
    Add-Notes $slide "Bueno, primero explicaremos el proceso del paso 1: reglas y expresiones regulares. Aquí se define qué queremos reconocer en un texto: por ejemplo, identificadores, enteros, espacios u operadores. Para cada regla escribimos un nombre, una expresión regular y una acción, como conservarla como token o ignorarla en el caso de los espacios. index.html muestra estos controles y src/app.js recoge las decisiones del usuario, mantiene su orden y las prepara para compilarse. La salida es una lista ordenada de reglas; el orden importa cuando dos reglas pueden reconocer el mismo texto. Esa lista pasa al parser de expresiones regulares."

    # 3 — Parser
    $slide = $presentation.Slides.Add(3, 12)
    Add-Background $slide $colors.Navy
    $null = Add-Picture $slide (Join-Path $assetsPath "02-pipeline-compilacion.png") 0 0 960 540
    $null = Add-Rect $slide 0 0 960 88 $colors.Deep 0
    $null = Add-Rect $slide 214 178 126 161 $colors.Panel 100 $colors.Orange 14
    $null = Add-Rect $slide 648 78 274 86 $colors.Deep 10 $colors.Orange 12
    $null = Add-Text $slide "[a-zA-Z_][a-zA-Z0-9_]*" 665 91 240 26 16 $colors.Cyan "Cascadia Mono" $true 2
    $null = Add-Text $slide "texto  →  AST   |   error + posición" 662 124 247 23 13 $colors.White "Aptos" $true 2
    Add-Step $slide "PASO 2" "1:20–2:35 · Persona 1" $colors.Orange
    $null = Add-Text $slide "Parser de regex y EBNF" 170 23 470 38 28 $colors.White "Aptos Display" $true
    Add-SlideNumber $slide 3
    Add-Notes $slide "Ahora seguimos con el paso 2: el parser de regex. src/regex.js recibe cada expresión regular como texto y comprueba que esté bien escrita antes de convertirla en una estructura que el programa pueda procesar. Para definir qué sintaxis acepta, el archivo usa una gramática en estilo EBNF. Si una regla es inválida devuelve un error; si es válida entrega su representación organizada a src/dfa.js."

    # 4 — Autómata
    $slide = $presentation.Slides.Add(4, 12)
    Add-Background $slide $colors.Navy
    $null = Add-Picture $slide (Join-Path $assetsPath "02-pipeline-compilacion.png") 0 0 960 540
    $null = Add-Rect $slide 0 0 960 88 $colors.Deep 0
    $null = Add-Rect $slide 364 164 455 205 $colors.Panel 100 $colors.Teal 14
    $null = Add-Rect $slide 590 427 330 66 $colors.Deep 6 $colors.Teal 12
    $null = Add-Text $slide "Thompson → subconjuntos → Hopcroft" 610 438 290 22 14 $colors.Cyan "Aptos" $true 2
    $null = Add-Text $slide "salida: AFD mínimo + prioridad" 610 464 290 18 12 $colors.White "Aptos" $true 2
    Add-Step $slide "PASO 3" "2:35–3:55 · Persona 1" $colors.Teal
    $null = Add-Text $slide "Construcción del autómata" 170 23 470 38 28 $colors.White "Aptos Display" $true
    Add-SlideNumber $slide 4
    Add-Notes $slide "El paso 3 es la construcción del autómata. src/dfa.js recibe las reglas ya interpretadas y las une en un modelo de estados y transiciones. Ese modelo recorre un texto y decide qué regla coincide en cada parte. Internamente el módulo pasa por varias transformaciones hasta obtener un autómata determinista y optimizado, pero lo esencial es su salida: contiene las transiciones necesarias y la prioridad de las reglas. Es decir, no solo sabe reconocer texto, sino también qué regla debe ganar cuando hay varias posibilidades. Este modelo es la pieza central: app.js puede usarlo para probar las reglas y codegen.js puede convertirlo en C++."

    # 5 — Relevo
    $slide = $presentation.Slides.Add(5, 12)
    Add-Background $slide $colors.Deep
    $null = Add-Picture $slide (Join-Path $assetsPath "06-cpp-independiente.png") 0 0 960 540
    $null = Add-Rect $slide 0 0 960 540 $colors.Deep 28
    $null = Add-Rect $slide 68 180 310 154 $colors.Navy 6 $colors.Cyan 16
    $null = Add-Text $slide "AFD mínimo" 94 202 258 35 27 $colors.Cyan "Aptos Display" $true 2
    $null = Add-Text $slide "Ya reconoce texto`ndentro de ModernFlex" 98 250 250 54 18 $colors.White "Aptos" $false 2
    $null = Add-Text $slide "→" 421 218 118 70 52 $colors.Orange "Aptos Display" $true 2
    $null = Add-Rect $slide 580 180 310 154 $colors.Navy 6 $colors.Orange 16
    $null = Add-Text $slide "lexer.cpp" 605 202 260 35 27 $colors.Orange "Cascadia Mono" $true 2
    $null = Add-Text $slide "Programa C++`nindependiente" 610 250 250 54 18 $colors.White "Aptos" $false 2
    $null = Add-Text $slide "RELEVO · Persona 1 → Persona 2" 310 42 340 25 14 $colors.White "Aptos" $true 2
    Add-SlideNumber $slide 5
    Add-Notes $slide "Hasta aquí tenemos un modelo que reconoce texto, pero todavía está dentro de ModernFlex. Ahora veremos cómo ese mismo modelo se transforma en un archivo C++ independiente y cómo ese archivo genera los tokens."

    # 6 — Generación de C++
    $slide = $presentation.Slides.Add(6, 12)
    Add-Background $slide $colors.Navy
    $null = Add-Picture $slide (Join-Path $assetsPath "03-anatomia-cpp.png") 0 0 960 540
    $null = Add-Rect $slide 0 0 960 88 $colors.Deep 0
    Add-Step $slide "PASO 4" "4:05–5:45 · Persona 2" $colors.Orange
    $null = Add-Text $slide "Generación de C++: tablas + clase Lexer" 170 23 500 38 27 $colors.White "Aptos Display" $true
    $null = Add-Rect $slide 690 473 230 39 $colors.Deep 3 $colors.Orange 12
    $null = Add-Text $slide "serializa; no reinterpreta regex" 704 482 202 20 11 $colors.White "Aptos" $true 2
    Add-SlideNumber $slide 6
    Add-Notes $slide "Continuamos con el paso 4: la generación de C++. src/codegen.js recibe el autómata compilado, las reglas activas y opciones como el nombre del proyecto. Su función principal no vuelve a interpretar las regex: toma el modelo ya validado y lo convierte en un programa C++ completo. Así se arma lexer.cpp en bloques: primero crea los tipos de token; después las tablas con las clases de caracteres, transiciones y estados que aceptan reglas; luego define la estructura Token y la clase Lexer; por último incluye una forma de probar el archivo. El archivo se modifica automáticamente según las reglas que pongamos: una nueva regla que emite token agrega un tipo de token; los cambios en las expresiones cambian las tablas del autómata; y una regla marcada como skip queda configurada para reconocerse pero no devolverse. El resultado vuelve a app.js, que permite verlo, copiarlo o descargarlo como lexer.cpp."

    # 7 — Maximal munch
    $slide = $presentation.Slides.Add(7, 12)
    Add-Background $slide $colors.Deep
    $null = Add-Picture $slide (Join-Path $assetsPath "04-trozo-mas-largo.png") 0 0 960 540
    $null = Add-Rect $slide 0 0 960 88 $colors.Deep 10
    Add-Step $slide "PASO 5" "5:45–6:25 · Persona 2" $colors.Cyan
    $null = Add-Text $slide "El lexer conserva la última aceptación" 170 23 500 38 26 $colors.White "Aptos Display" $true
    $null = Add-Rect $slide 70 454 820 56 $colors.Deep 6 $colors.Cyan 12
    $null = Add-Text $slide "avanza  →  recuerda  →  retrocede  →  emite el trozo más largo" 88 468 784 25 16 $colors.White "Aptos" $true 2
    Add-SlideNumber $slide 7
    Add-Notes $slide "El paso 5 es el lexer final. lexer.cpp recibe texto desde la entrada estándar o desde un archivo y la clase Lexer consulta las tablas generadas para identificar cada fragmento. Devuelve tokens como IDENTIFICADOR, ENTERO, ERROR o EOF, junto con su contenido y posición."

    # 8 — Resultado autónomo
    $slide = $presentation.Slides.Add(8, 12)
    Add-Background $slide $colors.Deep
    $null = Add-Picture $slide (Join-Path $assetsPath "06-cpp-independiente.png") 0 0 960 540
    $null = Add-Rect $slide 0 0 960 90 $colors.Deep 10
    Add-Step $slide "PASO 5" "6:25–7:15 · Persona 2" $colors.Cyan
    $null = Add-Text $slide "Un lexer que trabaja por sí solo" 170 23 500 38 27 $colors.White "Aptos Display" $true
    $null = Add-Rect $slide 567 386 336 105 $colors.Deep 4 $colors.Orange 14
    $null = Add-Text $slide "SALIDA" 590 400 90 18 11 $colors.Orange "Aptos" $true
    $null = Add-Text $slide "IDENTIFICADOR · ENTERO`nERROR · EOF" 590 423 285 48 20 $colors.White "Cascadia Mono" $true
    Add-SlideNumber $slide 8
    Add-Notes $slide "Las reglas de espacios o comentarios pueden reconocerse e ignorarse, mientras que un carácter no contemplado se reporta como error. Esto explica por qué al cambiar una regla en el primer paso cambia el resultado final: se recompila el modelo, se regeneran las tablas y el lexer reconoce exactamente el nuevo conjunto de reglas. Como resultado, este archivo ya no depende del navegador ni de ModernFlex; puede compilarse y ejecutarse como cualquier programa C++."

    # 9 — Reutilización
    $slide = $presentation.Slides.Add(9, 12)
    Add-Background $slide $colors.White
    $null = Add-Picture $slide $diagramPath 0 0 960 540
    $null = Add-Rect $slide 0 0 960 82 $colors.Navy 0
    $null = Add-Text $slide "Un flujo reutilizable, etapa por etapa" 34 20 570 38 28 $colors.White "Aptos Display" $true
    $null = Add-Text $slide "7:15–7:40 · Persona 2" 686 29 240 20 12 $colors.White "Aptos" $true 3
    $null = Add-Rect $slide 220 467 480 45 $colors.Navy 2 $colors.Cyan 12
    $null = Add-Text $slide "Cada salida se convierte en la entrada de la siguiente etapa" 240 479 440 20 13 $colors.White "Aptos" $true 2
    Add-SlideNumber $slide 9
    Add-Notes $slide "El recorrido completo es: reglas en la interfaz, interpretación mediante la gramática EBNF, construcción del autómata, generación de C++ y tokens como salida. Cada etapa tiene una responsabilidad concreta y entrega un resultado reutilizable. Por eso podemos cambiar la interfaz, añadir ejemplos o mostrar el autómata sin modificar el motor; también podríamos crear salidas para otros lenguajes sin volver a diseñar las expresiones regulares."

    # 10 — Cierre
    $slide = $presentation.Slides.Add(10, 12)
    Add-Background $slide $colors.Deep
    $null = Add-Picture $slide (Join-Path $assetsPath "01-reglas-a-codigo.png") 0 0 960 540
    $null = Add-Rect $slide 0 0 960 540 $colors.Deep 34
    $null = Add-Text $slide "Reglas simples." 100 147 760 58 42 $colors.White "Aptos Display" $true 2
    $null = Add-Text $slide "Lexer real." 100 211 760 64 48 $colors.Orange "Aptos Display" $true 2
    $null = Add-Rect $slide 320 295 320 3 $colors.Cyan 0
    $null = Add-Text $slide "La primera etapa de un compilador — lista para integrarse." 170 322 620 50 20 $colors.White "Aptos" $false 2
    $null = Add-Text $slide "7:40–8:00 · Persona 2" 360 438 240 22 13 $colors.Muted "Aptos" $true 2
    Add-SlideNumber $slide 10
    Add-Notes $slide "ModernFlex toma reglas fáciles de definir y las convierte en una base útil para sistemas más grandes. El resultado no es solo un archivo C++: es la primera etapa de un compilador o de cualquier herramienta que necesite entender texto."

    $presentation.SaveAs($tempOutputPath, 24)
    $presentation.SaveAs($tempPdfPath, 32)
} finally {
    $presentation.Close()
    $powerPoint.Quit()
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($presentation) | Out-Null
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($powerPoint) | Out-Null
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}

Move-Item -LiteralPath $tempOutputPath -Destination $outputPath -Force
Move-Item -LiteralPath $tempPdfPath -Destination $pdfPath -Force

Write-Output "PPTX: $outputPath"
Write-Output "PDF:  $pdfPath"
