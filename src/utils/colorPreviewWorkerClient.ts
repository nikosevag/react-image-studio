import type { ColorAdjustmentOptions } from './colorAdjustments';
import { generateColorAdjustedSource } from './imageProcessing';

interface WorkerSuccessMessage {
  id: number;
  type: 'success';
  buffer: ArrayBuffer;
  mime: string;
  duration: number;
}

interface WorkerErrorMessage {
  id: number;
  type: 'error';
  message: string;
}

interface WorkerUnsupportedMessage {
  id: number;
  type: 'unsupported';
  reason: string;
}

type WorkerMessage =
  | WorkerSuccessMessage
  | WorkerErrorMessage
  | WorkerUnsupportedMessage;

interface PendingTask {
  resolve: (result: ColorPreviewResult) => void;
  reject: (error: Error) => void;
  signal?: AbortSignal;
}

export interface ColorPreviewResult {
  url: string;
  duration: number;
  revoke: () => void;
}

const supportsWorker =
  typeof window !== 'undefined' &&
  typeof Worker !== 'undefined' &&
  typeof OffscreenCanvas !== 'undefined' &&
  typeof createImageBitmap === 'function';

let workerInstance: Worker | undefined;
let unsupportedReason: string | undefined;
let nextTaskId = 1;
const pendingTasks = new Map<number, PendingTask>();

function getWorker() {
  if (!supportsWorker) {
    return undefined;
  }

  if (!workerInstance) {
    workerInstance = new Worker(
      new URL('../workers/colorPipelineWorker.ts', import.meta.url),
      {
        type: 'module',
      },
    );
    workerInstance.addEventListener('message', takeWorkerMessage);
    workerInstance.addEventListener('error', event => {
      console.error('Color preview worker failed:', event.message);
    });
  }

  return workerInstance;
}

function takeWorkerMessage(event: MessageEvent<WorkerMessage>) {
  const message = event.data;
  const task = pendingTasks.get(message.id);
  if (!task) {
    return;
  }
  pendingTasks.delete(message.id);

  if (task.signal?.aborted) {
    return;
  }

  if (message.type === 'unsupported') {
    unsupportedReason = message.reason;
    task.reject(new Error(message.reason));
    return;
  }

  if (message.type === 'error') {
    task.reject(new Error(message.message));
    return;
  }

  const blob = new Blob([message.buffer], { type: message.mime });
  const url = URL.createObjectURL(blob);
  const result: ColorPreviewResult = {
    url,
    duration: message.duration,
    revoke: () => URL.revokeObjectURL(url),
  };

  task.resolve(result);
}

export function requestColorPreview(
  imageSrc: string,
  adjustments: ColorAdjustmentOptions,
  signal?: AbortSignal,
): Promise<ColorPreviewResult> {
  if (signal?.aborted) {
    return Promise.reject(
      new DOMException('color preview request was aborted', 'AbortError'),
    );
  }

  const worker = getWorker();

  if (!worker || unsupportedReason) {
    return fallbackToMainThread(imageSrc, adjustments);
  }

  return new Promise<ColorPreviewResult>((resolve, reject) => {
    const id = nextTaskId++;
    const task: PendingTask = { resolve, reject, signal };

    pendingTasks.set(id, task);

    if (signal) {
      const abortHandler = () => {
        if (pendingTasks.delete(id)) {
          worker.postMessage({ id, type: 'cancel' });
          reject(
            new DOMException('color preview request was aborted', 'AbortError'),
          );
        }
        signal.removeEventListener('abort', abortHandler);
      };

      if (signal.aborted) {
        abortHandler();
        return;
      }

      signal.addEventListener('abort', abortHandler);
    }

    worker.postMessage({
      id,
      type: 'process',
      imageSrc,
      adjustments,
    });
  }).catch(error => {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }

    // If worker failed once, remember and fall back.
    unsupportedReason = unsupportedReason ?? getErrorMessage(error);
    return fallbackToMainThread(imageSrc, adjustments);
  });
}

async function fallbackToMainThread(
  imageSrc: string,
  adjustments: ColorAdjustmentOptions,
): Promise<ColorPreviewResult> {
  const start = performance.now();
  const url = await generateColorAdjustedSource(imageSrc, adjustments);
  const duration = performance.now() - start;
  return {
    url,
    duration,
    revoke: () => {
      /* no-op for data URLs */
    },
  };
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}
