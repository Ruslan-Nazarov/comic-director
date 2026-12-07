# Архитектура приложения Comic Director

Приложение построено по модульному принципу (14 изолированных доменных модулей) с однонаправленным потоком данных через единый `CommandBus` (паттерн Команда + неизменяемые патчи Immer).

## 1. Технологический стек

| Слой | Технология | Назначение |
|---|---|---|
| Настольная оболочка | Electron 35 (IPC, `contextIsolation: true`, `safeStorage`) | Окна, ФС, SQLite, вызов FFmpeg, защита API-ключей |
| UI и состояние | React 19 + TypeScript + Zustand + Immer | Интерфейс из 7 режимов и Undo/Redo до 200 шагов |
| Валидация схем | Zod | Строгая проверка при загрузке и миграции `.comicproj` |
| 3D и 2D рендер | Three.js + `@pixiv/three-vrm` + программный 3D-растеризатор + PixiJS / Canvas2D | Аппаратный предпросмотр, попиксельная стилизация 10 стилей и фоновый экспорт |
| Хранение | SQLite (`node:sqlite` `DatabaseSync`) + ZIP-пакеты (`fflate`) | Атомарное сохранение, резервные копии, журнал восстановления |
| Экспорт | `pdf-lib`, `fflate`, встроенные GIF89a/PNG/ORA/SVG/MP4-кодеры + системный `ffmpeg` | Печатные и цифровые форматы публикаций |
| Тестирование | Vitest + Playwright | Модульные, 20-шаговые приёмочные и E2E/визуальные тесты |

## 2. Карта 14 модулей (`src/modules/`)

1. **`core/`** (`types.ts`, `schemas.ts`, `ids.ts`, `commandBus.ts`) — доменные сущности, Zod-схемы, генератор стабильных ID, `CommandBus` (Undo/Redo).
2. **`story/`** (`storyEngine.ts`) — сценарий, парсер TXT/MD/DOCX, поиск/замена, снимки версий и автономный генератор черновой раскадровки.
3. **`characters/`** (`skeleton.ts`, `expressions.ts`, `consistency.ts`) — 21-суставной скелет, ограничения углов, 2-звенный IK-решатель, опора стоп, взгляд, зеркалирование/смешивание поз, 16 пресетов мимики, система глобального шаблона и локальных переопределений.
4. **`stage/`** (`stageManager.ts`) — сцены, состояния, ветвления, интерполяция, привязка к сетке/поверхностям, парсер OBJ.
5. **`timeline/`** (`timelineEngine.ts`) — раскадровка, проверка правила 180° и взглядов, подсказки ритма, сэмплер аниматика.
6. **`camera/`** (`cameraManager.ts`) — фокусное расстояние ↔ FOV, пресеты планов/ракурсов, проекция 3D→2D, привязка к актёру.
7. **`render/`** (`styles.ts`, `stylizer.ts`, `pngEncoder.ts`, `software3d.ts`, `threeViewportBuilder.ts`) — 10 художественных стилей, Sobel-контуры, растр, штриховка, текстура бумаги, Three.js-сцены и детерминированный программный 3D-рендер.
8. **`layout/`** (`pageLayout.ts`) — форматы страниц (A4, A5, Letter, Webtoon, Custom), полигональные панели, выравнивание.
9. **`lettering/`** (`letteringEngine.ts`, `pageCompositor.ts`) — пузыри речи/SFX, укладка кириллицы, диагностика переполнения, порядка чтения и перекрытия лиц, композитинг страницы с раздельным наложением слоёв 2D-ретуши.
10. **`assets/`** (`poses.ts`, `props.ts`, `locations.ts`, `characters.ts`, `pageTemplates.ts`, `audioSfx.ts`, `library.ts`) — стартовая библиотека (13 персонажей, 115 поз, 16 локаций, 105 предметов, 10 шаблонов страниц, 6 WAV-генераторов) с верифицированными лицензиями `CC0-1.0`.
11. **`storage/`** (`portableFormat.ts`, `sqliteStore.ts`) — SQLite `.comicproj`, атомарная запись, бэкапы, crash-recovery, переносимые ZIP-архивы.
12. **`export/`** (`imageEncoders.ts`, `gifEncoder.ts`, `documentExporters.ts`, `animaticExporters.ts`, `ffmpegExporter.ts`) — PNG, JPEG, WebP, PDF, CBZ, Webtoon, SVG, ORA, GIF89a, MP4.
13. **`ai/`** (`aiEngine.ts`) — подключаемые адаптеры ИИ (`offline-director`, `test-mock`, `local-ollama`, `openai-compatible`), согласие на передачу во внешний API и защита 3D-персонажей от подмены без предупреждения.
14. **`desktop/`** (`demoProject.ts`, `projectStore.ts`, `electronBridge.ts`) — демонстрационный проект, Zustand-стор и мост Electron IPC.

## 3. Независимость уровней

`3D-сцена` (`Scene`, `SceneState`), `2D-ретушь` (`Shot.retouchLayers`) и `Типографика страницы` (`ComicPage.bubbles`) хранятся независимо. Повторный рендер или изменение позы актёра обновляет 3D-основу панели без уничтожения слоёв ретуши и расположения реплик.
