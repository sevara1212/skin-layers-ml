import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

let cached: Promise<FaceLandmarker> | null = null;

/**
 * The wasm runtime and the face_landmarker.task model are vendored into
 * public/mediapipe so the app works fully offline.
 */
export function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (!cached) {
    cached = (async () => {
      const fileset = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
      const create = (delegate: 'GPU' | 'CPU') =>
        FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: '/mediapipe/face_landmarker.task',
            delegate,
          },
          runningMode: 'IMAGE',
          numFaces: 1,
        });
      try {
        return await create('GPU');
      } catch {
        return await create('CPU');
      }
    })();
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}

export async function detectFaceLandmarks(
  img: HTMLImageElement,
): Promise<{ x: number; y: number }[] | null> {
  const landmarker = await getFaceLandmarker();
  const result = landmarker.detect(img);
  return result.faceLandmarks?.[0] ?? null;
}
