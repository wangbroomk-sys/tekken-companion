# Gera TekkenCompanion.apk em D:\tekken-companion com as ferramentas de D:\app de estudo\.toolchain
# O APK e publico (GitHub): nao leva imagens oficiais. Os retratos escolhem-se no telemovel (botao "Retrato").
$img = "$PSScriptRoot\app\src\main\assets\img"
if (Test-Path $img) { Remove-Item $img -Recurse -Force }
$tc = "D:\app de estudo\.toolchain"
$env:JAVA_HOME = "$tc\jdk"
$env:GRADLE_USER_HOME = "$tc\gradle-home"
& "$tc\gradle\bin\gradle.bat" -p $PSScriptRoot assembleDebug --console=plain
if ($LASTEXITCODE -eq 0) { Copy-Item "$PSScriptRoot\app\build\outputs\apk\debug\app-debug.apk" "$PSScriptRoot\..\TekkenCompanion.apk" -Force }
exit $LASTEXITCODE
