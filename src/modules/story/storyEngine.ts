import { unzipSync, strFromU8 } from 'fflate';
import type {
  CharacterTemplate,
  Project,
  Scene,
  SceneState,
  ScriptBlock,
  ScriptVersionSnapshot,
  Shot,
} from '../core/types';
import { createId, nowIso } from '../core/ids';
import { applyFramingAndAnglePreset, createCamera } from '../camera/cameraManager';
import { createCharacterStageState } from '../characters/consistency';
import { createExpression } from '../characters/expressions';
import { duplicateSceneState } from '../stage/stageManager';

export function parsePlainTextOrMarkdownScript(
  text: string,
  sceneId: string,
  characters: CharacterTemplate[]
): ScriptBlock[] {
  const lines = text.split(/\r?\n/);
  const blocks: ScriptBlock[] = [];
  let order = 1;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('#') || line.startsWith('СЦЕНА') || line.startsWith('SCENE')) {
      blocks.push({
        id: createId('blk'),
        sceneId,
        type: 'heading',
        text: line.replace(/^#+\s*/, ''),
        order: order++,
      });
      continue;
    }

    if (line.startsWith('//') || line.startsWith('>')) {
      blocks.push({
        id: createId('blk'),
        sceneId,
        type: 'note',
        text: line.replace(/^(\/\/|>)\s*/, ''),
        order: order++,
      });
      continue;
    }

    if (line.startsWith('[SFX]') || line.startsWith('ЗВУК:')) {
      blocks.push({
        id: createId('blk'),
        sceneId,
        type: 'sfx',
        text: line.replace(/^(\[SFX\]|ЗВУК:)\s*/i, ''),
        order: order++,
      });
      continue;
    }

    // Check "NAME: dialogue"
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && colonIdx < 36) {
      const speakerRaw = line.slice(0, colonIdx).trim();
      const speech = line.slice(colonIdx + 1).trim();
      const matchedChar = characters.find((c) =>
        c.name.toLowerCase().includes(speakerRaw.toLowerCase()) ||
        speakerRaw.toLowerCase().includes(c.name.split(' ')[0].toLowerCase())
      );
      if (speech) {
        blocks.push({
          id: createId('blk'),
          sceneId,
          type: 'dialogue',
          characterId: matchedChar?.id,
          text: matchedChar ? speech : line,
          order: order++,
        });
        continue;
      }
    }

    blocks.push({
      id: createId('blk'),
      sceneId,
      type: 'action',
      text: line,
      order: order++,
    });
  }

  return blocks;
}

/**
 * Parses a .docx (ZIP containing word/document.xml) without external servers.
 */
export function parseDocxToText(docxBytes: Uint8Array): { text: string; error?: string } {
  try {
    const archive = unzipSync(docxBytes);
    const docXmlBytes = archive['word/document.xml'];
    if (!docXmlBytes) {
      return { text: '', error: 'Файл DOCX не содержит word/document.xml' };
    }
    const xml = strFromU8(docXmlBytes);
    // Split by paragraphs </w:p> and strip XML tags
    const paragraphs = xml.split(/<\/w:p>/i);
    const lines: string[] = [];
    for (const p of paragraphs) {
      const textParts = Array.from(p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi)).map((m) =>
        m[1]
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'")
      );
      const joined = textParts.join('').trim();
      if (joined) lines.push(joined);
    }
    return { text: lines.join('\n') };
  } catch (err) {
    return {
      text: '',
      error: err instanceof Error ? err.message : 'Ошибка чтения файла DOCX',
    };
  }
}

export function searchAndReplaceScript(
  blocks: ScriptBlock[],
  query: string,
  replacement: string,
  caseSensitive = false
): { updated: ScriptBlock[]; replacementsCount: number } {
  if (!query) return { updated: blocks, replacementsCount: 0 };
  let count = 0;
  const flags = caseSensitive ? 'g' : 'gi';
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, flags);

  const updated = blocks.map((b) => {
    const matches = b.text.match(regex);
    if (!matches || matches.length === 0) return b;
    count += matches.length;
    return {
      ...b,
      text: b.text.replace(regex, replacement),
    };
  });

  return { updated, replacementsCount: count };
}

export function createScriptSnapshot(
  blocks: ScriptBlock[],
  label: string
): ScriptVersionSnapshot {
  return {
    id: createId('ver'),
    timestamp: nowIso(),
    label,
    blocks: JSON.parse(JSON.stringify(blocks)),
  };
}

/**
 * Autonomous rule-based storyboard generator (works completely without AI).
 * Converts script blocks of a scene into SceneStates + Shots with framing variety.
 */
export function generateDraftStoryboardFromScript(
  scene: Scene,
  sceneBlocks: ScriptBlock[],
  allCharacters: CharacterTemplate[],
  startingShotOrder: number
): { generatedStates: SceneState[]; generatedShots: Shot[] } {
  const actionable = sceneBlocks.filter(
    (b) => b.type === 'action' || b.type === 'dialogue' || b.type === 'sfx'
  );
  if (actionable.length === 0) {
    return { generatedStates: [], generatedShots: [] };
  }

  const baseState = scene.states[0];
  const generatedStates: SceneState[] = [];
  const generatedShots: Shot[] = [];

  // Identify involved characters
  const involvedIds = Array.from(
    new Set(actionable.map((b) => b.characterId).filter((id): id is string => Boolean(id)))
  );

  actionable.forEach((block, idx) => {
    const stateName = `Состояние ${scene.states.length + idx + 1} (${block.type === 'dialogue' ? 'Реплика' : 'Действие'})`;
    const newState: SceneState = baseState
      ? duplicateSceneState(baseState, stateName, scene.states.length + idx + 1)
      : {
          id: createId('state'),
          name: stateName,
          order: scene.states.length + idx + 1,
          branchName: 'Основная',
          durationSec: 2.5,
          transition: 'cut',
          characters: [],
          propOverrides: {},
          activeCameraId: '',
          cameras: [],
          lights: [],
          atmosphere: scene.states[0]?.atmosphere,
          artStyle: scene.states[0]?.artStyle,
          linkedScriptBlockIds: [],
          directorNote: '',
        };

    // Ensure all involved characters are placed in the state
    involvedIds.forEach((cid, cIdx) => {
      if (!newState.characters.some((c) => c.characterId === cid)) {
        const tpl = allCharacters.find((t) => t.id === cid);
        if (tpl) {
          const offset = (cIdx - (involvedIds.length - 1) / 2) * 1.4;
          const stChar = createCharacterStageState(tpl, { x: offset, y: 0, z: 0 });
          stChar.rotation.y = cIdx === 0 ? 20 : -20;
          newState.characters.push(stChar);
        }
      }
    });

    // Set expression on speaking character if dialogue
    if (block.characterId) {
      const speaker = newState.characters.find((c) => c.characterId === block.characterId);
      if (speaker) {
        const textLower = block.text.toLowerCase();
        const preset =
          textLower.includes('!') || textLower.includes('нет')
            ? 'anger'
            : textLower.includes('?')
              ? 'surprise'
              : 'smile';
        speaker.expression = createExpression(preset, { mouthOpen: 0.35 });
      }
    }

    // Choose framing: first wide establishing shot, then medium / close-up alternating on speaker
    const framing =
      idx === 0 ? 'wide' : block.type === 'dialogue' ? (idx % 2 === 1 ? 'close-up' : 'medium') : 'medium';
    const angle = idx === 0 ? 'eye-level' : idx % 3 === 0 ? 'over-the-shoulder' : 'eye-level';
    const targetChar =
      newState.characters.find((c) => c.characterId === block.characterId) ??
      newState.characters[0];
    const otherChar = newState.characters.find((c) => c.characterId !== targetChar?.characterId);

    const camBase = createCamera(`Камера ${idx + 1}`);
    const framedCam = applyFramingAndAnglePreset(camBase, framing, angle, targetChar, otherChar);
    newState.cameras = [framedCam];
    newState.activeCameraId = framedCam.id;
    newState.linkedScriptBlockIds = [block.id];
    newState.directorNote = block.text.slice(0, 80);

    generatedStates.push(newState);

    const shot: Shot = {
      id: createId('shot'),
      title: `Кадр ${startingShotOrder + idx}: ${block.text.slice(0, 32)}`,
      sceneId: scene.id,
      stateId: newState.id,
      cameraId: framedCam.id,
      variants: [],
      durationSec: block.type === 'dialogue' ? 2.5 : 2.0,
      storylineId: scene.storylineId,
      order: startingShotOrder + idx,
      retouchLayers: [],
      audioCueIds: [],
    };
    generatedShots.push(shot);
  });

  return { generatedStates, generatedShots };
}

export function exportScriptToMarkdown(project: Project): string {
  const lines: string[] = [`# ${project.metadata.title}`, ''];
  for (const ch of project.chapters) {
    lines.push(`## ${ch.title}`);
    for (const scId of ch.sceneIds) {
      const sc = project.scenes.find((s) => s.id === scId);
      if (!sc) continue;
      lines.push(`### ${sc.title} (${sc.locationName})`);
      const blocks = project.scriptBlocks
        .filter((b) => b.sceneId === sc.id)
        .sort((a, b) => a.order - b.order);
      for (const b of blocks) {
        if (b.type === 'dialogue' && b.characterId) {
          const char = project.characters.find((c) => c.id === b.characterId);
          lines.push(`**${char?.name ?? 'ПЕРСОНАЖ'}:** ${b.text}`);
        } else if (b.type === 'sfx') {
          lines.push(`[SFX] ${b.text}`);
        } else if (b.type === 'note') {
          lines.push(`> ${b.text}`);
        } else {
          lines.push(b.text);
        }
      }
      lines.push('');
    }
  }
  return lines.join('\n');
}
