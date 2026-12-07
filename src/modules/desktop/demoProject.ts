import type { Project, SceneState, ScriptBlock, Shot } from '../core/types';
import { CURRENT_SCHEMA_VERSION } from '../core/schemas';
import { createId, nowIso } from '../core/ids';
import { BUILTIN_CHARACTERS } from '../assets/characters';
import { BUILTIN_POSES } from '../assets/poses';
import { BUILTIN_AUDIO_ASSETS, bytesToWavDataUrl } from '../assets/audioSfx';
import { createCharacterStageState } from '../characters/consistency';
import { createExpression } from '../characters/expressions';
import { createSceneFromLocation, duplicateSceneState } from '../stage/stageManager';
import { applyFramingAndAnglePreset, createCamera } from '../camera/cameraManager';
import { createDefaultArtStyle, createTimeOfDayAtmosphereAndLights } from '../render/styles';
import { createComicPage } from '../layout/pageLayout';
import { createLetteringBubble } from '../lettering/letteringEngine';

export function createDemoProject(): Project {
  const created = nowIso();
  const characters = JSON.parse(JSON.stringify(BUILTIN_CHARACTERS.slice(0, 6)));

  const artem = characters[0];
  const elena = characters[1];
  const kira = characters[2];
  const viktor = characters[4];

  const ch1Id = 'chap_1';
  const ch2Id = 'chap_2';

  // Scene 1: Detective Office
  const scene1 = createSceneFromLocation(
    ch1Id,
    'Сцена 1: Ночной кабинет',
    'loc_detective_office',
    'story_main'
  );
  const artemS1 = createCharacterStageState(artem, { x: -0.75, y: 0, z: -0.2 });
  artemS1.rotation.y = 35;
  artemS1.pose = JSON.parse(JSON.stringify(BUILTIN_POSES[7].pose)); // hands behind back
  artemS1.expression = createExpression('thoughtful');

  const elenaS1 = createCharacterStageState(elena, { x: 0.8, y: 0, z: 0.35 });
  elenaS1.rotation.y = -135;
  elenaS1.pose = JSON.parse(JSON.stringify(BUILTIN_POSES[27].pose)); // pointing/explaining
  elenaS1.expression = createExpression('surprise');

  const cam1Wide = applyFramingAndAnglePreset(
    createCamera('Общий план кабинета'),
    'wide',
    'eye-level',
    artemS1,
    elenaS1
  );
  const cam1Ots = applyFramingAndAnglePreset(
    createCamera('Из-за плеча Артёма'),
    'medium',
    'over-the-shoulder',
    artemS1,
    elenaS1
  );
  const cam1Close = applyFramingAndAnglePreset(
    createCamera('Крупный план Елены'),
    'close-up',
    'eye-level',
    elenaS1,
    artemS1
  );

  scene1.states[0].name = 'Состояние 1 — Находка папки';
  scene1.states[0].characters = [artemS1, elenaS1];
  scene1.states[0].cameras = [cam1Wide, cam1Ots, cam1Close];
  scene1.states[0].activeCameraId = cam1Wide.id;
  scene1.states[0].directorNote = 'Вход в сцену, атмосфера ночного дождя за окном.';

  const s1State2: SceneState = duplicateSceneState(
    scene1.states[0],
    'Состояние 2 — Обсуждение улик',
    2
  );
  s1State2.characters[0].pose = JSON.parse(JSON.stringify(BUILTIN_POSES[45].pose)); // thinking chin touch
  s1State2.characters[0].expression = createExpression('smirk');
  s1State2.characters[1].pose = JSON.parse(JSON.stringify(BUILTIN_POSES[40].pose)); // pointing forward
  s1State2.characters[1].expression = createExpression('anger');
  s1State2.activeCameraId = cam1Ots.id;

  const s1State3: SceneState = duplicateSceneState(
    s1State2,
    'Состояние 3 — Тревожный звонок',
    3
  );
  s1State3.characters[1].pose = JSON.parse(JSON.stringify(BUILTIN_POSES[50].pose)); // phone call
  s1State3.characters[1].expression = createExpression('shock');
  s1State3.activeCameraId = cam1Close.id;
  s1State3.transition = 'fade';

  scene1.states = [scene1.states[0], s1State2, s1State3];

  // Scene 2: Science Lab
  const scene2 = createSceneFromLocation(
    ch1Id,
    'Сцена 2: Лаборатория оптики',
    'loc_science_lab',
    'story_lab'
  );
  const elenaS2 = createCharacterStageState(elena, { x: -0.6, y: 0, z: 0.2 });
  elenaS2.rotation.y = 40;
  elenaS2.pose = JSON.parse(JSON.stringify(BUILTIN_POSES[83].pose));
  elenaS2.expression = createExpression('thoughtful');

  const kiraS2 = createCharacterStageState(kira, { x: 0.85, y: 0, z: 0.1 });
  kiraS2.rotation.y = -50;
  kiraS2.pose = JSON.parse(JSON.stringify(BUILTIN_POSES[2].pose));
  kiraS2.expression = createExpression('smile');

  scene2.states[0].name = 'Состояние 1 — Расшифровка снимка';
  scene2.states[0].characters = [elenaS2, kiraS2];
  const cam2 = applyFramingAndAnglePreset(
    createCamera('Средний план лаборатории'),
    'medium',
    'eye-level',
    elenaS2,
    kiraS2
  );
  scene2.states[0].cameras = [cam2];
  scene2.states[0].activeCameraId = cam2.id;

  // Scene 3: Night Street Climax
  const scene3 = createSceneFromLocation(
    ch2Id,
    'Сцена 3: Встреча на мокром асфальте',
    'loc_night_street',
    'story_main'
  );
  const artemS3 = createCharacterStageState(artem, { x: -1.1, y: 0, z: 0.5 });
  artemS3.rotation.y = 75;
  artemS3.pose = JSON.parse(JSON.stringify(BUILTIN_POSES[58].pose)); // guard/ready
  artemS3.expression = createExpression('anger');

  const viktorS3 = createCharacterStageState(viktor, { x: 1.2, y: 0, z: 0.2 });
  viktorS3.rotation.y = -95;
  viktorS3.pose = JSON.parse(JSON.stringify(BUILTIN_POSES[10].pose)); // arrogant stance
  viktorS3.expression = createExpression('contempt');

  scene3.states[0].name = 'Состояние 1 — Противостояние в неоне';
  scene3.states[0].characters = [artemS3, viktorS3];
  const cam3Low = applyFramingAndAnglePreset(
    createCamera('Низкий ракурс конфликта'),
    'medium',
    'low',
    artemS3,
    viktorS3
  );
  cam3Low.rollDeg = -5;
  scene3.states[0].cameras = [cam3Low];
  scene3.states[0].activeCameraId = cam3Low.id;

  // Script blocks
  const scriptBlocks: ScriptBlock[] = [
    {
      id: createId('blk'),
      sceneId: scene1.id,
      type: 'heading',
      text: 'ИНТ. КАБИНЕТ АРТЁМА — НОЧЬ',
      order: 1,
    },
    {
      id: createId('blk'),
      sceneId: scene1.id,
      type: 'action',
      text: 'Дождь стучит в окно. Артём изучает архивное досье под зелёной лампой.',
      linkedStateId: scene1.states[0].id,
      order: 2,
    },
    {
      id: createId('blk'),
      sceneId: scene1.id,
      type: 'dialogue',
      characterId: elena.id,
      text: 'Артём! На плёнке отсутствует шестой кадр — кто-то переснял сцену заново!',
      linkedStateId: scene1.states[1].id,
      order: 3,
    },
    {
      id: createId('blk'),
      sceneId: scene1.id,
      type: 'sfx',
      text: 'ДЗИНЬ-ДЗИНЬ!',
      linkedStateId: scene1.states[2].id,
      order: 4,
    },
    {
      id: createId('blk'),
      sceneId: scene2.id,
      type: 'dialogue',
      characterId: kira.id,
      text: 'Я вытащила метаданные камеры. След ведёт к старому пирсу.',
      linkedStateId: scene2.states[0].id,
      order: 5,
    },
    {
      id: createId('blk'),
      sceneId: scene3.id,
      type: 'dialogue',
      characterId: viktor.id,
      text: 'Ты опоздал, Воронцов. Сцена уже утверждена в печать.',
      linkedStateId: scene3.states[0].id,
      order: 6,
    },
  ];

  // Shots
  const shot1: Shot = {
    id: 'shot_demo_1',
    title: 'Кадр 1 — Дождь в кабинете',
    sceneId: scene1.id,
    stateId: scene1.states[0].id,
    cameraId: cam1Wide.id,
    variants: [{ id: createId('var'), name: 'Вариант из-за плеча', cameraId: cam1Ots.id }],
    durationSec: 2.8,
    storylineId: 'story_main',
    order: 1,
    retouchLayers: [
      {
        id: createId('rlayer'),
        name: 'Блики дождя (ручная правка)',
        visible: true,
        opacity: 0.75,
        blendMode: 'screen',
        maskedToPanel: true,
        offset: { x: 0, y: 0 },
        scale: { x: 1, y: 1 },
        strokes: [
          {
            id: createId('str'),
            tool: 'line',
            color: '#bae6fd',
            size: 2,
            opacity: 0.6,
            points: [
              { x: 0.08, y: 0.12 },
              { x: 0.18, y: 0.34 },
            ],
          },
        ],
      },
    ],
    audioCueIds: ['sfx_rain'],
  };

  const shot2: Shot = {
    id: 'shot_demo_2',
    title: 'Кадр 2 — Находка Елены',
    sceneId: scene1.id,
    stateId: scene1.states[1].id,
    cameraId: cam1Ots.id,
    variants: [],
    durationSec: 2.5,
    storylineId: 'story_main',
    order: 2,
    retouchLayers: [],
    audioCueIds: [],
  };

  const shot3: Shot = {
    id: 'shot_demo_3',
    title: 'Кадр 3 — Тревожный звонок',
    sceneId: scene1.id,
    stateId: scene1.states[2].id,
    cameraId: cam1Close.id,
    variants: [],
    durationSec: 2.2,
    storylineId: 'story_main',
    order: 3,
    retouchLayers: [],
    audioCueIds: ['sfx_phone_ring'],
  };

  const shot4: Shot = {
    id: 'shot_demo_4',
    title: 'Кадр 4 — Взлом в лаборатории',
    sceneId: scene2.id,
    stateId: scene2.states[0].id,
    cameraId: cam2.id,
    variants: [],
    durationSec: 2.5,
    storylineId: 'story_lab',
    order: 4,
    retouchLayers: [],
    audioCueIds: [],
  };

  const shot5: Shot = {
    id: 'shot_demo_5',
    title: 'Кадр 5 — Встреча под неоном',
    sceneId: scene3.id,
    stateId: scene3.states[0].id,
    cameraId: cam3Low.id,
    variants: [],
    durationSec: 3.0,
    storylineId: 'story_main',
    order: 5,
    retouchLayers: [],
    audioCueIds: ['sfx_noir_chord'],
  };

  // Pages
  const page1 = createComicPage(ch1Id, 1, {
    format: 'A4',
    templateId: 'tpl_crosscut_5',
    title: 'Страница 1 — Ночной вызов',
  });
  page1.panels[0].shotId = shot1.id;
  page1.panels[1].shotId = shot2.id;
  page1.panels[2].shotId = shot3.id;
  page1.panels[3].shotId = shot4.id;
  page1.panels[4].shotId = shot5.id;

  page1.bubbles = [
    createLetteringBubble(page1.panels[0].id, 'caption', 'НЕО-МОСКВА. 23:40. ПОСЛЕ ДОЖДЯ...', {
      x: 0.06,
      y: 0.05,
      width: 0.36,
      height: 0.065,
      readingOrder: 1,
    }),
    createLetteringBubble(page1.panels[1].id, 'speech', 'Кто-то стёр шестой кадр прямо из исходной сцены!', {
      x: 0.06,
      y: 0.38,
      width: 0.25,
      height: 0.09,
      linkedCharacterId: elena.id,
      readingOrder: 2,
      tailTarget: { x: 0.19, y: 0.49 },
    }),
    createLetteringBubble(page1.panels[2].id, 'sfx', 'ДЗИНЬ!', {
      x: 0.38,
      y: 0.39,
      width: 0.18,
      height: 0.07,
      readingOrder: 3,
    }),
    createLetteringBubble(page1.panels[4].id, 'speech', 'Ты опоздал, Воронцов. Но сцену ещё можно переснять!', {
      x: 0.56,
      y: 0.69,
      width: 0.36,
      height: 0.09,
      linkedCharacterId: viktor.id,
      readingOrder: 4,
      tailTarget: { x: 0.72, y: 0.81 },
    }),
  ];

  const page2 = createComicPage(ch2Id, 2, {
    format: 'A4',
    templateId: 'tpl_action_diagonal',
    title: 'Страница 2 — Противостояние',
  });
  page2.panels[0].shotId = shot5.id;
  page2.panels[1].shotId = shot2.id;
  page2.panels[2].shotId = shot4.id;
  page2.panels[3].shotId = shot1.id;

  const rainSfx = BUILTIN_AUDIO_ASSETS.find((a) => a.id === 'sfx_rain')!;
  const noirChord = BUILTIN_AUDIO_ASSETS.find((a) => a.id === 'sfx_noir_chord')!;

  const nightScheme = createTimeOfDayAtmosphereAndLights('night');
  const neonScheme = createTimeOfDayAtmosphereAndLights('neon');

  return {
    metadata: {
      id: 'proj_demo_neomoscow',
      title: 'Хроники Нео-Москвы: Дело о потерянном кадре',
      subtitle: 'Интерактивный демонстрационный проект Comic Director',
      author: 'Студия Comic Director',
      createdAt: created,
      updatedAt: created,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      language: 'ru',
    },
    storylines: [
      { id: 'story_main', name: 'Основное расследование', color: '#f97316', description: 'Линия детектива Артёма Воронцова' },
      { id: 'story_lab', name: 'Линия лаборатории', color: '#38bdf8', description: 'Цифровая реконструкция улик' },
    ],
    chapters: [
      { id: ch1Id, title: 'Глава 1: Ночной архив', order: 1, summary: 'Артём и Елена обнаруживают пропавший кадр.', sceneIds: [scene1.id, scene2.id] },
      { id: ch2Id, title: 'Глава 2: Пирс в неоне', order: 2, summary: 'Встреча с главным антагонистом.', sceneIds: [scene3.id] },
    ],
    scenes: [scene1, scene2, scene3],
    characters,
    scriptBlocks,
    scriptVersions: [],
    shots: [shot1, shot2, shot3, shot4, shot5],
    pages: [page1, page2],
    animatic: {
      fps: 12,
      resolutionWidth: 1280,
      resolutionHeight: 720,
      audioClips: [
        {
          id: createId('aclip'),
          name: 'Шум ночного дождя',
          trackType: 'sfx',
          assetId: rainSfx.id,
          startSec: 0,
          durationSec: 4.5,
          volume: 0.65,
          dataUrl: bytesToWavDataUrl(rainSfx.generateWavBytes()),
        },
        {
          id: createId('aclip'),
          name: 'Аккорд напряжения (Нуар)',
          trackType: 'music',
          assetId: noirChord.id,
          startSec: 4.5,
          durationSec: 5.5,
          volume: 0.75,
          dataUrl: bytesToWavDataUrl(noirChord.generateWavBytes()),
        },
      ],
    },
    publication: {
      title: 'Хроники Нео-Москвы: Дело о потерянном кадре',
      author: 'Студия Comic Director',
      language: 'ru',
      readingDirection: 'ltr',
      dpi: 300,
      quality: 92,
      bleedMm: 3,
      marginMm: 10,
      colorProfile: 'sRGB',
      embedFonts: true,
      includeTrimMarks: true,
    },
    aiSettings: {
      provider: 'offline-director',
      endpointUrl: 'http://127.0.0.1:11434/v1/chat/completions',
      modelName: 'llama3.2',
      imageModelName: 'sdxl-local',
      hasApiKey: false,
      externalApiConsent: false,
    },
    savedPoses: BUILTIN_POSES.slice(0, 8).map((p) => ({
      id: p.id,
      name: p.nameRu,
      category: p.category,
      pose: p.pose,
      tags: p.tags,
    })),
    savedLightingSchemes: [
      { id: 'lscheme_night', name: 'Ночной дождь', lights: nightScheme.lights, atmosphere: nightScheme.atmosphere },
      { id: 'lscheme_neon', name: 'Неоновый переулок', lights: neonScheme.lights, atmosphere: neonScheme.atmosphere },
    ],
    savedArtStyles: [
      createDefaultArtStyle('classic-color'),
      createDefaultArtStyle('bw-manga'),
      createDefaultArtStyle('noir'),
      createDefaultArtStyle('retro-halftone'),
    ],
    favoriteAssetIds: ['pose_001', 'pose_041', 'loc_detective_office'],
  };
}
