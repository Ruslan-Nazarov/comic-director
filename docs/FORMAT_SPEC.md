# Спецификация открытого формата проекта `.comicproj`

Проект **Comic Director** хранится в одном из двух совместимых открытых представлений, оба из которых читаются функцией `loadProjectFromSqlite` / `deserializePortableComicProj`:

## 1. Рабочий формат SQLite (`.comicproj`)

Стандартная база данных SQLite 3 (`node:sqlite`), содержащая 4 таблицы:

```sql
CREATE TABLE project_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE project_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  schema_version INTEGER NOT NULL,
  checksum_sha256 TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE TABLE assets (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  checksum_sha256 TEXT NOT NULL,
  data BLOB NOT NULL
);

CREATE TABLE backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  checksum_sha256 TEXT NOT NULL,
  payload_json TEXT NOT NULL
);
```

- **Атомарное сохранение**: запись выполняется во временный файл `*.tmp`, после чего выполняется атомарная замена (`renameSync`).
- **Контроль целостности**: при чтении вычисляется SHA-256 от `payload_json`. В случае повреждения основного состояния система проверяет последнюю неповреждённую запись в таблице `backups`.

## 2. Переносимый пакетный формат (`.comicproj` / ZIP)

Стандартный ZIP-архив для переноса на другой компьютер со всеми внешними ресурсами:

```text
project.comicproj (ZIP)
├── manifest.json     # Метаданные, версия схемы, контрольные суммы FNV-1a
├── project.json      # Полное дерево проекта в JSON (схема v2)
└── assets/           # Встроенные 3D-модели, текстуры, изображения и аудиофайлы
    └── ...
```

## 3. Схема JSON проекта (`schemaVersion: 2`)

Корневой объект `Project` валидируется через `ProjectSchema` (`src/modules/core/schemas.ts`):
- `metadata` — стабильный `id`, название, автор, дата создания/изменения, `schemaVersion`, язык.
- `storylines`, `chapters`, `scenes`, `scriptBlocks`, `scriptVersions`.
- `characters` — глобальные шаблоны персонажей (`CharacterTemplate`).
- `shots` — постановочные кадры со ссылкой на `(sceneId, stateId, cameraId)` и независимыми `retouchLayers`.
- `pages` — страницы (`ComicPage`), панели (`ComicPanel`) и пузыри текста (`LetteringBubble`).
- `animatic`, `publication`, `aiSettings`, `savedPoses`, `savedLightingSchemes`, `savedArtStyles`.

### Миграция версий

Проекты со схемой `schemaVersion: 1` автоматически обновляются до `v2` функцией `migrateProjectSchema`.

## 4. Многослойный экспорт OpenRaster (`.ora`)

Экспорт `.ora` соответствует открытой спецификации freedesktop:
1. `mimetype` — первая запись в ZIP **без сжатия** (`image/openraster`).
2. `stack.xml` — XML-описание слоёв (`3D Сцена и панели`, `2D Ретушь и правки`, `Реплики и типографика`).
3. `mergedimage.png` и `Thumbnails/thumbnail.png`.
4. `data/layer_3d.png`, `data/layer_retouch.png`, `data/layer_lettering.png`.
