@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo Запуск Comic Director в режиме разработки...
call npm run dev
if errorlevel 1 (
    echo Ошибка запуска режима разработки.
    pause
    exit /b 1
)
