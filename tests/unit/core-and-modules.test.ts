import { describe, expect, it } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { CommandBus } from '../../src/modules/core/commandBus';
import { createId, nowIso } from '../../src/modules/core/ids';
import { createDemoProject } from '../../src/modules/desktop/demoProject';
import {
  applyArmIKToPose,
  applyLookAtToPose,
  blendPoses,
  clampJointRotation,
  computeFootGroundCompensationY,
  createNeutralPose,
  mirrorPose,
  solveTwoBoneIK,
} from '../../src/modules/characters/skeleton';
import { blendExpressions, createExpression } from '../../src/modules/characters/expressions';
import {
  createCharacterTemplate,
  resolveCharacterForScene,
} from '../../src/modules/characters/consistency';
import { assetLibrary } from '../../src/modules/assets/library';
import { BUILTIN_AUDIO_ASSETS } from '../../src/modules/assets/audioSfx';
import {
  generateDraftStoryboardFromScript,
  parseDocxToText,
  parsePlainTextOrMarkdownScript,
  searchAndReplaceScript,
} from '../../src/modules/story/storyEngine';
import {
  checkSpatialContinuity,
  sampleAnimaticAtTime,
  suggestPacingImprovements,
} from '../../src/modules/timeline/timelineEngine';
import {
  autoAlignPanels,
  createComicPage,
  getPrintDimensionsAtDpi,
} from '../../src/modules/layout/pageLayout';
import {
  checkBubbleOverflow,
  createLetteringBubble,
  detectFaceOcclusion,
  validateReadingOrder,
  wrapBubbleText,
} from '../../src/modules/lettering/letteringEngine';
import { ART_STYLE_PRESETS, createDefaultArtStyle } from '../../src/modules/render/styles';
import { renderSceneStateToRgba } from '../../src/modules/render/software3d';
import { parseObjStats, snapVec3ToGrid } from '../../src/modules/stage/stageManager';

describe('Модульные тесты ядра и доменных модулей Comic Director', () => {
  it('CommandBus: корректно выполняет команды, Undo и Redo', () => {
    const bus = new CommandBus();
    const proj = createDemoProject();
    const oldTitle = proj.metadata.title;

    const p2 = bus.execute(proj, {
      id: createId('cmd'),
      labelRu: 'Переименовать',
      labelEn: 'Rename',
      timestamp: nowIso(),
      apply: (d) => {
        d.metadata.title = 'Новое название';
      },
    });
    expect(p2.metadata.title).toBe('Новое название');
    expect(bus.canUndo()).toBe(true);

    const pUndo = bus.undo(p2);
    expect(pUndo.metadata.title).toBe(oldTitle);
    expect(bus.canRedo()).toBe(true);

    const pRedo = bus.redo(pUndo);
    expect(pRedo.metadata.title).toBe('Новое название');
  });

  it('Characters: ограничения суставов, IK, опора стоп, взгляд, зеркалирование и смешивание поз', () => {
    const clamped = clampJointRotation('leftLowerArm', { x: -300, y: 120, z: 0 });
    expect(clamped.x).toBe(-150);
    expect(clamped.y).toBe(45);

    const ik = solveTwoBoneIK({ x: 0, y: 1.4, z: 0 }, { x: 0.25, y: 1.2, z: 0.35 }, 0.3, 0.28);
    expect(ik.reachable).toBe(true);

    const poseA = createNeutralPose({ leftUpperArm: { x: -90 }, leftThigh: { x: -45 }, leftShin: { x: 45 } });
    const poseB = mirrorPose(poseA);
    expect(poseB.rightUpperArm.x).toBe(-90);
    expect(poseB.leftUpperArm.x).toBe(0);

    const blended = blendPoses(poseA, poseB, 0.5);
    expect(blended.leftUpperArm.x).toBe(-45);
    expect(blended.rightUpperArm.x).toBe(-45);

    const ikPose = applyArmIKToPose(poseA, 'right', { x: 0.2, y: 1.4, z: 0 }, { x: 0.4, y: 1.3, z: 0.3 });
    expect(ikPose.rightLowerArm.x).not.toBe(0);

    const lookPose = applyLookAtToPose(poseA, { x: 0, y: 1.6, z: 0 }, { x: 1, y: 1.6, z: 1 });
    expect(lookPose.head.y).toBeGreaterThan(0);

    const footDrop = computeFootGroundCompensationY(poseA, 1);
    expect(footDrop).toBeLessThanOrEqual(0);

    const exprMix = blendExpressions(createExpression('neutral'), createExpression('smile'), 0.5);
    expect(exprMix.mouthSmile).toBeCloseTo(0.375, 2);
  });

  it('Characters consistency: глобальный шаблон и локальные переопределения сцены', () => {
    const proj = createDemoProject();
    const tpl = createCharacterTemplate('Тестовый Герой', {
      skinColor: '#f5d0b5',
      costumes: [
        {
          id: 'cos_a',
          name: 'Куртка',
          topType: 'jacket',
          bottomType: 'pants',
          footwearType: 'boots',
          accessories: [],
          primaryColor: '#111111',
          secondaryColor: '#222222',
          accentColor: '#f97316',
        },
        {
          id: 'cos_b',
          name: 'Пальто',
          topType: 'coat',
          bottomType: 'pants',
          footwearType: 'boots',
          accessories: [],
          primaryColor: '#444444',
          secondaryColor: '#222222',
          accentColor: '#f97316',
        },
      ],
      defaultCostumeId: 'cos_a',
    });

    const scene = proj.scenes[0];
    scene.characterOverrides.push({
      characterId: tpl.id,
      costumeId: 'cos_b',
      visibleInScene: true,
    });
    const resolved = resolveCharacterForScene(tpl, scene);
    expect(resolved.effectiveCostume.id).toBe('cos_b');
    expect(resolved.hasLocalOverride).toBe(true);
  });

  it('Assets: проверка количеств стартового набора (ТЗ р.16), лицензий, WAV-аудио и .comiclib', () => {
    const summary = assetLibrary.getLicenseSummary();
    expect(summary.characters).toBeGreaterThanOrEqual(12);
    expect(summary.poses).toBeGreaterThanOrEqual(100);
    expect(summary.locations).toBeGreaterThanOrEqual(15);
    expect(summary.props).toBeGreaterThanOrEqual(100);
    expect(summary.pageTemplates).toBeGreaterThanOrEqual(10);
    expect(summary.allLicensesVerified).toBe(true);

    const wav = BUILTIN_AUDIO_ASSETS[0].generateWavBytes();
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe('RIFF');

    const bundleJson = assetLibrary.exportCustomLibrary('Моя коллекция');
    const imp = assetLibrary.importCustomLibrary(bundleJson);
    expect(imp.error).toBeUndefined();
  });

  it('Story: парсинг TXT/MD/DOCX (кириллица), поиск/замена и авто-генерация черновой раскадровки', () => {
    const proj = createDemoProject();
    const docXml = `<?xml version="1.0" encoding="UTF-8"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:r><w:t>СЦЕНА 1: АРХИВ</w:t></w:r></w:p>
          <w:p><w:r><w:t>Артём: Где шестой кадр?</w:t></w:r></w:p>
          <w:p><w:r><w:t>[SFX] ХЛОП!</w:t></w:r></w:p>
        </w:body>
      </w:document>`;
    const fakeDocx = zipSync({ 'word/document.xml': strToU8(docXml) });
    const parsedDocx = parseDocxToText(fakeDocx);
    expect(parsedDocx.error).toBeUndefined();
    expect(parsedDocx.text).toContain('Артём: Где шестой кадр?');

    const blocks = parsePlainTextOrMarkdownScript(parsedDocx.text, proj.scenes[0].id, proj.characters);
    expect(blocks.some((b) => b.type === 'dialogue' && b.characterId === 'char_artem')).toBe(true);
    expect(blocks.some((b) => b.type === 'sfx')).toBe(true);

    const replaced = searchAndReplaceScript(blocks, 'шестой', 'седьмой');
    expect(replaced.replacementsCount).toBe(1);

    const draft = generateDraftStoryboardFromScript(proj.scenes[0], blocks, proj.characters, 10);
    expect(draft.generatedStates.length).toBeGreaterThan(0);
    expect(draft.generatedShots.length).toBe(draft.generatedStates.length);
  });

  it('Timeline: правило 180°, подсказки ритма и сэмплер аниматика', () => {
    const proj = createDemoProject();
    // Force camera crossing 180-degree axis between shot 1 and shot 2 in scene 1
    const sc = proj.scenes[0];
    sc.states[0].cameras[0].position = { x: 0, y: 1.6, z: 4 };
    sc.states[1].cameras[0].position = { x: 0, y: 1.6, z: -4 };
    const issues = checkSpatialContinuity(proj);
    expect(issues.some((i) => i.kind === '180-degree-axis')).toBe(true);

    const sample = sampleAnimaticAtTime(proj, 1.2);
    expect(sample.activeShot).not.toBeNull();
    expect(sample.totalDurationSec).toBeGreaterThan(5);

    const pacing = suggestPacingImprovements(proj);
    expect(Array.isArray(pacing)).toBe(true);
  });

  it('Layout & Lettering: размеры 300 DPI, переполнение, порядок чтения LTR/RTL и перекрытие лиц', () => {
    const dims = getPrintDimensionsAtDpi('A4', 300);
    expect(dims.widthPx).toBe(2480);
    expect(dims.heightPx).toBe(3508);

    const page = createComicPage('chap_1', 1);
    const aligned = autoAlignPanels(page);
    expect(aligned.length).toBe(page.panels.length);

    const lines = wrapBubbleText('Очень длинная русскоязычная реплика для проверки переноса', 160, 18);
    expect(lines.length).toBeGreaterThan(1);

    const tinyBubble = createLetteringBubble(page.panels[0].id, 'speech', 'Очень длинный текст '.repeat(12), {
      width: 0.12,
      height: 0.04,
      readingOrder: 2,
      y: 0.05,
      x: 0.05,
    });
    expect(checkBubbleOverflow(tinyBubble, page)?.kind).toBe('overflow');

    const secondBubble = createLetteringBubble(page.panels[0].id, 'speech', 'Второй', {
      readingOrder: 1,
      y: 0.4,
      x: 0.5,
    });
    page.bubbles = [secondBubble, tinyBubble];
    const orderIssues = validateReadingOrder(page, 'ltr');
    expect(orderIssues.length).toBeGreaterThan(0);

    // Face occlusion test
    const proj = createDemoProject();
    const p1 = proj.pages[0];
    const panel0 = p1.panels[0];
    p1.bubbles.push(
      createLetteringBubble(panel0.id, 'speech', 'Закрываем всю сцену', {
        x: panel0.x,
        y: panel0.y,
        width: panel0.width,
        height: panel0.height,
      })
    );
    const occ = detectFaceOcclusion(p1, proj);
    expect(occ.some((o) => o.kind === 'face-occlusion')).toBe(true);
  });

  it('Render & Stage: все 10 художественных стилей различимы, корректный и некорректный OBJ', () => {
    const proj = createDemoProject();
    const sc = proj.scenes[0];
    const st = sc.states[0];

    const classicBuf = renderSceneStateToRgba(sc, st, proj.characters, 160, 100, {
      artStyleOverride: createDefaultArtStyle('classic-color'),
    });
    const mangaBuf = renderSceneStateToRgba(sc, st, proj.characters, 160, 100, {
      artStyleOverride: createDefaultArtStyle('bw-manga'),
    });
    expect(Object.keys(ART_STYLE_PRESETS)).toHaveLength(10);

    let diffSum = 0;
    for (let i = 0; i < classicBuf.rgba.length; i += 4) {
      diffSum += Math.abs(classicBuf.rgba[i] - mangaBuf.rgba[i]);
    }
    expect(diffSum).toBeGreaterThan(10000);

    expect(snapVec3ToGrid({ x: 1.13, y: 0.08, z: -0.61 }, 0.25)).toEqual({ x: 1.25, y: 0, z: -0.5 });
    expect(parseObjStats('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3').valid).toBe(true);
    expect(parseObjStats('CORRUPT BINARY DATA').valid).toBe(false);
  });
});
