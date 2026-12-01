export const beatSeconds = 0.5;
export const chapterSeconds = 8 * beatSeconds;
export const cutHandleFrames = (fps: number) => Math.round((6 / 30) * fps);

export const beatFrame = (
  beatIndex: number,
  fps: number,
  startsOnBeat = false,
) => {
  const cutHandle = startsOnBeat ? 0 : cutHandleFrames(fps);
  return cutHandle + beatIndex * beatSeconds * fps;
};

export const sceneBeat = (
  frame: number,
  fps: number,
  startsOnBeat = false,
) => {
  const cutHandle = startsOnBeat ? 0 : cutHandleFrames(fps);
  return (frame - cutHandle) / (fps * beatSeconds);
};

export const beatPulse = (
  frame: number,
  fps: number,
  startsOnBeat = false,
) => {
  const beatPosition = sceneBeat(frame, fps, startsOnBeat);
  return Math.exp(-4.6 * (beatPosition - Math.floor(beatPosition)));
};

export const kickPulse = (
  frame: number,
  fps: number,
  startsOnBeat = false,
) => {
  const pairPosition = sceneBeat(frame, fps, startsOnBeat) / 2;
  return Math.exp(-5.4 * (pairPosition - Math.floor(pairPosition)));
};

export const barPulse = (
  frame: number,
  fps: number,
  startsOnBeat = false,
) => {
  const barPosition = sceneBeat(frame, fps, startsOnBeat) / 4;
  return Math.exp(-5.8 * (barPosition - Math.floor(barPosition)));
};

export const closingMusicEnergy = (frame: number, fps: number) => {
  const beat = sceneBeat(frame, fps, false);
  if (beat <= 4) {
    return 1;
  }
  if (beat >= 7) {
    return 0;
  }
  const t = (beat - 4) / 3;
  return (1 - t) * (1 - t);
};
