@echo off
setlocal
cd /d "%~dp0"
echo ==========================================
echo   PrintCost 3D - Instalacion y arranque
echo ==========================================
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Instala Node.js 22 o superior desde https://nodejs.org/
  pause
  exit /b 1
)
echo Instalando dependencias...
call npm install
if errorlevel 1 (
  echo No se pudieron instalar las dependencias. Revisa tu conexion e intenta de nuevo.
  pause
  exit /b 1
)
echo.
echo Abriendo el servidor de desarrollo...
call npm run dev
pause
