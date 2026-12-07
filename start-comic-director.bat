@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "EXE_PATH=%~dp0release\win-unpacked\Comic Director.exe"
set "PORTABLE_PATH=%~dp0release\Comic Director-1.0.0-portable.exe"

if exist "%EXE_PATH%" (
    echo Запуск Comic Director...
    start "" "%EXE_PATH%"
    exit /b 0
)

if exist "%PORTABLE_PATH%" (
    echo Запуск портативной версии Comic Director...
    start "" "%PORTABLE_PATH%"
    exit /b 0
)

echo Собранный .exe не найден. Проверка сборки...
if not exist "%~dp0dist\index.html" (
    echo Выполняется сборка приложения...
    call npm run build
    if errorlevel 1 (
        echo Ошибка при сборке приложения.
        pause
        exit /b 1
    )
)

echo Запуск через Electron...
start "" cmd /c "npx electron ."
exit /b 0
