import {
  applyColorPipelineToContext,
  type ColorAdjustmentOptions,
} from '../utils/colorAdjustments';

interface WorkerProcessRequest {
  id: number;
  type: 'process';
  imageSrc: string;
  adjustments: ColorAdjustmentOptions;
}

interface WorkerCancelRequest {
  id: number;
  type: 'cancel';
}

type WorkerRequest = WorkerProcessRequest | WorkerCancelRequest;

interface WorkerSuccessResponse {
  id: number;
  type: 'success';
  buffer: ArrayBuffer;
  mime: string;
  duration: number;
}

interface WorkerErrorResponse {
  id: number;
  type: 'error';
  message: string;
}

interface WorkerUnsupportedResponse {
  id: number;
  type: 'unsupported';
  reason: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const scope: any = self;
const cancelledRequests = new Set<number>();

const supportsOffscreen =
  typeof OffscreenCanvas !== 'undefined' &&
  typeof createImageBitmap === 'function';

scope.addEventListener(
  'message',
  async (event: MessageEvent<WorkerRequest>) => {
    const request = event.data;

    if (request.type === 'cancel') {
      cancelledRequests.add(request.id);
      return;
    }

    if (!supportsOffscreen) {
      const response: WorkerUnsupportedResponse = {
        id: request.id,
        type: 'unsupported',
        reason: 'OffscreenCanvas is not available.',
      };

      scope.postMessage(response);
      return;
    }

    if (cancelledRequests.has(request.id)) {
      cancelledRequests.delete(request.id);
      return;
    }

    const startTime = performance.now();

    try {
      const response = await fetch(request.imageSrc);
      const blob = await response.blob();

      if (cancelledRequests.has(request.id)) {
        cancelledRequests.delete(request.id);
        return;
      }

      const bitmap = await createImageBitmap(blob);

      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d');

      if (!context) {
        bitmap.close();
        throw new Error('Unable to acquire 2D context.');
      }

      context.drawImage(bitmap, 0, 0);
      bitmap.close();

      if (cancelledRequests.has(request.id)) {
        cancelledRequests.delete(request.id);
        return;
      }

      applyColorPipelineToContext(
        context,
        canvas.width,
        canvas.height,
        request.adjustments,
      );

      const outputBlob = await canvas.convertToBlob({ type: 'image/png' });

      const buffer = await outputBlob.arrayBuffer();
      const duration = performance.now() - startTime;

      if (cancelledRequests.has(request.id)) {
        cancelledRequests.delete(request.id);
        return;
      }

      const success: WorkerSuccessResponse = {
        id: request.id,
        type: 'success',
        buffer,
        mime: outputBlob.type,
        duration,
      };

      scope.postMessage(success, [success.buffer]);
    } catch (error) {
      if (cancelledRequests.has(request.id)) {
        cancelledRequests.delete(request.id);
        return;
      }

      const message =
        error instanceof Error ? error.message : 'Unknown worker error.';
      const failure: WorkerErrorResponse = {
        id: request.id,
        type: 'error',
        message,
      };
      scope.postMessage(failure);
    }
  },
);
