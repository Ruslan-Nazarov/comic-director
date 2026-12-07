import type { JointId, SkeletonPose, Vec3 } from '../core/types';

export const JOINT_IDS: JointId[] = [
  'pelvis',
  'spine',
  'chest',
  'neck',
  'head',
  'leftShoulder',
  'leftUpperArm',
  'leftLowerArm',
  'leftHand',
  'leftFingers',
  'rightShoulder',
  'rightUpperArm',
  'rightLowerArm',
  'rightHand',
  'rightFingers',
  'leftThigh',
  'leftShin',
  'leftFoot',
  'rightThigh',
  'rightShin',
  'rightFoot',
];

export interface JointConstraint {
  min: Vec3;
  max: Vec3;
  labelRu: string;
  labelEn: string;
}

export const JOINT_CONSTRAINTS: Record<JointId, JointConstraint> = {
  pelvis: { min: { x: -45, y: -180, z: -45 }, max: { x: 45, y: 180, z: 45 }, labelRu: 'Таз', labelEn: 'Pelvis' },
  spine: { min: { x: -40, y: -45, z: -35 }, max: { x: 60, y: 45, z: 35 }, labelRu: 'Поясница', labelEn: 'Spine' },
  chest: { min: { x: -30, y: -45, z: -30 }, max: { x: 45, y: 45, z: 30 }, labelRu: 'Грудь', labelEn: 'Chest' },
  neck: { min: { x: -40, y: -60, z: -35 }, max: { x: 45, y: 60, z: 35 }, labelRu: 'Шея', labelEn: 'Neck' },
  head: { min: { x: -45, y: -75, z: -40 }, max: { x: 45, y: 75, z: 40 }, labelRu: 'Голова', labelEn: 'Head' },
  leftShoulder: { min: { x: -30, y: -30, z: -35 }, max: { x: 30, y: 30, z: 45 }, labelRu: 'Левое плечо', labelEn: 'Left Shoulder' },
  leftUpperArm: { min: { x: -165, y: -90, z: -165 }, max: { x: 110, y: 90, z: 95 }, labelRu: 'Левое предплечье (верх)', labelEn: 'Left Upper Arm' },
  leftLowerArm: { min: { x: -150, y: -45, z: -25 }, max: { x: 10, y: 45, z: 25 }, labelRu: 'Левый локоть', labelEn: 'Left Elbow' },
  leftHand: { min: { x: -75, y: -45, z: -45 }, max: { x: 75, y: 45, z: 45 }, labelRu: 'Левая кисть', labelEn: 'Left Hand' },
  leftFingers: { min: { x: -95, y: -15, z: -15 }, max: { x: 25, y: 15, z: 15 }, labelRu: 'Левые пальцы', labelEn: 'Left Fingers' },
  rightShoulder: { min: { x: -30, y: -30, z: -45 }, max: { x: 30, y: 30, z: 35 }, labelRu: 'Правое плечо', labelEn: 'Right Shoulder' },
  rightUpperArm: { min: { x: -165, y: -90, z: -95 }, max: { x: 110, y: 90, z: 165 }, labelRu: 'Правое предплечье (верх)', labelEn: 'Right Upper Arm' },
  rightLowerArm: { min: { x: -150, y: -45, z: -25 }, max: { x: 10, y: 45, z: 25 }, labelRu: 'Правый локоть', labelEn: 'Right Elbow' },
  rightHand: { min: { x: -75, y: -45, z: -45 }, max: { x: 75, y: 45, z: 45 }, labelRu: 'Правая кисть', labelEn: 'Right Hand' },
  rightFingers: { min: { x: -95, y: -15, z: -15 }, max: { x: 25, y: 15, z: 15 }, labelRu: 'Правые пальцы', labelEn: 'Right Fingers' },
  leftThigh: { min: { x: -125, y: -55, z: -60 }, max: { x: 65, y: 55, z: 35 }, labelRu: 'Левое бедро', labelEn: 'Left Thigh' },
  leftShin: { min: { x: -5, y: -15, z: -10 }, max: { x: 145, y: 15, z: 10 }, labelRu: 'Левое колено', labelEn: 'Left Knee' },
  leftFoot: { min: { x: -50, y: -35, z: -30 }, max: { x: 55, y: 35, z: 30 }, labelRu: 'Левая стопа', labelEn: 'Left Foot' },
  rightThigh: { min: { x: -125, y: -55, z: -35 }, max: { x: 65, y: 55, z: 60 }, labelRu: 'Правое бедро', labelEn: 'Right Thigh' },
  rightShin: { min: { x: -5, y: -15, z: -10 }, max: { x: 145, y: 15, z: 10 }, labelRu: 'Правое колено', labelEn: 'Right Knee' },
  rightFoot: { min: { x: -50, y: -35, z: -30 }, max: { x: 55, y: 35, z: 30 }, labelRu: 'Правая стопа', labelEn: 'Right Foot' },
};

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function clampJointRotation(joint: JointId, rot: Vec3): Vec3 {
  const c = JOINT_CONSTRAINTS[joint];
  return {
    x: clamp(rot.x, c.min.x, c.max.x),
    y: clamp(rot.y, c.min.y, c.max.y),
    z: clamp(rot.z, c.min.z, c.max.z),
  };
}

export function createNeutralPose(overrides: Partial<Record<JointId, Partial<Vec3>>> = {}): SkeletonPose {
  const pose: Partial<SkeletonPose> = {};
  for (const id of JOINT_IDS) {
    const o = overrides[id] ?? {};
    pose[id] = clampJointRotation(id, {
      x: o.x ?? 0,
      y: o.y ?? 0,
      z: o.z ?? 0,
    });
  }
  return pose as SkeletonPose;
}

export function clonePose(pose: SkeletonPose): SkeletonPose {
  const result: Partial<SkeletonPose> = {};
  for (const id of JOINT_IDS) {
    const v = pose[id] ?? { x: 0, y: 0, z: 0 };
    result[id] = { x: v.x, y: v.y, z: v.z };
  }
  return result as SkeletonPose;
}

export function blendPoses(poseA: SkeletonPose, poseB: SkeletonPose, alpha: number): SkeletonPose {
  const t = clamp(alpha, 0, 1);
  const result: Partial<SkeletonPose> = {};
  for (const id of JOINT_IDS) {
    const a = poseA[id] ?? { x: 0, y: 0, z: 0 };
    const b = poseB[id] ?? { x: 0, y: 0, z: 0 };
    result[id] = clampJointRotation(id, {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
    });
  }
  return result as SkeletonPose;
}

const MIRROR_PAIRS: Array<[JointId, JointId]> = [
  ['leftShoulder', 'rightShoulder'],
  ['leftUpperArm', 'rightUpperArm'],
  ['leftLowerArm', 'rightLowerArm'],
  ['leftHand', 'rightHand'],
  ['leftFingers', 'rightFingers'],
  ['leftThigh', 'rightThigh'],
  ['leftShin', 'rightShin'],
  ['leftFoot', 'rightFoot'],
];

export function mirrorPose(pose: SkeletonPose): SkeletonPose {
  const next = clonePose(pose);
  for (const center of ['pelvis', 'spine', 'chest', 'neck', 'head'] as JointId[]) {
    next[center] = clampJointRotation(center, {
      x: pose[center].x,
      y: -pose[center].y,
      z: -pose[center].z,
    });
  }
  for (const [left, right] of MIRROR_PAIRS) {
    const l = pose[left];
    const r = pose[right];
    next[left] = clampJointRotation(left, { x: r.x, y: -r.y, z: -r.z });
    next[right] = clampJointRotation(right, { x: l.x, y: -l.y, z: -l.z });
  }
  return next;
}

/**
 * Analytic two-bone IK solver for arms and legs.
 * Returns upper and lower joint Euler angles (degrees) to reach `target` from `root`.
 */
export function solveTwoBoneIK(
  root: Vec3,
  target: Vec3,
  upperLen: number,
  lowerLen: number,
  bendSign: 1 | -1 = 1
): { upperAngle: Vec3; lowerAngle: Vec3; reachable: boolean } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const dz = target.z - root.z;
  const rawDist = Math.hypot(dx, dy, dz);
  const maxDist = Math.max(0.001, upperLen + lowerLen - 0.005);
  const minDist = Math.max(0.01, Math.abs(upperLen - lowerLen) + 0.005);
  const reachable = rawDist <= maxDist && rawDist >= minDist;
  const d = clamp(rawDist, minDist, maxDist);

  // Law of cosines for elbow/knee bend angle
  const cosLower = clamp(
    (upperLen * upperLen + lowerLen * lowerLen - d * d) / (2 * upperLen * lowerLen),
    -1,
    1
  );
  const interiorLowerRad = Math.acos(cosLower);
  const bendDeg = (Math.PI - interiorLowerRad) * (180 / Math.PI);

  // Pitch angle of upper bone towards target
  const cosUpperOffset = clamp(
    (upperLen * upperLen + d * d - lowerLen * lowerLen) / (2 * upperLen * d),
    -1,
    1
  );
  const upperOffsetDeg = Math.acos(cosUpperOffset) * (180 / Math.PI);

  const horizDist = Math.hypot(dx, dz);
  const targetPitchDeg = Math.atan2(dy, Math.max(0.0001, horizDist)) * (180 / Math.PI);
  const targetYawDeg = Math.atan2(dx, dz) * (180 / Math.PI);

  // Downward rest is -90 deg pitch; adjust relative to character downward arm/leg vector
  const upperPitch = clamp(-(targetPitchDeg + 90) + bendSign * upperOffsetDeg, -160, 120);
  const lowerBend = bendSign === -1 ? -bendDeg : bendDeg;

  return {
    upperAngle: {
      x: Number(upperPitch.toFixed(2)),
      y: Number(clamp(targetYawDeg, -85, 85).toFixed(2)),
      z: Number(clamp((dx / Math.max(0.1, d)) * 35, -75, 75).toFixed(2)),
    },
    lowerAngle: {
      x: Number(clamp(lowerBend, -150, 145).toFixed(2)),
      y: 0,
      z: 0,
    },
    reachable,
  };
}

export function applyArmIKToPose(
  pose: SkeletonPose,
  side: 'left' | 'right',
  shoulderPos: Vec3,
  handTarget: Vec3,
  armLengthScale = 1
): SkeletonPose {
  const next = clonePose(pose);
  const upperLen = 0.3 * armLengthScale;
  const lowerLen = 0.28 * armLengthScale;
  const solved = solveTwoBoneIK(shoulderPos, handTarget, upperLen, lowerLen, -1);

  if (side === 'left') {
    next.leftUpperArm = clampJointRotation('leftUpperArm', solved.upperAngle);
    next.leftLowerArm = clampJointRotation('leftLowerArm', solved.lowerAngle);
  } else {
    next.rightUpperArm = clampJointRotation('rightUpperArm', solved.upperAngle);
    next.rightLowerArm = clampJointRotation('rightLowerArm', solved.lowerAngle);
  }
  return next;
}

export function computeFootGroundCompensationY(
  pose: SkeletonPose,
  legLengthScale = 1
): number {
  const thighLen = 0.42 * legLengthScale;
  const shinLen = 0.42 * legLengthScale;
  const lThighRad = (pose.leftThigh.x * Math.PI) / 180;
  const lKneeRad = ((pose.leftThigh.x + pose.leftShin.x) * Math.PI) / 180;
  const rThighRad = (pose.rightThigh.x * Math.PI) / 180;
  const rKneeRad = ((pose.rightThigh.x + pose.rightShin.x) * Math.PI) / 180;

  const leftDrop = thighLen * Math.cos(lThighRad) + shinLen * Math.cos(lKneeRad);
  const rightDrop = thighLen * Math.cos(rThighRad) + shinLen * Math.cos(rKneeRad);
  const maxLegVertical = Math.max(leftDrop, rightDrop, 0.2);
  const standingFullLeg = thighLen + shinLen;
  return Number((maxLegVertical - standingFullLeg).toFixed(3));
}

export function applyLookAtToPose(
  pose: SkeletonPose,
  headPos: Vec3,
  targetPos: Vec3,
  characterYawDeg = 0
): SkeletonPose {
  const next = clonePose(pose);
  const dx = targetPos.x - headPos.x;
  const dy = targetPos.y - headPos.y;
  const dz = targetPos.z - headPos.z;
  const horiz = Math.max(0.01, Math.hypot(dx, dz));
  let yawDeg = Math.atan2(dx, dz) * (180 / Math.PI) - characterYawDeg;
  while (yawDeg > 180) yawDeg -= 360;
  while (yawDeg < -180) yawDeg += 360;
  const pitchDeg = -Math.atan2(dy, horiz) * (180 / Math.PI);

  next.neck = clampJointRotation('neck', {
    x: pitchDeg * 0.35,
    y: yawDeg * 0.35,
    z: 0,
  });
  next.head = clampJointRotation('head', {
    x: pitchDeg * 0.65,
    y: yawDeg * 0.65,
    z: 0,
  });
  return next;
}
