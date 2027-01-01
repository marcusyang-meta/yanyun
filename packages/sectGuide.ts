type Rotation = Partial<Record<'greydust' | 'opener' | 'loop' | 'keyPoints' | 'innerSkills' | 'videoUrl', string | null>>;

// A video-only guide is useful. Blank fields are not a rotation.
export function hasRotation(rotation?: Rotation | null) {
  return !!rotation && [
    rotation.greydust, rotation.opener, rotation.loop,
    rotation.keyPoints, rotation.innerSkills, rotation.videoUrl,
  ].some(value => !!value?.trim());
}
