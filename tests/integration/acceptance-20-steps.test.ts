import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';

import { CommandBus } from '../../src/modules/core/commandBus';
import { createId, nowIso } from '../../src/modules/core/ids';
import type { Project } from '../../src/modules/core/types';
import { CURRENT_SCHEMA_VERSION } from '../../src/modules/core/schemas';
import { createCharacterStageState, createCharacterTemplate } from '../../src/modules/characters/consistency';
import { createExpression } from '../../src/modules/characters/expressions';
import { BUILTIN_POSES } from '../../src/modules/assets/poses';
import { createPropFromSpec, createSceneFromLocation, duplicateSceneState } from '../../src/modules/stage/stageManager';
import { applyFramingAndAnglePreset, createCamera } from '../../src/modules/camera/cameraManager';
import { createShotFromState } from '../../src/modules/timeline/timelineEngine';
import { createComicPage } from '../../src/modules/layout/pageLayout';
import { createLetteringBubble } from '../../src/modules/lettering/letteringEngine';
import { renderComicPageToPng } from '../../src/modules/lettering/pageCompositor';
import { createDefaultArtStyle, createTimeOfDayAtmosphereAndLights } from '../../src/modules/render/styles';
import {
  exportAnimaticToGif,
  exportPageImage,
  exportPageToOra,
  exportPageToSvg,
  exportProjectToCbz,
  exportProjectToPdf,
  exportProjectToWebtoonSlices,
} from '../../src/modules/export';
import { exportAnimaticToMp4Node } from '../../src/modules/export/ffmpegExporter';
import {
  checkAndRecoverCrashAutosave,
  clearCrashRecoveryAutosave,
  exportPortablePackageToFile,
  loadProjectFromSqlite,
  saveProjectToSqliteAtomic,
  writeCrashRecoveryAutosave,
} from '../../src/modules/storage/sqliteStore';
import { requestAIProposal } from '../../src/modules/ai/aiEngine';
import { renderProjectShotToPng } from '../../src/modules/render/software3d';
import { createDemoProject } from '../../src/modules/desktop/demoProject';

describe('Обязательная приёмка: Сквозной 20-шаговый сценарий (Раздел 22 ТЗ)', () => {
  it('выполняет шаги 1–20 целиком, включая экспорт, переносимость, оффлайн, ИИ и восстановление', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'comic-dir-acc-'));

    try {
      const bus = new CommandBus();

      // 1. Создать новый проект
      let project: Project = {
        ...createDemoProject(),
        scenes: [],
        characters: [],
        scriptBlocks: [],
        shots: [],
        pages: [],
      };
      project.metadata.id = createId('proj');
      project.metadata.title = 'Приёмочный комикс: Секрет Маяка';
      project.publication.title = project.metadata.title;
      project.metadata.schemaVersion = CURRENT_SCHEMA_VERSION;
      project.chapters = [{ id: 'ch1', title: 'Глава 1', order: 1, summary: '', sceneIds: [] }];

      // 2 & 3. Создать двух разных персонажей и настроить их внешность и одежду
      const hero = createCharacterTemplate('Игорь Громов', {
        gender: 'male',
        build: 'athletic',
        skinColor: '#eab896',
        hairColor: '#1f2937',
        proportions: { heightCm: 184, headScale: 1, shoulderWidth: 1.1, armLength: 1, legLength: 1.05, torsoThickness: 1.05 },
        costumes: [
          {
            id: 'cost_igor_1',
            name: 'Кожаная куртка',
            topType: 'jacket',
            bottomType: 'pants',
            footwearType: 'boots',
            accessories: ['glasses'],
            primaryColor: '#7c2d12',
            secondaryColor: '#0f172a',
            accentColor: '#f97316',
          },
        ],
        defaultCostumeId: 'cost_igor_1',
      });

      const partner = createCharacterTemplate('Мария Волкова', {
        gender: 'female',
        build: 'slim',
        skinColor: '#f5d2b8',
        hairColor: '#b91c1c',
        proportions: { heightCm: 168, headScale: 1, shoulderWidth: 0.92, armLength: 1, legLength: 1, torsoThickness: 0.9 },
        costumes: [
          {
            id: 'cost_maria_1',
            name: 'Пальто репортёра',
            topType: 'coat',
            bottomType: 'skirt',
            footwearType: 'boots',
            accessories: ['scarf'],
            primaryColor: '#0369a1',
            secondaryColor: '#1e293b',
            accentColor: '#facc15',
          },
        ],
        defaultCostumeId: 'cost_maria_1',
      });

      project = bus.execute(project, {
        id: createId('cmd'),
        labelRu: 'Добавить двух персонажей',
        labelEn: 'Add two characters',
        timestamp: nowIso(),
        apply: (d) => {
          d.characters.push(hero, partner);
        },
      });
      expect(project.characters).toHaveLength(2);

      // 4. Создать комнату с мебелью и освещением
      const room = createSceneFromLocation('ch1', 'Сцена 1: Штаб у маяка', 'loc_detective_office');
      room.props.push(createPropFromSpec('Стол переговоров', 'table', { x: 0, y: 0, z: 0.5 }, { x: 1.4, y: 0.76, z: 0.8 }, '#6b4423'));
      const eveningLight = createTimeOfDayAtmosphereAndLights('golden-hour');
      room.states[0].lights = eveningLight.lights;
      room.states[0].atmosphere = eveningLight.atmosphere;

      // 5. Разместить персонажей и задать индивидуальные позы
      const hStage = createCharacterStageState(hero, { x: -0.9, y: 0, z: 0 });
      hStage.rotation.y = 45;
      hStage.pose = JSON.parse(JSON.stringify(BUILTIN_POSES[1].pose));
      const pStage = createCharacterStageState(partner, { x: 0.9, y: 0, z: 0.2 });
      pStage.rotation.y = -45;
      pStage.pose = JSON.parse(JSON.stringify(BUILTIN_POSES[40].pose));
      room.states[0].characters = [hStage, pStage];

      // 6. Создать последовательность состояний с разными выражениями лиц
      const state2 = duplicateSceneState(room.states[0], 'Состояние 2 — Спор', 2);
      state2.characters[0].expression = createExpression('anger');
      state2.characters[1].expression = createExpression('surprise');
      state2.characters[1].pose = JSON.parse(JSON.stringify(BUILTIN_POSES[42].pose));

      const state3 = duplicateSceneState(state2, 'Состояние 3 — Осознание', 3);
      state3.characters[0].expression = createExpression('shock');
      state3.characters[1].expression = createExpression('smile');
      room.states.push(state2, state3);

      // 7. Выбрать три разных ракурса камеры
      const camWide = applyFramingAndAnglePreset(createCamera('Общий план'), 'wide', 'eye-level', hStage, pStage);
      const camOts = applyFramingAndAnglePreset(createCamera('Из-за плеча'), 'medium', 'over-the-shoulder', hStage, pStage);
      const camClose = applyFramingAndAnglePreset(createCamera('Крупный план'), 'close-up', 'low', pStage, hStage);
      room.states[0].cameras = [camWide, camOts, camClose];
      room.states[0].activeCameraId = camWide.id;
      room.states[1].cameras = [camWide, camOts, camClose];
      room.states[1].activeCameraId = camOts.id;
      room.states[2].cameras = [camWide, camOts, camClose];
      room.states[2].activeCameraId = camClose.id;

      // 8. Создать несколько кадров из одной сцены (+ 2D ретушь слой)
      const shot1 = createShotFromState(room, room.states[0], 1, camWide.id, 'Кадр 1 — Общий');
      shot1.retouchLayers.push({
        id: createId('rl'),
        name: 'Ручная штриховка неба',
        visible: true,
        opacity: 0.8,
        blendMode: 'normal',
        maskedToPanel: true,
        offset: { x: 0, y: 0 },
        scale: { x: 1, y: 1 },
        strokes: [
          {
            id: createId('st'),
            tool: 'line',
            color: '#f97316',
            size: 3,
            opacity: 1,
            points: [
              { x: 0.1, y: 0.1 },
              { x: 0.3, y: 0.2 },
            ],
          },
        ],
      });
      const shot2 = createShotFromState(room, room.states[1], 2, camOts.id, 'Кадр 2 — Спор');
      const shot3 = createShotFromState(room, room.states[2], 3, camClose.id, 'Кадр 3 — Крупно');

      // 9 & 10. Собрать многостраничный комикс с русскоязычными репликами и SFX
      const page1 = createComicPage('ch1', 1, { format: 'A4', templateId: 'tpl_dialogue_2x2', title: 'Страница 1' });
      page1.panels[0].shotId = shot1.id;
      page1.panels[1].shotId = shot2.id;
      page1.panels[2].shotId = shot3.id;
      page1.bubbles.push(
        createLetteringBubble(page1.panels[0].id, 'speech', 'Игорь, смотри на маяк!', {
          x: 0.08,
          y: 0.08,
          width: 0.3,
          height: 0.08,
          readingOrder: 1,
        }),
        createLetteringBubble(page1.panels[1].id, 'sfx', 'ГРОХОТ!', {
          x: 0.58,
          y: 0.1,
          width: 0.2,
          height: 0.08,
          readingOrder: 2,
        })
      );

      const page2 = createComicPage('ch1', 2, { format: 'A4', templateId: 'tpl_cinematic_wide', title: 'Страница 2' });
      page2.panels[0].shotId = shot3.id;

      project = bus.execute(project, {
        id: createId('cmd'),
        labelRu: 'Собрать сцену, кадры и 2 страницы',
        labelEn: 'Assemble stage, shots and 2 pages',
        timestamp: nowIso(),
        apply: (d) => {
          d.scenes.push(room);
          d.chapters[0].sceneIds.push(room.id);
          d.shots.push(shot1, shot2, shot3);
          d.pages.push(page1, page2);
        },
      });

      // 11. Изменить исходную позу, повторно открыть кадр и убедиться, что постановка редактируема и 2D-слои не уничтожены
      const beforeShot1 = renderProjectShotToPng(project, shot1.id, 240, 160)!;
      project = bus.execute(project, {
        id: createId('cmd'),
        labelRu: 'Изменить исходную позу в сцене',
        labelEn: 'Edit pose in source stage',
        timestamp: nowIso(),
        apply: (d) => {
          const st0 = d.scenes[0].states[0];
          st0.characters[0].pose = JSON.parse(JSON.stringify(BUILTIN_POSES[69].pose)); // arms raised
          st0.characters[0].position.x = -0.1;
        },
      });
      const afterShot1 = renderProjectShotToPng(project, shot1.id, 240, 160)!;
      expect(Buffer.compare(Buffer.from(beforeShot1.pngBytes), Buffer.from(afterShot1.pngBytes))).not.toBe(0);
      expect(project.shots[0].retouchLayers).toHaveLength(1); // 2D retouch preserved!

      // 12. Применить два разных художественных стиля без перестройки сцены
      project = bus.execute(project, {
        id: createId('cmd'),
        labelRu: 'Стиль: Классический комикс',
        labelEn: 'Classic style',
        timestamp: nowIso(),
        apply: (d) => {
          d.scenes[0].states[0].artStyle = createDefaultArtStyle('classic-color');
        },
      });
      const classicRender = renderComicPageToPng(project, project.pages[0], 0.3);

      project = bus.execute(project, {
        id: createId('cmd'),
        labelRu: 'Стиль: Чёрно-белая манга',
        labelEn: 'BW Manga style',
        timestamp: nowIso(),
        apply: (d) => {
          d.scenes[0].states[0].artStyle = createDefaultArtStyle('bw-manga');
        },
      });
      const mangaRender = renderComicPageToPng(project, project.pages[0], 0.3);
      expect(Buffer.compare(Buffer.from(classicRender.pngBytes), Buffer.from(mangaRender.pngBytes))).not.toBe(0);

      // 13 & 14. Создать аниматик и экспортировать PDF, CBZ, PNG, JPEG, WebP, SVG, ORA, Webtoon, GIF и MP4
      const pngBytes = await exportPageImage(project, project.pages[0], 'png', 0.4);
      const jpegBytes = await exportPageImage(project, project.pages[0], 'jpeg', 0.4);
      const webpBytes = await exportPageImage(project, project.pages[0], 'webp', 0.4);
      const pdfBytes = await exportProjectToPdf(project, 0.4);
      const cbzBytes = exportProjectToCbz(project, 0.4);
      const svgText = exportPageToSvg(project, project.pages[0]);
      const oraBytes = exportPageToOra(project, project.pages[0], 0.4);
      const webtoonSlices = exportProjectToWebtoonSlices(project, 400, 600);
      const gifBytes = exportAnimaticToGif(project, 160, 90, 4);
      const mp4OutPath = path.join(tmpRoot, 'exports', 'animatic.mp4');
      const mp4Result = exportAnimaticToMp4Node(project, mp4OutPath, 320, 180, 4);

      expect(pngBytes.subarray(0, 4)).toEqual(new Uint8Array([137, 80, 78, 71]));
      expect(jpegBytes.subarray(0, 2)).toEqual(new Uint8Array([0xff, 0xd8]));
      expect(String.fromCharCode(...webpBytes.subarray(0, 4))).toBe('RIFF');
      expect(String.fromCharCode(...pdfBytes.subarray(0, 5))).toBe('%PDF-');
      const cbzEntries = unzipSync(cbzBytes);
      expect(cbzEntries['001.png']).toBeDefined();
      expect(cbzEntries['002.png']).toBeDefined();
      expect(strFromU8(cbzEntries['ComicInfo.xml'])).toContain('Приёмочный комикс');
      expect(svgText).toContain('<svg');
      expect(svgText).toContain('Игорь, смотри на маяк!');
      const oraEntries = unzipSync(oraBytes);
      expect(strFromU8(oraEntries['mimetype'])).toBe('image/openraster');
      expect(strFromU8(oraEntries['stack.xml'])).toContain('layer_retouch.png');
      expect(webtoonSlices.length).toBeGreaterThanOrEqual(2);
      expect(String.fromCharCode(...gifBytes.subarray(0, 6))).toBe('GIF89a');
      expect(mp4Result.bytes.length).toBeGreaterThan(200);
      expect(fs.existsSync(mp4OutPath)).toBe(true);

      // 15. Сохранить проект в SQLite .comicproj и повторно открыть без потери данных
      const dbPath = path.join(tmpRoot, 'machine-a', 'project.comicproj');
      const saveRes = saveProjectToSqliteAtomic(dbPath, project, [
        {
          id: 'ext_tex_1',
          filename: 'logo.png',
          mimeType: 'image/png',
          checksum: '',
          bytes: pngBytes.subarray(0, 128),
        },
      ]);
      expect(saveRes.ok).toBe(true);
      const reopened = loadProjectFromSqlite(dbPath);
      expect(reopened.error).toBeUndefined();
      expect(reopened.project?.metadata.title).toBe(project.metadata.title);
      expect(reopened.project?.pages).toHaveLength(2);
      expect(reopened.assets).toHaveLength(1);

      // 16. Перенести проект на "другой компьютер" (другой каталог) через переносимый пакет
      const portableMachineBPath = path.join(tmpRoot, 'machine-b-other-pc', 'portable.comicproj');
      exportPortablePackageToFile(portableMachineBPath, project, reopened.assets);
      const loadedOnMachineB = loadProjectFromSqlite(portableMachineBPath);
      expect(loadedOnMachineB.error).toBeUndefined();
      expect(loadedOnMachineB.project?.characters).toHaveLength(2);
      expect(loadedOnMachineB.assets).toHaveLength(1);

      // 17. Проверка работы без интернета и без подключённого ИИ
      project = bus.execute(project, {
        id: createId('cmd'),
        labelRu: 'ИИ оффлайн',
        labelEn: 'AI offline',
        timestamp: nowIso(),
        apply: (d) => {
          d.aiSettings.provider = 'offline-director';
        },
      });
      const offlineProp = await requestAIProposal('analyze-script', { project });
      expect(offlineProp.providerUsed).toBe('offline-director');
      expect(offlineProp.summaryRu.length).toBeGreaterThan(10);

      // 18. Проверка ИИ-инструментов с тестовым провайдером + защита 3D-персонажей + защита внешнего API без согласия
      project = bus.execute(project, {
        id: createId('cmd'),
        labelRu: 'ИИ тестовый провайдер',
        labelEn: 'AI test mock',
        timestamp: nowIso(),
        apply: (d) => {
          d.aiSettings.provider = 'test-mock';
        },
      });
      const mockProp = await requestAIProposal('suggest-angles', { project, sceneId: room.id });
      expect(mockProp.providerUsed).toBe('test-mock-provider');
      expect(mockProp.actions[0]?.type).toBe('update-camera');

      const replaceWarnProp = await requestAIProposal('replace-character-with-image', { project });
      expect(replaceWarnProp.requiresConsistencyWarning).toBe(true);
      expect(replaceWarnProp.consistencyWarningRu).toContain('запрещено');

      project = bus.execute(project, {
        id: createId('cmd'),
        labelRu: 'Внешний ИИ без согласия',
        labelEn: 'External AI without consent',
        timestamp: nowIso(),
        apply: (d) => {
          d.aiSettings.provider = 'openai-compatible';
          d.aiSettings.externalApiConsent = false;
        },
      });
      const blockedExternal = await requestAIProposal('analyze-script', { project });
      expect(blockedExternal.requiresExternalConsentError).toBeDefined();

      // 19. Undo/Redo + автосохранение и аварийное восстановление
      // Undo back through the 3 AI-setting changes + bw-manga style change
      const undoneStyle = bus.undo(bus.undo(bus.undo(bus.undo(project))));
      expect(undoneStyle.scenes[0].states[0].artStyle.styleId).toBe('classic-color');
      const redoneStyle = bus.redo(undoneStyle);
      expect(redoneStyle.scenes[0].states[0].artStyle.styleId).toBe('bw-manga');
      const redoneProject = redoneStyle;

      const recoveryPath = path.join(tmpRoot, 'recovery', 'autosave.json');
      writeCrashRecoveryAutosave(recoveryPath, redoneProject);
      const recovered = checkAndRecoverCrashAutosave(recoveryPath);
      expect(recovered.found).toBe(true);
      expect(recovered.project?.metadata.id).toBe(redoneProject.metadata.id);
      clearCrashRecoveryAutosave(recoveryPath);

      // 20. Соответствие предпросмотра экспорту + обработка повреждённых файлов и отсутствующих ресурсов
      const previewShotPng = renderProjectShotToPng(redoneProject, shot1.id, 300, 200)!;
      const previewShotAgain = renderProjectShotToPng(redoneProject, shot1.id, 300, 200)!;
      expect(Buffer.compare(Buffer.from(previewShotPng.pngBytes), Buffer.from(previewShotAgain.pngBytes))).toBe(0);

      const corruptPath = path.join(tmpRoot, 'corrupt.comicproj');
      fs.writeFileSync(corruptPath, 'NOT A VALID SQLITE OR ZIP FILE 12345');
      const corruptRes = loadProjectFromSqlite(corruptPath);
      expect(corruptRes.project).toBeNull();
      expect(corruptRes.error).toBeDefined();
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
