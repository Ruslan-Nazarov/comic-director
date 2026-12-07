import React, { useRef } from 'react';
import { Box, ImagePlus, Plus, Upload } from 'lucide-react';
import { useComicStore } from '../modules/desktop/projectStore';
import { StageViewport } from '../components/StageViewport';
import { BUILTIN_LOCATIONS } from '../modules/assets/locations';
import { createCharacterStageState } from '../modules/characters/consistency';
import { createPropFromSpec, createSceneFromLocation, parseObjStats } from '../modules/stage/stageManager';

export const StageView: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
  const {
    project,
    activeSceneId,
    activeStateId,
    selectCharacter,
    selectProp,
    selectScene,
    dispatchCommand,
  } = useComicStore();

  const importFileRef = useRef<HTMLInputElement>(null);
  const scene = project.scenes.find((s) => s.id === activeSceneId) ?? project.scenes[0];
  const state = scene?.states.find((st) => st.id === activeStateId) ?? scene?.states[0];

  if (!scene || !state) return null;

  const handleImportModelOrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'obj') {
      const txt = await file.text();
      const stats = parseObjStats(txt);
      if (!stats.valid) {
        onStatus(`Некорректный OBJ: ${stats.error}`);
        return;
      }
      dispatchCommand(`Импорт OBJ (${file.name})`, 'Import OBJ model', (d) => {
        const sc = d.scenes.find((s) => s.id === scene.id);
        if (sc) {
          sc.props.push(
            createPropFromSpec(`${file.name} (${stats.vertices} верш.)`, 'custom-mesh', { x: 0, y: 0, z: 0 })
          );
        }
      });
      onStatus(`Импортирована модель OBJ: ${file.name} (${stats.vertices} вершин)`);
    } else if (ext === 'glb' || ext === 'gltf' || ext === 'vrm') {
      dispatchCommand(`Импорт ${ext.toUpperCase()} (${file.name})`, 'Import 3D asset', (d) => {
        const sc = d.scenes.find((s) => s.id === scene.id);
        if (sc) {
          sc.props.push(createPropFromSpec(file.name, 'custom-mesh', { x: 0.4, y: 0, z: 0.4 }));
        }
      });
      onStatus(`Зарегистрирован 3D-ресурс: ${file.name}`);
    } else if (['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext || '')) {
      const reader = new FileReader();
      reader.onload = () => {
        dispatchCommand(`Импорт изображения (${file.name})`, 'Import image plane', (d) => {
          const sc = d.scenes.find((s) => s.id === scene.id);
          if (sc) {
            const p = createPropFromSpec(file.name, 'image-plane', { x: 0, y: 0, z: -2.2 }, { x: 2.4, y: 1.6, z: 0.05 });
            p.externalAssetUrl = String(reader.result);
            sc.props.push(p);
          }
        });
        onStatus(`Изображение «${file.name}» добавлено в сцену`);
      };
      reader.readAsDataURL(file);
    } else {
      onStatus(`Неподдерживаемый формат файла: .${ext}`);
    }
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: 10, gap: 8 }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div className="row">
          <select
            style={{ width: 200 }}
            value={scene.id}
            onChange={(e) => selectScene(e.target.value)}
          >
            {project.scenes.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.title}
              </option>
            ))}
          </select>

          <select
            style={{ width: 190 }}
            value=""
            onChange={(e) => {
              if (!e.target.value) return;
              const locId = e.target.value;
              const loc = BUILTIN_LOCATIONS.find((l) => l.id === locId);
              if (!loc) return;
              let createdId = '';
              dispatchCommand(`Новая сцена: ${loc.nameRu}`, 'Create scene from location', (d) => {
                const newSc = createSceneFromLocation(d.chapters[0]?.id ?? 'chap_1', loc.nameRu, loc.id);
                createdId = newSc.id;
                d.scenes.push(newSc);
                d.chapters[0]?.sceneIds.push(newSc.id);
              });
              if (createdId) selectScene(createdId);
              onStatus(`Создана сцена «${loc.nameRu}»`);
            }}
          >
            <option value="">+ Сцена из локации...</option>
            {BUILTIN_LOCATIONS.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.nameRu}
              </option>
            ))}
          </select>
        </div>

        <div className="row">
          <select
            style={{ width: 175 }}
            value=""
            onChange={(e) => {
              const cid = e.target.value;
              if (!cid) return;
              const tpl = project.characters.find((c) => c.id === cid);
              if (!tpl) return;
              dispatchCommand(`Добавить актёра ${tpl.name} в сцену`, 'Add actor to scene', (d) => {
                const st = d.scenes
                  .find((s) => s.id === scene.id)
                  ?.states.find((x) => x.id === state.id);
                if (st && !st.characters.some((c) => c.characterId === cid)) {
                  st.characters.push(
                    createCharacterStageState(tpl, {
                      x: (st.characters.length % 3) * 0.9 - 0.6,
                      y: 0,
                      z: 0.2,
                    })
                  );
                }
              });
              selectCharacter(cid);
              onStatus(`Актёр «${tpl.name}» добавлен в сцену`);
            }}
          >
            <option value="">+ Актёр в сцену...</option>
            {project.characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => {
              dispatchCommand('Добавить предмет (стол)', 'Add prop', (d) => {
                const sc = d.scenes.find((s) => s.id === scene.id);
                if (sc) {
                  sc.props.push(
                    createPropFromSpec('Новый стол', 'table', { x: 0, y: 0, z: 0.8 }, { x: 1.2, y: 0.75, z: 0.7 }, '#78350f')
                  );
                }
              });
              onStatus('Добавлен новый предмет мебели в сцену');
            }}
          >
            <Box size={13} /> + Предмет
          </button>

          <button onClick={() => importFileRef.current?.click()}>
            <Upload size={13} /> Импорт OBJ/GLB/PNG
          </button>
          <input
            ref={importFileRef}
            type="file"
            accept=".obj,.glb,.gltf,.vrm,.png,.jpg,.jpeg,.webp,.svg"
            style={{ display: 'none' }}
            onChange={handleImportModelOrImage}
          />
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0 }}>
        <StageViewport
          project={project}
          scene={scene}
          state={state}
          onSelectCharacter={(cid) => {
            selectProp(null);
            selectCharacter(cid);
          }}
          onSelectProp={(pid) => {
            selectProp(pid);
          }}
          onMoveCharacter={(cid, pos) =>
            dispatchCommand('Переместить актёра мышью', 'Move actor on stage', (d) => {
              const st = d.scenes
                .find((s) => s.id === scene.id)
                ?.states.find((x) => x.id === state.id);
              const c = st?.characters.find((x) => x.characterId === cid);
              if (c) c.position = pos;
            })
          }
          onOrbitCamera={(camId, pos) =>
            dispatchCommand('Повернуть камеру', 'Orbit camera', (d) => {
              const st = d.scenes
                .find((s) => s.id === scene.id)
                ?.states.find((x) => x.id === state.id);
              const cam = st?.cameras.find((c) => c.id === camId);
              if (cam) cam.position = pos;
            })
          }
        />
      </div>
    </div>
  );
};
