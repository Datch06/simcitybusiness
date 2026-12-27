@echo off
rem Starts the demo. Nothing is downloaded or installed.
rem Plain ASCII only: the Windows console would garble accented letters.
setlocal
rem From inside the folder, by short paths: "call" reads a line twice, and would eat a "%%" of the folder's name.
pushd "%~dp0"
if not exist "bin\cli.js" goto need_unzip
rem The Node.js of a package first, in runtime\, when there is one and it runs here. Then the one of the computer.
if not exist "runtime\node.exe" goto computer
"runtime\node.exe" --version >nul 2>nul || goto computer
"runtime\node.exe" "bin\cli.js" --demo
goto done

:computer
set "MAJOR="
for /f "tokens=1 delims=v." %%v in ('node --version 2^>nul') do set "MAJOR=%%v"
if not defined MAJOR goto need_node
if %MAJOR% LSS 20 goto need_node
call node "bin\cli.js" --demo

:done
rem A window opened by a double-click closes at once: keep the error in sight.
if errorlevel 1 pause
exit /b

:need_unzip
echo Extract the whole ZIP first (right-click it, Extract All), then start this file again.
echo Extrais d'abord tout le ZIP (clic droit, Extraire tout), puis relance ce fichier.
echo Primero extrae todo el ZIP (clic derecho, Extraer todo) y vuelve a abrir este archivo.
echo Entpacke zuerst das ganze ZIP (Rechtsklick, Alle extrahieren) und starte dann diese Datei erneut.
echo Prima estrai tutto lo ZIP (clic destro, Estrai tutto), poi riapri questo file.
echo Primeiro extraia o ZIP inteiro (clique direito, Extrair Tudo) e abra este arquivo de novo.
pause
exit /b 1

:need_node
echo To start, install Node.js 20 or later from https://nodejs.org and start this file again.
echo Pour commencer, installe Node.js 20 ou plus depuis https://nodejs.org puis relance ce fichier.
echo Para empezar, instala Node.js 20 o posterior desde https://nodejs.org y vuelve a abrir este archivo.
echo Zum Starten installiere Node.js 20 oder neuer von https://nodejs.org und starte diese Datei erneut.
echo Per iniziare, installa Node.js 20 o successivo da https://nodejs.org e riapri questo file.
echo Para iniciar, instale o Node.js 20 ou mais novo em https://nodejs.org e abra este arquivo de novo.
pause
exit /b 1
