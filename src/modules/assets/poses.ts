import type { JointId, SkeletonPose, Vec3 } from '../core/types';
import { createNeutralPose } from '../characters/skeleton';

export interface PoseAsset {
  id: string;
  nameRu: string;
  nameEn: string;
  category:
    | 'standing'
    | 'sitting'
    | 'walking-running'
    | 'action-combat'
    | 'dialogue-gesture'
    | 'emotion-reaction'
    | 'object-interaction'
    | 'paired'
    | 'resting-lying'
    | 'dramatic';
  tags: string[];
  pose: SkeletonPose;
  license: 'CC0-1.0';
  provenance: string;
}

interface PoseSeed {
  nameRu: string;
  nameEn: string;
  category: PoseAsset['category'];
  tags: string[];
  joints: Partial<Record<JointId, Partial<Vec3>>>;
}

const POSE_SEEDS: PoseSeed[] = [
  // Standing (15)
  { nameRu: 'Спокойная стойка', nameEn: 'Neutral Stand', category: 'standing', tags: ['базовая', 'стоя'], joints: {} },
  { nameRu: 'Уверенная стойка (руки на поясе)', nameEn: 'Confident Hands on Hips', category: 'standing', tags: ['стоя', 'уверенность'], joints: { chest: { x: -4 }, leftUpperArm: { z: 32, x: 10 }, leftLowerArm: { x: -85 }, rightUpperArm: { z: -32, x: 10 }, rightLowerArm: { x: -85 } } },
  { nameRu: 'Скрещённые руки на груди', nameEn: 'Arms Crossed', category: 'standing', tags: ['стоя', 'защита', 'спор'], joints: { leftUpperArm: { x: -42, y: 38, z: 18 }, leftLowerArm: { x: -95 }, rightUpperArm: { x: -42, y: -38, z: -18 }, rightLowerArm: { x: -95 } } },
  { nameRu: 'Руки в карманах', nameEn: 'Hands in Pockets', category: 'standing', tags: ['стоя', 'повседневная'], joints: { spine: { x: 5 }, leftUpperArm: { x: 10, z: 18 }, leftLowerArm: { x: -40 }, rightUpperArm: { x: 10, z: -18 }, rightLowerArm: { x: -40 } } },
  { nameRu: 'Опора на одну ногу', nameEn: 'Weight Shift Contrapposto', category: 'standing', tags: ['стоя', 'расслабленно'], joints: { pelvis: { z: 7, y: -6 }, spine: { z: -5 }, head: { z: 3, y: 10 }, leftThigh: { x: -8, z: 6 }, rightThigh: { x: 8, z: -4 }, rightShin: { x: 18 } } },
  { nameRu: 'Стойка часового', nameEn: 'Attention Stand', category: 'standing', tags: ['стоя', 'строго'], joints: { chest: { x: -5 }, leftUpperArm: { z: 6 }, rightUpperArm: { z: -6 } } },
  { nameRu: 'Усталое ожидание', nameEn: 'Tired Waiting', category: 'standing', tags: ['стоя', 'усталость'], joints: { spine: { x: 14 }, neck: { x: 16 }, head: { x: 14 }, leftShoulder: { z: -10 }, rightShoulder: { z: 10 } } },
  { nameRu: 'Руки за спиной', nameEn: 'Hands Behind Back', category: 'standing', tags: ['стоя', 'детектив', 'официальная'], joints: { chest: { x: -4 }, leftUpperArm: { x: 25, y: -25, z: 10 }, leftLowerArm: { x: -65 }, rightUpperArm: { x: 25, y: 25, z: -10 }, rightLowerArm: { x: -65 } } },
  { nameRu: 'Опираться плечом о стену', nameEn: 'Wall Lean', category: 'standing', tags: ['стоя', 'стена', 'нуар'], joints: { pelvis: { z: -12 }, spine: { z: 8 }, head: { y: 24 }, leftThigh: { x: -22 }, leftShin: { x: 32 }, rightUpperArm: { x: -18, z: -15 }, rightLowerArm: { x: -70 } } },
  { nameRu: 'Оглянуться через плечо', nameEn: 'Look Over Shoulder', category: 'standing', tags: ['стоя', 'оборачиваться'], joints: { chest: { y: 26 }, neck: { y: 32 }, head: { y: 42, x: -5 }, rightUpperArm: { x: -18, z: -15 } } },
  { nameRu: 'Высокомерная стойка', nameEn: 'Arrogant Stance', category: 'standing', tags: ['стоя', 'антагонист'], joints: { chest: { x: -10 }, head: { x: -14, y: -10 }, leftUpperArm: { z: 15 }, rightUpperArm: { x: -30, z: -20 }, rightLowerArm: { x: -85 } } },
  { nameRu: 'Скромная стойка', nameEn: 'Shy Stand', category: 'standing', tags: ['стоя', 'смущение'], joints: { spine: { x: 8 }, head: { x: 12, y: -15 }, leftThigh: { z: -8 }, rightThigh: { z: 8 }, leftUpperArm: { x: -22, y: 20 }, leftLowerArm: { x: -65 }, rightUpperArm: { x: -22, y: -20 }, rightLowerArm: { x: -65 } } },
  { nameRu: 'Широкая боевая готовность', nameEn: 'Wide Ready Stance', category: 'standing', tags: ['стоя', 'напряжение'], joints: { leftThigh: { x: -18, z: 18 }, leftShin: { x: 25 }, rightThigh: { x: 15, z: -18 }, rightShin: { x: 20 }, leftUpperArm: { x: -35, z: 22 }, leftLowerArm: { x: -60 }, rightUpperArm: { x: -35, z: -22 }, rightLowerArm: { x: -60 } } },
  { nameRu: 'Ожидание на холоде', nameEn: 'Shivering Cold Stand', category: 'standing', tags: ['стоя', 'зима'], joints: { spine: { x: 12 }, leftShoulder: { z: 18 }, rightShoulder: { z: -18 }, leftUpperArm: { x: -45, y: 35 }, leftLowerArm: { x: -115 }, rightUpperArm: { x: -45, y: -35 }, rightLowerArm: { x: -115 } } },
  { nameRu: 'Поклон приветствия', nameEn: 'Polite Bow', category: 'standing', tags: ['стоя', 'приветствие'], joints: { spine: { x: 35 }, chest: { x: 18 }, neck: { x: 15 }, head: { x: 12 } } },

  // Sitting (12)
  { nameRu: 'Сидя ровно на стуле', nameEn: 'Upright Chair Sit', category: 'sitting', tags: ['сидеть', 'офис'], joints: { pelvis: { x: 5 }, leftThigh: { x: -88 }, leftShin: { x: 88 }, rightThigh: { x: -88 }, rightShin: { x: 88 }, leftUpperArm: { x: -20 }, leftLowerArm: { x: -55 }, rightUpperArm: { x: -20 }, rightLowerArm: { x: -55 } } },
  { nameRu: 'Сидя нога на ногу', nameEn: 'Crossed Legs Sit', category: 'sitting', tags: ['сидеть', 'элегантно'], joints: { leftThigh: { x: -92, y: -15, z: -10 }, leftShin: { x: 96 }, rightThigh: { x: -85 }, rightShin: { x: 86 }, rightUpperArm: { x: -30, z: -20 }, rightLowerArm: { x: -75 } } },
  { nameRu: 'Сидя с наклоном вперёд (допрос)', nameEn: 'Leaning Forward Sit', category: 'sitting', tags: ['сидеть', 'диалог', 'напряжение'], joints: { spine: { x: 26 }, chest: { x: 12 }, head: { x: -22 }, leftThigh: { x: -88, z: 12 }, leftShin: { x: 88 }, rightThigh: { x: -88, z: -12 }, rightShin: { x: 88 }, leftUpperArm: { x: -55 }, leftLowerArm: { x: -75 }, rightUpperArm: { x: -55 }, rightLowerArm: { x: -75 } } },
  { nameRu: 'Развалившись в кресле', nameEn: 'Slouched Lounge Sit', category: 'sitting', tags: ['сидеть', 'отдых'], joints: { pelvis: { x: -18 }, spine: { x: -10 }, head: { x: 12 }, leftThigh: { x: -72, z: 15 }, leftShin: { x: 65 }, rightThigh: { x: -72, z: -15 }, rightShin: { x: 65 }, leftUpperArm: { z: 45, x: -15 }, rightUpperArm: { z: -45, x: -15 } } },
  { nameRu: 'Сидя за столом с опорой на локти', nameEn: 'Desk Elbow Lean', category: 'sitting', tags: ['сидеть', 'стол', 'работа'], joints: { spine: { x: 22 }, leftThigh: { x: -88 }, leftShin: { x: 88 }, rightThigh: { x: -88 }, rightShin: { x: 88 }, leftUpperArm: { x: -65, z: 12 }, leftLowerArm: { x: -105 }, rightUpperArm: { x: -65, z: -12 }, rightLowerArm: { x: -105 } } },
  { nameRu: 'Сидя на полу (колени к груди)', nameEn: 'Floor Hug Knees', category: 'sitting', tags: ['сидеть', 'грусть'], joints: { spine: { x: 22 }, head: { x: 25 }, leftThigh: { x: -118 }, leftShin: { x: 125 }, rightThigh: { x: -118 }, rightShin: { x: 125 }, leftUpperArm: { x: -55, y: 20 }, leftLowerArm: { x: -95 }, rightUpperArm: { x: -55, y: -20 }, rightLowerArm: { x: -95 } } },
  { nameRu: 'Сидя по-турецки', nameEn: 'Cross-Legged Floor Sit', category: 'sitting', tags: ['сидеть', 'медитация'], joints: { leftThigh: { x: -82, y: 38, z: 30 }, leftShin: { x: 118 }, rightThigh: { x: -82, y: -38, z: -30 }, rightShin: { x: 118 }, leftUpperArm: { x: -20, z: 15 }, leftLowerArm: { x: -55 }, rightUpperArm: { x: -20, z: -15 }, rightLowerArm: { x: -55 } } },
  { nameRu: 'Сидя на корточках', nameEn: 'Deep Crouch', category: 'sitting', tags: ['присед', 'осмотр'], joints: { spine: { x: 28 }, leftThigh: { x: -115, z: 12 }, leftShin: { x: 130 }, leftFoot: { x: -25 }, rightThigh: { x: -115, z: -12 }, rightShin: { x: 130 }, rightFoot: { x: -25 } } },
  { nameRu: 'Сидя на одном колене (осмотр улик)', nameEn: 'One Knee Kneel', category: 'sitting', tags: ['колено', 'детектив'], joints: { spine: { x: 18 }, leftThigh: { x: -88 }, leftShin: { x: 90 }, rightThigh: { x: 18 }, rightShin: { x: 92 }, rightUpperArm: { x: -65 }, rightLowerArm: { x: -35 } } },
  { nameRu: 'Сидя на краю крыши (свесив ноги)', nameEn: 'Ledge Sit', category: 'sitting', tags: ['сидеть', 'крыша'], joints: { spine: { x: -8 }, leftThigh: { x: -85 }, leftShin: { x: 75 }, rightThigh: { x: -88 }, rightShin: { x: 85 }, leftUpperArm: { x: 18, z: 22 }, rightUpperArm: { x: 18, z: -22 } } },
  { nameRu: 'Сидя за рулём', nameEn: 'Driving Sit', category: 'sitting', tags: ['сидеть', 'машина'], joints: { leftThigh: { x: -80 }, leftShin: { x: 65 }, rightThigh: { x: -80 }, rightShin: { x: 60 }, leftUpperArm: { x: -62, z: 14 }, leftLowerArm: { x: -45 }, rightUpperArm: { x: -62, z: -14 }, rightLowerArm: { x: -45 } } },
  { nameRu: 'Сидя спиной в пол-оборота', nameEn: 'Turned Chair Sit', category: 'sitting', tags: ['сидеть', 'диалог'], joints: { chest: { y: 38 }, head: { y: 45 }, leftThigh: { x: -88 }, leftShin: { x: 88 }, rightThigh: { x: -88 }, rightShin: { x: 88 }, rightUpperArm: { x: 25, z: -30 }, rightLowerArm: { x: -75 } } },

  // Walking & Running (12)
  { nameRu: 'Спокойный шаг (левая вперёд)', nameEn: 'Casual Walk Left', category: 'walking-running', tags: ['идти', 'шаг'], joints: { leftThigh: { x: -28 }, leftShin: { x: 12 }, rightThigh: { x: 22 }, rightShin: { x: 25 }, leftUpperArm: { x: 22 }, leftLowerArm: { x: -20 }, rightUpperArm: { x: -24 }, rightLowerArm: { x: -35 } } },
  { nameRu: 'Спокойный шаг (правая вперёд)', nameEn: 'Casual Walk Right', category: 'walking-running', tags: ['идти', 'шаг'], joints: { rightThigh: { x: -28 }, rightShin: { x: 12 }, leftThigh: { x: 22 }, leftShin: { x: 25 }, rightUpperArm: { x: 22 }, rightLowerArm: { x: -20 }, leftUpperArm: { x: -24 }, leftLowerArm: { x: -35 } } },
  { nameRu: 'Уверенный широкий шаг', nameEn: 'Power Stride', category: 'walking-running', tags: ['идти', 'уверенность'], joints: { chest: { x: -5, y: 12 }, leftThigh: { x: -38 }, leftShin: { x: 15 }, rightThigh: { x: 32 }, rightShin: { x: 28 }, leftUpperArm: { x: 30 }, rightUpperArm: { x: -35 }, rightLowerArm: { x: -45 } } },
  { nameRu: 'Осторожная походка крадучись', nameEn: 'Sneaking Walk', category: 'walking-running', tags: ['красться', 'стелс'], joints: { spine: { x: 24 }, leftThigh: { x: -52 }, leftShin: { x: 68 }, rightThigh: { x: 12 }, rightShin: { x: 45 }, leftUpperArm: { x: -45, z: 25 }, leftLowerArm: { x: -75 }, rightUpperArm: { x: -45, z: -25 }, rightLowerArm: { x: -75 } } },
  { nameRu: 'Быстрый бег (рывок)', nameEn: 'Sprint Drive', category: 'walking-running', tags: ['бежать', 'динамика'], joints: { spine: { x: 22 }, chest: { x: 12, y: -15 }, leftThigh: { x: -68 }, leftShin: { x: 75 }, rightThigh: { x: 45 }, rightShin: { x: 55 }, leftUpperArm: { x: 52 }, leftLowerArm: { x: -95 }, rightUpperArm: { x: -68 }, rightLowerArm: { x: -100 } } },
  { nameRu: 'Лёгкая пробежка', nameEn: 'Jogging', category: 'walking-running', tags: ['бежать', 'спорт'], joints: { spine: { x: 12 }, leftThigh: { x: -42 }, leftShin: { x: 55 }, rightThigh: { x: 28 }, rightShin: { x: 65 }, leftUpperArm: { x: 32 }, leftLowerArm: { x: -85 }, rightUpperArm: { x: -38 }, rightLowerArm: { x: -85 } } },
  { nameRu: 'Бег с оглядкой назад', nameEn: 'Running Looking Back', category: 'walking-running', tags: ['бежать', 'погоня'], joints: { spine: { x: 18 }, chest: { y: 28 }, head: { y: 55 }, leftThigh: { x: -55 }, leftShin: { x: 62 }, rightThigh: { x: 38 }, rightShin: { x: 48 }, leftUpperArm: { x: -40, z: 35 }, rightUpperArm: { x: 38 } } },
  { nameRu: 'Подъём по лестнице', nameEn: 'Climbing Stairs', category: 'walking-running', tags: ['идти', 'лестница'], joints: { spine: { x: 15 }, leftThigh: { x: -78 }, leftShin: { x: 85 }, rightThigh: { x: 10 }, rightShin: { x: 18 }, leftUpperArm: { x: 20 }, rightUpperArm: { x: -35 }, rightLowerArm: { x: -55 } } },
  { nameRu: 'Тяжёлая усталая поступь', nameEn: 'Exhausted Trudge', category: 'walking-running', tags: ['идти', 'усталость'], joints: { spine: { x: 22 }, neck: { x: 20 }, head: { x: 18 }, leftThigh: { x: -24 }, leftShin: { x: 35 }, rightThigh: { x: 18 }, rightShin: { x: 28 } } },
  { nameRu: 'Прыжок через препятствие', nameEn: 'Vault Jump', category: 'walking-running', tags: ['прыжок', 'паркур'], joints: { pelvis: { x: -15 }, spine: { x: 20 }, leftThigh: { x: -85 }, leftShin: { x: 95 }, rightThigh: { x: -45 }, rightShin: { x: 85 }, leftUpperArm: { x: -95, z: 25 }, rightUpperArm: { x: 35, z: -25 } } },
  { nameRu: 'Спуск по склону', nameEn: 'Downhill Step', category: 'walking-running', tags: ['идти', 'спуск'], joints: { spine: { x: -8 }, leftThigh: { x: -35 }, leftShin: { x: 45 }, rightThigh: { x: 20 }, rightShin: { x: 25 }, leftUpperArm: { z: 30 }, rightUpperArm: { z: -30 } } },
  { nameRu: 'Торможение с разворотом', nameEn: 'Skid Stop Turn', category: 'walking-running', tags: ['бежать', 'резкая остановка'], joints: { pelvis: { y: -35 }, spine: { x: -15 }, chest: { y: 30 }, leftThigh: { x: -45, z: 18 }, leftShin: { x: 48 }, rightThigh: { x: 25, z: -18 }, rightShin: { x: 35 }, leftUpperArm: { x: -55, z: 45 }, rightUpperArm: { x: 30, z: -45 } } },

  // Dialogue & Gestures (18)
  { nameRu: 'Указывать пальцем вперёд', nameEn: 'Pointing Forward', category: 'dialogue-gesture', tags: ['указывать', 'обвинение', 'жест'], joints: { chest: { y: -15 }, head: { y: 15 }, rightUpperArm: { x: -92, z: -10 }, rightLowerArm: { x: -5 }, rightHand: { x: 0 }, leftUpperArm: { x: -20, z: 15 }, leftLowerArm: { x: -65 } } },
  { nameRu: 'Указывать в сторону', nameEn: 'Pointing Side', category: 'dialogue-gesture', tags: ['указывать', 'направление'], joints: { head: { y: -45 }, rightUpperArm: { x: -10, z: -88 }, rightLowerArm: { x: -5 } } },
  { nameRu: 'Активный спор (две руки вперед)', nameEn: 'Heated Argument', category: 'dialogue-gesture', tags: ['спорить', 'конфликт'], joints: { spine: { x: 14 }, head: { x: -8 }, leftUpperArm: { x: -68, z: 25 }, leftLowerArm: { x: -55 }, rightUpperArm: { x: -75, z: -22 }, rightLowerArm: { x: -48 } } },
  { nameRu: 'Пожатие плечами (недоумение)', nameEn: 'Shrug', category: 'dialogue-gesture', tags: ['диалог', 'сомнение'], joints: { head: { z: 12 }, leftShoulder: { z: 25 }, rightShoulder: { z: -25 }, leftUpperArm: { x: -35, z: 42 }, leftLowerArm: { x: -85 }, rightUpperArm: { x: -35, z: -42 }, rightLowerArm: { x: -85 } } },
  { nameRu: 'Приветственное помахивание рукой', nameEn: 'Friendly Wave', category: 'dialogue-gesture', tags: ['приветствие', 'жест'], joints: { head: { z: -8 }, rightUpperArm: { x: -120, z: -45 }, rightLowerArm: { x: -35 }, rightHand: { z: 18 } } },
  { nameRu: 'Жест «Стоп» ладонью', nameEn: 'Stop Hand Gesture', category: 'dialogue-gesture', tags: ['жест', 'запрет'], joints: { chest: { x: -6 }, rightUpperArm: { x: -85 }, rightLowerArm: { x: -12 }, rightHand: { x: -65 } } },
  { nameRu: 'Задумчиво потирать подбородок', nameEn: 'Thinking Chin Touch', category: 'dialogue-gesture', tags: ['раздумье', 'детектив'], joints: { head: { x: 8, y: 12 }, rightUpperArm: { x: -78, y: -25 }, rightLowerArm: { x: -125 }, leftUpperArm: { x: -35, y: 35 }, leftLowerArm: { x: -88 } } },
  { nameRu: 'Рука у сердца (искренность)', nameEn: 'Hand on Heart', category: 'dialogue-gesture', tags: ['жест', 'признание'], joints: { head: { x: 10 }, rightUpperArm: { x: -55, y: -38 }, rightLowerArm: { x: -110 } } },
  { nameRu: 'Протянутая рука помощи', nameEn: 'Helping Hand Out', category: 'dialogue-gesture', tags: ['помощь', 'жест'], joints: { spine: { x: 22 }, leftThigh: { x: -30 }, leftShin: { x: 35 }, rightUpperArm: { x: -65 }, rightLowerArm: { x: -12 } } },
  { nameRu: 'Тише! Палец у губ', nameEn: 'Shh Finger on Lips', category: 'dialogue-gesture', tags: ['секрет', 'жест'], joints: { spine: { x: 8 }, rightUpperArm: { x: -82, y: -22 }, rightLowerArm: { x: -130 } } },
  { nameRu: 'Жест приветствия двумя руками', nameEn: 'Open Welcome Arms', category: 'dialogue-gesture', tags: ['радость', 'жест'], joints: { chest: { x: -8 }, leftUpperArm: { x: -52, z: 58 }, leftLowerArm: { x: -20 }, rightUpperArm: { x: -52, z: -58 }, rightLowerArm: { x: -20 } } },
  { nameRu: 'Разговор по мобильному телефону', nameEn: 'Phone Call Pose', category: 'dialogue-gesture', tags: ['телефон', 'диалог'], joints: { head: { z: -8 }, rightUpperArm: { x: -75, z: -35 }, rightLowerArm: { x: -128 }, leftUpperArm: { x: -12, z: 12 } } },
  { nameRu: 'Поднятие руки за вопросом', nameEn: 'Raised Hand', category: 'dialogue-gesture', tags: ['вопрос', 'школа'], joints: { rightUpperArm: { x: -145, z: -15 }, rightLowerArm: { x: -12 } } },
  { nameRu: 'Указывание на схему/карту', nameEn: 'Briefing Point', category: 'dialogue-gesture', tags: ['презентация', 'диалог'], joints: { chest: { y: -22 }, head: { y: -15 }, leftUpperArm: { x: -75, z: 32 }, leftLowerArm: { x: -18 } } },
  { nameRu: 'Шёпот на ухо (наклон)', nameEn: 'Lean In Whisper', category: 'dialogue-gesture', tags: ['секрет', 'диалог'], joints: { spine: { x: 18, z: 15 }, head: { y: -18 }, rightUpperArm: { x: -65, y: -25 }, rightLowerArm: { x: -115 } } },
  { nameRu: 'Аплодисменты', nameEn: 'Clapping', category: 'dialogue-gesture', tags: ['радость', 'жест'], joints: { leftUpperArm: { x: -58, y: 28 }, leftLowerArm: { x: -95 }, rightUpperArm: { x: -58, y: -28 }, rightLowerArm: { x: -95 } } },
  { nameRu: 'Отмашка с усмешкой', nameEn: 'Dismissive Wave', category: 'dialogue-gesture', tags: ['презрение', 'диалог'], joints: { head: { y: 20, z: -6 }, rightUpperArm: { x: -45, z: -35 }, rightLowerArm: { x: -65 }, rightHand: { z: 35 } } },
  { nameRu: 'Внимательное слушание (руки сцепив)', nameEn: 'Attentive Listening', category: 'dialogue-gesture', tags: ['диалог', 'спокойствие'], joints: { head: { z: 6, x: 5 }, leftUpperArm: { x: -28, y: 22 }, leftLowerArm: { x: -75 }, rightUpperArm: { x: -28, y: -22 }, rightLowerArm: { x: -75 } } },

  // Action & Combat (14)
  { nameRu: 'Боевая стойка боксёра', nameEn: 'Guard Stance', category: 'action-combat', tags: ['бой', 'экшен'], joints: { pelvis: { y: -32 }, spine: { x: 12 }, leftThigh: { x: -32, z: 12 }, leftShin: { x: 35 }, rightThigh: { x: 25, z: -12 }, rightShin: { x: 28 }, leftUpperArm: { x: -85, y: 15 }, leftLowerArm: { x: -115 }, rightUpperArm: { x: -75, y: -18 }, rightLowerArm: { x: -120 } } },
  { nameRu: 'Прямой удар рукой', nameEn: 'Direct Punch', category: 'action-combat', tags: ['бой', 'удар'], joints: { pelvis: { y: -42 }, chest: { y: -35, x: 15 }, leftThigh: { x: -42 }, leftShin: { x: 45 }, rightThigh: { x: 32 }, rightShin: { x: 18 }, rightUpperArm: { x: -92, y: -15 }, rightLowerArm: { x: -5 }, leftUpperArm: { x: -65, y: 25 }, leftLowerArm: { x: -115 } } },
  { nameRu: 'Высокий удар ногой', nameEn: 'High Kick', category: 'action-combat', tags: ['бой', 'нога'], joints: { pelvis: { z: -28, y: 25 }, spine: { z: 22 }, rightThigh: { x: -105, z: -35 }, rightShin: { x: 8 }, leftThigh: { x: 8 }, leftShin: { x: 12 }, leftUpperArm: { x: -45, z: 35 }, rightUpperArm: { x: -45, z: -45 } } },
  { nameRu: 'Блок предплечьями', nameEn: 'Cross Guard Block', category: 'action-combat', tags: ['бой', 'защита'], joints: { spine: { x: 16 }, leftThigh: { x: -28 }, leftShin: { x: 38 }, leftUpperArm: { x: -95, y: 32 }, leftLowerArm: { x: -110 }, rightUpperArm: { x: -95, y: -32 }, rightLowerArm: { x: -110 } } },
  { nameRu: 'Уклонение назад (Матрица)', nameEn: 'Dodge Lean Back', category: 'action-combat', tags: ['экшен', 'уклонение'], joints: { pelvis: { x: -22 }, spine: { x: -32 }, chest: { x: -22 }, leftThigh: { x: -35 }, leftShin: { x: 65 }, rightThigh: { x: -18 }, rightShin: { x: 55 }, leftUpperArm: { z: 55 }, rightUpperArm: { z: -55 } } },
  { nameRu: 'Прицеливание двумя руками', nameEn: 'Two-Handed Aim', category: 'action-combat', tags: ['детектив', 'экшен'], joints: { pelvis: { y: -22 }, chest: { y: 18, x: 8 }, head: { y: -15 }, leftUpperArm: { x: -88, y: 22 }, leftLowerArm: { x: -18 }, rightUpperArm: { x: -88, y: -18 }, rightLowerArm: { x: -12 } } },
  { nameRu: 'Замах мечом / битой', nameEn: 'Weapon Overhead Swing', category: 'action-combat', tags: ['бой', 'оружие'], joints: { chest: { y: 38, x: -18 }, leftUpperArm: { x: -145, y: 22 }, leftLowerArm: { x: -35 }, rightUpperArm: { x: -145, y: -22 }, rightLowerArm: { x: -35 }, leftThigh: { x: -35 }, leftShin: { x: 42 } } },
  { nameRu: 'Выпад вперёд с оружием', nameEn: 'Lunge Thrust', category: 'action-combat', tags: ['бой', 'выпад'], joints: { spine: { x: 25 }, chest: { y: -25 }, leftThigh: { x: -75 }, leftShin: { x: 82 }, rightThigh: { x: 42 }, rightShin: { x: 15 }, rightUpperArm: { x: -92 }, rightLowerArm: { x: -5 }, leftUpperArm: { x: 45, z: 32 } } },
  { nameRu: 'Приземление супергероя (3 точки)', nameEn: 'Superhero Three-Point Landing', category: 'action-combat', tags: ['супергерой', 'приземление'], joints: { spine: { x: 42 }, head: { x: -32 }, leftThigh: { x: -105, z: 18 }, leftShin: { x: 110 }, rightThigh: { x: 25, z: -15 }, rightShin: { x: 95 }, rightUpperArm: { x: -85 }, rightLowerArm: { x: -10 }, leftUpperArm: { x: 55, z: 35 } } },
  { nameRu: 'Падение от удара', nameEn: 'Knockback Hit', category: 'action-combat', tags: ['удар', 'падение'], joints: { pelvis: { x: -28 }, spine: { x: -25, z: 15 }, head: { x: -32 }, leftUpperArm: { x: -65, z: 65 }, rightUpperArm: { x: -45, z: -75 }, leftThigh: { x: -35 }, rightThigh: { x: -15 } } },
  { nameRu: 'Защита другого (шаг перед)', nameEn: 'Protective Shielding', category: 'action-combat', tags: ['защита', 'драма'], joints: { leftThigh: { x: -28, z: 15 }, leftShin: { x: 35 }, rightThigh: { x: 20, z: -15 }, leftUpperArm: { x: -25, z: 78 }, rightUpperArm: { x: -25, z: -78 } } },
  { nameRu: 'Прыжок в полёте (супергерой)', nameEn: 'Mid-Air Flight', category: 'action-combat', tags: ['супергерой', 'полёт'], joints: { pelvis: { x: 65 }, spine: { x: 15 }, head: { x: -42 }, rightUpperArm: { x: -162 }, leftUpperArm: { x: 22, z: 15 }, leftThigh: { x: -25 }, leftShin: { x: 45 } } },
  { nameRu: 'Стойка ниндзя / акробата', nameEn: 'Agile Low Stance', category: 'action-combat', tags: ['экшен', 'стелс'], joints: { spine: { x: 32 }, leftThigh: { x: -88, z: 25 }, leftShin: { x: 95 }, rightThigh: { x: -45, z: -25 }, rightShin: { x: 85 }, leftUpperArm: { x: 45, z: 35 }, rightUpperArm: { x: -55, z: -15 }, rightLowerArm: { x: -65 } } },
  { nameRu: 'Удержание тяжёлой двери', nameEn: 'Bracing Heavy Door', category: 'action-combat', tags: ['действие', 'нагрузка'], joints: { spine: { x: 25 }, leftThigh: { x: -55 }, leftShin: { x: 62 }, rightThigh: { x: 35 }, rightShin: { x: 22 }, leftUpperArm: { x: -85 }, leftLowerArm: { x: -25 }, rightUpperArm: { x: -85 }, rightLowerArm: { x: -25 } } },

  // Emotion & Reaction (14)
  { nameRu: 'Шок: шаг назад и ладони у лица', nameEn: 'Shocked Recoil', category: 'emotion-reaction', tags: ['шок', 'страх', 'реакция'], joints: { spine: { x: -15 }, head: { x: -12 }, leftUpperArm: { x: -95, y: 20 }, leftLowerArm: { x: -110 }, rightUpperArm: { x: -95, y: -20 }, rightLowerArm: { x: -110 } } },
  { nameRu: 'Отчаяние: лицо в ладонях', nameEn: 'Despair Facepalm', category: 'emotion-reaction', tags: ['грусть', 'отчаяние'], joints: { spine: { x: 18 }, head: { x: 22 }, leftUpperArm: { x: -95, y: 15 }, leftLowerArm: { x: -125 }, rightUpperArm: { x: -95, y: -15 }, rightLowerArm: { x: -125 } } },
  { nameRu: 'Торжество (поднятые кулаки)', nameEn: 'Victory Cheer', category: 'emotion-reaction', tags: ['радость', 'победа'], joints: { chest: { x: -12 }, head: { x: -15 }, leftUpperArm: { x: -145, z: 25 }, leftLowerArm: { x: -35 }, rightUpperArm: { x: -145, z: -25 }, rightLowerArm: { x: -35 } } },
  { nameRu: 'Яростный крик в небо', nameEn: 'Furious Scream', category: 'emotion-reaction', tags: ['гнев', 'драма'], joints: { chest: { x: -20 }, neck: { x: -25 }, head: { x: -28 }, leftUpperArm: { x: -35, z: 45 }, leftLowerArm: { x: -45 }, rightUpperArm: { x: -35, z: -45 }, rightLowerArm: { x: -45 } } },
  { nameRu: 'Испуг (прикрыться руками)', nameEn: 'Flinch Cover', category: 'emotion-reaction', tags: ['страх', 'испуг'], joints: { spine: { x: 18 }, head: { x: 15, z: 12 }, leftUpperArm: { x: -105, y: 28 }, leftLowerArm: { x: -115 }, rightUpperArm: { x: -105, y: -28 }, rightLowerArm: { x: -115 } } },
  { nameRu: 'Безудержный смех (держаться за живот)', nameEn: 'Belly Laugh', category: 'emotion-reaction', tags: ['смех', 'радость'], joints: { spine: { x: 18 }, head: { x: -18 }, rightUpperArm: { x: -55, y: -32 }, rightLowerArm: { x: -95 }, leftUpperArm: { z: 32 } } },
  { nameRu: 'Глубокое разочарование (поникшие плечи)', nameEn: 'Dejected Slump', category: 'emotion-reaction', tags: ['грусть', 'усталость'], joints: { spine: { x: 20 }, neck: { x: 25 }, head: { x: 28 }, leftShoulder: { z: -15 }, rightShoulder: { z: 15 } } },
  { nameRu: 'Подозрительный прищур (наклон)', nameEn: 'Suspicious Lean', category: 'emotion-reaction', tags: ['подозрение', 'детектив'], joints: { spine: { x: 15 }, head: { x: -10, z: -12, y: 15 }, rightUpperArm: { x: -25, y: -25 }, rightLowerArm: { x: -85 } } },
  { nameRu: 'Падение на колени в горе', nameEn: 'Knees Collapse Grief', category: 'emotion-reaction', tags: ['драма', 'горе'], joints: { spine: { x: 32 }, head: { x: 25 }, leftThigh: { x: 5, z: 8 }, leftShin: { x: 112 }, rightThigh: { x: 5, z: -8 }, rightShin: { x: 112 }, leftUpperArm: { x: -45, z: 25 }, rightUpperArm: { x: -45, z: -25 } } },
  { nameRu: 'Смущённо почесать затылок', nameEn: 'Bashful Head Scratch', category: 'emotion-reaction', tags: ['смущение', 'дружелюбие'], joints: { head: { z: 10, y: -15 }, rightUpperArm: { x: -128, z: -38 }, rightLowerArm: { x: -128 }, leftUpperArm: { z: 10 } } },
  { nameRu: 'Облегчённый вздох (рука на лбу)', nameEn: 'Relieved Brow Wipe', category: 'emotion-reaction', tags: ['облегчение', 'эмоция'], joints: { chest: { x: -6 }, head: { x: -8 }, rightUpperArm: { x: -115, y: -15 }, rightLowerArm: { x: -115 } } },
  { nameRu: 'Потеря равновесия (споткнулся)', nameEn: 'Stumble Balance', category: 'emotion-reaction', tags: ['комедия', 'падение'], joints: { pelvis: { x: 18, z: 12 }, spine: { x: -15 }, leftThigh: { x: -55 }, leftShin: { x: 65 }, leftUpperArm: { x: -75, z: 65 }, rightUpperArm: { x: 25, z: -65 } } },
  { nameRu: 'Вдохновение / Эврика!', nameEn: 'Eureka Snap', category: 'emotion-reaction', tags: ['идея', 'эмоция'], joints: { chest: { x: -8 }, head: { x: -12 }, rightUpperArm: { x: -125, z: -18 }, rightLowerArm: { x: -25 }, leftUpperArm: { x: -25, z: 20 } } },
  { nameRu: 'Скука (подпереть щёку)', nameEn: 'Bored Cheek Rest', category: 'emotion-reaction', tags: ['скука', 'сидеть'], joints: { head: { z: 16 }, leftThigh: { x: -88 }, leftShin: { x: 88 }, rightThigh: { x: -88 }, rightShin: { x: 88 }, rightUpperArm: { x: -78, z: -22 }, rightLowerArm: { x: -122 } } },

  // Object Interaction (12)
  { nameRu: 'Держать фонарик впереди', nameEn: 'Hold Flashlight', category: 'object-interaction', tags: ['предмет', 'детектив'], joints: { spine: { x: 10 }, rightUpperArm: { x: -75 }, rightLowerArm: { x: -45 }, rightFingers: { x: -75 } } },
  { nameRu: 'Читать книгу или документ', nameEn: 'Read Book', category: 'object-interaction', tags: ['предмет', 'книга'], joints: { head: { x: 22 }, leftUpperArm: { x: -58, y: 18 }, leftLowerArm: { x: -72 }, rightUpperArm: { x: -58, y: -18 }, rightLowerArm: { x: -72 } } },
  { nameRu: 'Пить из чашки / кружки', nameEn: 'Drink from Cup', category: 'object-interaction', tags: ['предмет', 'кафе'], joints: { head: { x: -5 }, rightUpperArm: { x: -75, y: -25 }, rightLowerArm: { x: -118 }, rightFingers: { x: -65 } } },
  { nameRu: 'Печатать на клавиатуре', nameEn: 'Typing on Keyboard', category: 'object-interaction', tags: ['предмет', 'офис', 'компьютер'], joints: { spine: { x: 12 }, head: { x: 15 }, leftThigh: { x: -88 }, leftShin: { x: 88 }, rightThigh: { x: -88 }, rightShin: { x: 88 }, leftUpperArm: { x: -45 }, leftLowerArm: { x: -75 }, rightUpperArm: { x: -45 }, rightLowerArm: { x: -75 } } },
  { nameRu: 'Открывать дверь (рука на ручке)', nameEn: 'Open Door Handle', category: 'object-interaction', tags: ['предмет', 'дверь'], joints: { leftThigh: { x: -18 }, rightUpperArm: { x: -72, z: -12 }, rightLowerArm: { x: -28 }, rightFingers: { x: -70 } } },
  { nameRu: 'Смотреть на наручные часы', nameEn: 'Check Wristwatch', category: 'object-interaction', tags: ['время', 'ожидание'], joints: { head: { x: 22, y: 18 }, leftUpperArm: { x: -62, y: 28 }, leftLowerArm: { x: -115 } } },
  { nameRu: 'Поднимать тяжёлый ящик', nameEn: 'Lift Heavy Box', category: 'object-interaction', tags: ['предмет', 'груз'], joints: { spine: { x: 15 }, leftThigh: { x: -45 }, leftShin: { x: 52 }, rightThigh: { x: -45 }, rightShin: { x: 52 }, leftUpperArm: { x: -62, y: 15 }, leftLowerArm: { x: -55 }, rightUpperArm: { x: -62, y: -15 }, rightLowerArm: { x: -55 } } },
  { nameRu: 'Фотографировать камерой', nameEn: 'Hold Camera Photo', category: 'object-interaction', tags: ['предмет', 'камера'], joints: { head: { x: 5 }, leftUpperArm: { x: -88, y: 24 }, leftLowerArm: { x: -115 }, rightUpperArm: { x: -88, y: -24 }, rightLowerArm: { x: -115 } } },
  { nameRu: 'Нести зонт над головой', nameEn: 'Hold Umbrella', category: 'object-interaction', tags: ['предмет', 'дождь'], joints: { rightUpperArm: { x: -78, z: -18 }, rightLowerArm: { x: -95 }, rightFingers: { x: -80 } } },
  { nameRu: 'Писать в блокноте', nameEn: 'Write in Notebook', category: 'object-interaction', tags: ['предмет', 'журналист'], joints: { head: { x: 24 }, leftUpperArm: { x: -52, y: 24 }, leftLowerArm: { x: -85 }, rightUpperArm: { x: -58, y: -20 }, rightLowerArm: { x: -92 } } },
  { nameRu: 'Протянуть конверт / карту', nameEn: 'Hand Over Document', category: 'object-interaction', tags: ['предмет', 'обмен'], joints: { rightUpperArm: { x: -78 }, rightLowerArm: { x: -22 }, rightFingers: { x: -40 } } },
  { nameRu: 'Надеть наушники / поправить очки', nameEn: 'Adjust Glasses', category: 'object-interaction', tags: ['жест', 'аксессуар'], joints: { head: { x: 5 }, rightUpperArm: { x: -98, y: -18 }, rightLowerArm: { x: -125 } } },

  // Paired Poses (6)
  { nameRu: 'Объятия (ведущая поза)', nameEn: 'Hug Pose A', category: 'paired', tags: ['обнимать', 'пара'], joints: { spine: { x: 12 }, head: { z: 12 }, leftUpperArm: { x: -68, y: 35, z: 25 }, leftLowerArm: { x: -75 }, rightUpperArm: { x: -68, y: -35, z: -25 }, rightLowerArm: { x: -75 } } },
  { nameRu: 'Рукопожатие (правая рука)', nameEn: 'Handshake', category: 'paired', tags: ['приветствие', 'пара'], joints: { chest: { y: -12 }, rightUpperArm: { x: -62 }, rightLowerArm: { x: -25 }, rightFingers: { x: -55 } } },
  { nameRu: 'Поддержка раненого под плечо', nameEn: 'Shoulder Support', category: 'paired', tags: ['помощь', 'пара'], joints: { spine: { z: -10 }, leftUpperArm: { x: -55, z: 68 }, leftLowerArm: { x: -45 } } },
  { nameRu: 'Противостояние лицом к лицу', nameEn: 'Face-off Standoff', category: 'paired', tags: ['конфликт', 'пара'], joints: { spine: { x: 15 }, head: { x: -10 }, leftThigh: { x: -20 }, rightThigh: { x: 20 }, leftUpperArm: { z: 15 }, rightUpperArm: { z: -15 } } },
  { nameRu: 'Спина к спине (напарники)', nameEn: 'Back to Back Partners', category: 'paired', tags: ['напарники', 'пара'], joints: { chest: { x: -5 }, head: { y: -25 }, leftUpperArm: { x: -42, z: 18 }, leftLowerArm: { x: -95 }, rightUpperArm: { x: -42, z: -18 }, rightLowerArm: { x: -95 } } },
  { nameRu: 'Удар «дай пять»', nameEn: 'High Five', category: 'paired', tags: ['радость', 'пара'], joints: { chest: { x: -6 }, rightUpperArm: { x: -125, z: -25 }, rightLowerArm: { x: -35 } } },

  // Resting & Lying (6)
  { nameRu: 'Лёжа на спине (отдых / ранение)', nameEn: 'Lying on Back', category: 'resting-lying', tags: ['лежать', 'отдых'], joints: { pelvis: { x: -90 }, spine: { x: 5 }, leftThigh: { x: -8, z: 8 }, rightThigh: { x: -12, z: -8 }, rightShin: { x: 25 }, leftUpperArm: { z: 32 }, rightUpperArm: { z: -32 } } },
  { nameRu: 'Лёжа на боку (подперев голову)', nameEn: 'Lying on Side', category: 'resting-lying', tags: ['лежать', 'диван'], joints: { pelvis: { z: 88 }, leftThigh: { x: -25 }, leftShin: { x: 45 }, rightUpperArm: { x: -85, z: -35 }, rightLowerArm: { x: -115 } } },
  { nameRu: 'Лёжа на животе (снайпер / наблюдение)', nameEn: 'Prone Observation', category: 'resting-lying', tags: ['лежать', 'наблюдение'], joints: { pelvis: { x: 88 }, spine: { x: -25 }, head: { x: -35 }, leftUpperArm: { x: -85, z: 15 }, leftLowerArm: { x: -95 }, rightUpperArm: { x: -85, z: -15 }, rightLowerArm: { x: -95 } } },
  { nameRu: 'Сон за столом (голова на руках)', nameEn: 'Asleep on Desk', category: 'resting-lying', tags: ['лежать', 'сон', 'сидеть'], joints: { spine: { x: 58 }, head: { x: 25, z: 35 }, leftThigh: { x: -88 }, leftShin: { x: 88 }, rightThigh: { x: -88 }, rightShin: { x: 88 }, leftUpperArm: { x: -88, y: 25 }, leftLowerArm: { x: -115 }, rightUpperArm: { x: -88, y: -25 }, rightLowerArm: { x: -115 } } },
  { nameRu: 'Полусидя у стены (ранен)', nameEn: 'Slumped Against Wall', category: 'resting-lying', tags: ['лежать', 'драма'], joints: { pelvis: { x: -22 }, spine: { x: 18 }, head: { x: 22, z: 14 }, leftThigh: { x: -65, z: 15 }, leftShin: { x: 45 }, rightThigh: { x: -75, z: -12 }, rightShin: { x: 82 } } },
  { nameRu: 'Парение / Невесомость', nameEn: 'Zero Gravity Float', category: 'resting-lying', tags: ['космос', 'фантастика'], joints: { pelvis: { x: -35, z: 18 }, spine: { x: -12 }, leftThigh: { x: -35 }, leftShin: { x: 55 }, rightThigh: { x: -15 }, rightShin: { x: 35 }, leftUpperArm: { x: -65, z: 55 }, rightUpperArm: { x: -45, z: -65 } } },

  // Dramatic & Cinematic (6)
  { nameRu: 'Драматичный жест плащом', nameEn: 'Dramatic Cape Sweep', category: 'dramatic', tags: ['драма', 'театральность'], joints: { chest: { y: 25 }, head: { y: -25 }, rightUpperArm: { x: -82, y: -45, z: -35 }, rightLowerArm: { x: -35 }, leftUpperArm: { x: 25, z: 25 } } },
  { nameRu: 'Преклонить колено (клятва)', nameEn: 'Noble Kneel', category: 'dramatic', tags: ['драма', 'клятва'], joints: { spine: { x: 20 }, head: { x: 22 }, leftThigh: { x: -88 }, leftShin: { x: 90 }, rightThigh: { x: 18 }, rightShin: { x: 92 }, rightUpperArm: { x: -55, y: -35 }, rightLowerArm: { x: -105 } } },
  { nameRu: 'Взгляд на далёкий горизонт', nameEn: 'Gaze at Horizon', category: 'dramatic', tags: ['драма', 'финал'], joints: { chest: { x: -8 }, head: { x: -12, y: 15 }, leftUpperArm: { x: 18, z: 12 }, rightUpperArm: { x: -22, z: -22 }, rightLowerArm: { x: -65 } } },
  { nameRu: 'Пристальный взгляд в камеру', nameEn: 'Fourth Wall Stare', category: 'dramatic', tags: ['крупный план', 'нуар'], joints: { spine: { x: 8 }, head: { x: 12, z: -6 }, leftUpperArm: { x: -35, y: 25 }, leftLowerArm: { x: -85 } } },
  { nameRu: 'Молитва / Просьба', nameEn: 'Pleading Hands', category: 'dramatic', tags: ['драма', 'просьба'], joints: { spine: { x: 12 }, head: { x: -14 }, leftUpperArm: { x: -65, y: 28 }, leftLowerArm: { x: -95 }, rightUpperArm: { x: -65, y: -28 }, rightLowerArm: { x: -95 } } },
  { nameRu: 'Силуэт в дверном проёме', nameEn: 'Doorway Silhouette', category: 'dramatic', tags: ['нуар', 'силуэт'], joints: { pelvis: { z: 8 }, leftThigh: { x: -12, z: 10 }, rightThigh: { x: 12, z: -10 }, rightUpperArm: { x: -115, z: -42 }, rightLowerArm: { x: -25 } } },
];

export const BUILTIN_POSES: PoseAsset[] = POSE_SEEDS.map((seed, index) => ({
  id: `pose_${String(index + 1).padStart(3, '0')}`,
  nameRu: seed.nameRu,
  nameEn: seed.nameEn,
  category: seed.category,
  tags: seed.tags,
  pose: createNeutralPose(seed.joints),
  license: 'CC0-1.0',
  provenance: 'Comic Director Built-in Pose Library',
}));
