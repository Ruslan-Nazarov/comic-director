import React, { useMemo, useState } from 'react';
import { Plus, Save, UserPlus } from 'lucide-react';
import type {
  CharacterBodyBuild,
  CharacterGender,
  CharacterTemplate,
  Scene,
} from '../modules/core/types';
import { createId } from '../modules/core/ids';
import { useComicStore } from '../modules/desktop/projectStore';
import { createCharacterStageState, createCharacterTemplate } from '../modules/characters/consistency';
import { createSceneState } from '../modules/stage/stageManager';
import { StageViewport } from '../components/StageViewport';

export const CharactersView: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
  const {
    project,
    activeCharacterId,
    activeSceneId,
    activeStateId,
    selectCharacter,
    dispatchCommand,
  } = useComicStore();

  const [newCharName, setNewCharName] = useState('');
  const [newCostumeName, setNewCostumeName] = useState('');

  const char = project.characters.find((c) => c.id === activeCharacterId) ?? project.characters[0];

  // Isolated preview studio stage showing the selected character cleanly
  const previewStudio = useMemo(() => {
    const studioScene: Scene = {
      id: 'char_preview_scene',
      chapterId: 'preview',
      title: 'Студия персонажа',
      locationName: 'Студия',
      description: '',
      floorColor: '#334155',
      wallColor: '#1e293b',
      roomDimensions: { x: 8, y: 4, z: 8 },
      props: [],
      characterOverrides: [],
      states: [],
      alternativeBranches: [],
      storylineId: 'preview',
    };
    const st = createSceneState('Превью персонажа', 1, {
      timeOfDay: 'studio',
      characters: char ? [createCharacterStageState(char, { x: 0, y: 0, z: 0 })] : [],
    });
    st.cameras[0].position = { x: 0, y: 1.35, z: 3.1 };
    st.cameras[0].target = { x: 0, y: 1.05, z: 0 };
    studioScene.states = [st];
    return { scene: studioScene, state: st };
  }, [char]);

  const handleCreateCharacter = () => {
    const name = newCharName.trim() || `Персонаж ${project.characters.length + 1}`;
    const created = createCharacterTemplate(name);
    dispatchCommand(`Создать персонажа ${name}`, `Create character ${name}`, (d) => {
      d.characters.push(created);
    });
    selectCharacter(created.id);
    setNewCharName('');
    onStatus(`Создан персонаж «${name}»`);
  };

  const updateChar = (label: string, mutator: (c: CharacterTemplate) => void) => {
    if (!char) return;
    dispatchCommand(label, label, (d) => {
      const target = d.characters.find((x) => x.id === char.id);
      if (target) mutator(target);
    });
  };

  const handleAddToActiveScene = () => {
    if (!char) return;
    dispatchCommand(`Разместить ${char.name} в сцене`, 'Place character in scene', (d) => {
      const sc = d.scenes.find((s) => s.id === activeSceneId) ?? d.scenes[0];
      const st = sc?.states.find((x) => x.id === activeStateId) ?? sc?.states[0];
      if (st && !st.characters.some((c) => c.characterId === char.id)) {
        const offset = (st.characters.length % 4) * 0.9 - 0.9;
        st.characters.push(createCharacterStageState(char, { x: offset, y: 0, z: 0 }));
      }
    });
    onStatus(`Персонаж «${char.name}» добавлен на сцену`);
  };

  if (!char) return null;

  const activeCostume =
    char.costumes.find((c) => c.id === char.defaultCostumeId) ?? char.costumes[0];

  return (
    <div style={{ padding: 12, display: 'flex', gap: 12, height: '100%' }}>
      {/* Left: 3D Preview + List */}
      <div className="col" style={{ width: '44%', minWidth: 300 }}>
        <div className="row">
          <input
            type="text"
            placeholder="Имя нового персонажа..."
            value={newCharName}
            onChange={(e) => setNewCharName(e.target.value)}
            data-testid="input-new-char-name"
          />
          <button className="primary" onClick={handleCreateCharacter} data-testid="btn-create-character">
            <UserPlus size={13} /> Создать
          </button>
        </div>

        <div style={{ flex: 1, minHeight: 260 }}>
          <StageViewport
            project={project}
            scene={previewStudio.scene}
            state={previewStudio.state}
            showGuides={false}
          />
        </div>

        <div className="row">
          <button className="primary" style={{ flex: 1 }} onClick={handleAddToActiveScene}>
            <Plus size={13} /> Разместить в текущей сцене
          </button>
          <button
            onClick={() => {
              updateChar('Сохранить шаблон персонажа', (c) => {
                c.isUserTemplate = true;
              });
              onStatus(`Шаблон «${char.name}» сохранён в библиотеку`);
            }}
          >
            <Save size={13} /> Сохранить шаблон
          </button>
        </div>
      </div>

      {/* Right: Character Editor Controls */}
      <div className="col" style={{ flex: 1, overflowY: 'auto', paddingRight: 4 }}>
        <div className="card col">
          <div className="section-title" style={{ marginTop: 0 }}>
            Идентичность и постоянство (глобальный шаблон)
          </div>
          <div className="field-grid">
            <div>
              <label>Имя</label>
              <input
                type="text"
                value={char.name}
                onChange={(e) => updateChar('Имя персонажа', (c) => { c.name = e.target.value; })}
              />
            </div>
            <div>
              <label>Роль / амплуа</label>
              <input
                type="text"
                value={char.role}
                onChange={(e) => updateChar('Роль персонажа', (c) => { c.role = e.target.value; })}
              />
            </div>
            <div>
              <label>Пол</label>
              <select
                value={char.gender}
                onChange={(e) => updateChar('Пол персонажа', (c) => { c.gender = e.target.value as CharacterGender; })}
              >
                <option value="female">Женский</option>
                <option value="male">Мужской</option>
                <option value="neutral">Нейтральный</option>
              </select>
            </div>
            <div>
              <label>Телосложение</label>
              <select
                value={char.build}
                onChange={(e) => updateChar('Телосложение', (c) => { c.build = e.target.value as CharacterBodyBuild; })}
              >
                <option value="slim">Стройное</option>
                <option value="average">Среднее</option>
                <option value="athletic">Атлетическое</option>
                <option value="heavy">Крупное</option>
              </select>
            </div>
          </div>

          <label>Рост: {char.proportions.heightCm} см</label>
          <input
            type="range"
            min={120}
            max={220}
            value={char.proportions.heightCm}
            onChange={(e) =>
              updateChar('Рост персонажа', (c) => {
                c.proportions.heightCm = Number(e.target.value);
              })
            }
          />

          <div className="field-grid">
            <div>
              <label>Ширина плеч: {char.proportions.shoulderWidth.toFixed(2)}</label>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={char.proportions.shoulderWidth}
                onChange={(e) =>
                  updateChar('Ширина плеч', (c) => {
                    c.proportions.shoulderWidth = Number(e.target.value);
                  })
                }
              />
            </div>
            <div>
              <label>Размер головы: {char.proportions.headScale.toFixed(2)}</label>
              <input
                type="range"
                min={0.8}
                max={1.3}
                step={0.05}
                value={char.proportions.headScale}
                onChange={(e) =>
                  updateChar('Размер головы', (c) => {
                    c.proportions.headScale = Number(e.target.value);
                  })
                }
              />
            </div>
          </div>
        </div>

        <div className="card col">
          <div className="section-title" style={{ marginTop: 0 }}>
            Внешность и палитра
          </div>
          <div className="field-grid">
            <div>
              <label>Кожа</label>
              <input
                type="color"
                value={char.skinColor}
                onChange={(e) => updateChar('Цвет кожи', (c) => { c.skinColor = e.target.value; })}
              />
            </div>
            <div>
              <label>Волосы</label>
              <input
                type="color"
                value={char.hairColor}
                onChange={(e) => updateChar('Цвет волос', (c) => { c.hairColor = e.target.value; })}
              />
            </div>
            <div>
              <label>Причёска</label>
              <select
                value={char.face.hairStyle}
                onChange={(e) =>
                  updateChar('Причёска', (c) => {
                    c.face.hairStyle = e.target.value as never;
                  })
                }
              >
                <option value="short">Короткая</option>
                <option value="bob">Каре</option>
                <option value="long">Длинная</option>
                <option value="ponytail">Хвост</option>
                <option value="spiky">Ёжик</option>
                <option value="curly">Кудри</option>
                <option value="undercut">Андеркат</option>
                <option value="bald">Без волос</option>
              </select>
            </div>
            <div>
              <label>Особая примета</label>
              <select
                value={char.face.distinctiveFeature}
                onChange={(e) =>
                  updateChar('Отличительная черта', (c) => {
                    c.face.distinctiveFeature = e.target.value as never;
                  })
                }
              >
                <option value="none">Нет</option>
                <option value="scar">Шрам</option>
                <option value="freckles">Веснушки</option>
                <option value="mole">Родинка</option>
                <option value="eyepatch">Повязка</option>
                <option value="tattoo">Татуировка</option>
              </select>
            </div>
          </div>
        </div>

        <div className="card col">
          <div className="section-title" style={{ marginTop: 0 }}>
            Костюмы персонажа ({char.costumes.length})
          </div>
          <div className="row">
            <select
              value={char.defaultCostumeId}
              onChange={(e) =>
                updateChar('Выбрать костюм по умолчанию', (c) => {
                  c.defaultCostumeId = e.target.value;
                })
              }
            >
              {char.costumes.map((cos) => (
                <option key={cos.id} value={cos.id}>
                  {cos.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Новый костюм..."
              value={newCostumeName}
              onChange={(e) => setNewCostumeName(e.target.value)}
            />
            <button
              onClick={() => {
                const name = newCostumeName.trim() || `Костюм ${char.costumes.length + 1}`;
                const id = createId('cost');
                updateChar(`Добавить костюм: ${name}`, (c) => {
                  c.costumes.push({
                    id,
                    name,
                    topType: 'jacket',
                    bottomType: 'pants',
                    footwearType: 'boots',
                    accessories: [],
                    primaryColor: '#0284c7',
                    secondaryColor: '#0f172a',
                    accentColor: '#f97316',
                  });
                  c.defaultCostumeId = id;
                });
                setNewCostumeName('');
              }}
            >
              <Plus size={12} />
            </button>
          </div>

          {activeCostume && (
            <div className="field-grid">
              <div>
                <label>Основной цвет одежды</label>
                <input
                  type="color"
                  value={activeCostume.primaryColor}
                  onChange={(e) =>
                    updateChar('Цвет одежды', (c) => {
                      const cos = c.costumes.find((x) => x.id === activeCostume.id);
                      if (cos) cos.primaryColor = e.target.value;
                    })
                  }
                />
              </div>
              <div>
                <label>Второй цвет</label>
                <input
                  type="color"
                  value={activeCostume.secondaryColor}
                  onChange={(e) =>
                    updateChar('Второй цвет одежды', (c) => {
                      const cos = c.costumes.find((x) => x.id === activeCostume.id);
                      if (cos) cos.secondaryColor = e.target.value;
                    })
                  }
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
