# Инструкция по сборке и тестированию Comic Director

## Требования к окружению

- **ОС**: Windows 10 / Windows 11 (x64)
- **Node.js**: v22+ (протестировано на `v24.15.0` со встроенным `node:sqlite`)
- **npm**: v10+
- **FFmpeg** (опционально для H.264 MP4-рендера; при отсутствии используется встроенный ISO-BMFF генератор)

## Установка зависимостей

```powershell
npm install
```

## Режим разработки

- Запуск веб-интерфейса (Vite):
  ```powershell
  npm run dev:web
  ```
- Запуск полного настольного приложения Electron в режиме разработки:
  ```powershell
  npm run dev
  ```

## Проверка типов и сборка

- Проверка TypeScript (клиент + Electron):
  ```powershell
  npm run typecheck
  ```
- Сборка веб-бандла и основного процесса Electron:
  ```powershell
  npm run build
  ```
- Сборка установщика NSIS (`.exe`) и портативной сборки для Windows x64 в папку `release/`:
  ```powershell
  npm run build:win
  ```

## Автоматическое тестирование

- Модульные и сквозные интеграционные тесты (Vitest):
  ```powershell
  npm test
  ```
- E2E и визуальные регрессионные тесты (Playwright):
  ```powershell
  npx playwright install chromium
  npm run test:e2e
  ```
