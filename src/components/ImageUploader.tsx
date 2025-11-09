import { type ChangeEvent, type DragEvent, useCallback, useState } from 'react';
import { useEditorStore } from '../store/editorStore';

const MAX_FILE_SIZE = 15 * 1024 * 1024;

export function ImageUploader() {
  const setImageSrc = useEditorStore(state => state.setImageSrc);
  const reset = useEditorStore(state => state.reset);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string>();

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) {
        return;
      }

      const file = files[0];

      if (!file.type.startsWith('image/')) {
        setError('Please select a valid image file.');
        return;
      }

      if (file.size > MAX_FILE_SIZE) {
        setError('Image is too large. Please choose a file under 15MB.');
        return;
      }

      setError(undefined);

      try {
        const dataUrl = await readFile(file);
        reset();
        setImageSrc(dataUrl);
      } catch {
        setError('Something went wrong while reading the file.');
      }
    },
    [reset, setImageSrc],
  );

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFiles(event.target.files);
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    handleFiles(event.dataTransfer.files);
  };

  const onDragOver = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  return (
    <div className="uploader">
      <label
        htmlFor="image-input"
        className={`dropzone ${isDragging ? 'dragging' : ''}`}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
      >
        <input
          id="image-input"
          type="file"
          accept="image/*"
          onChange={onChange}
          className="sr-only"
        />
        <svg
          aria-hidden="true"
          focusable="false"
          width="56"
          height="56"
          viewBox="0 0 24 24"
          className="dropzone-icon"
        >
          <path
            fill="currentColor"
            d="M5 19h14a1 1 0 0 0 1-1v-6a1 1 0 1 1 2 0v6a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-6a1 1 0 1 1 2 0v6a1 1 0 0 0 1 1Zm7-15a1 1 0 0 1 1 1v7.59l2.3-2.3a1 1 0 0 1 1.4 1.42l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 1.4-1.42L11 12.58V5a1 1 0 0 1 1-1Z"
          />
        </svg>
        <p className="dropzone-title">Upload an image</p>
        <p className="dropzone-subtitle">
          Drag &amp; drop or <span className="dropzone-cta">browse</span>
        </p>
        <p className="dropzone-hint">
          Max size 15MB. JPG, PNG, or WEBP work best.
        </p>
      </label>
      {error ? <p className="error-message">{error}</p> : null}
    </div>
  );
}

function readFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(reader.result as string));
    reader.addEventListener('error', () => reject(reader.error));
    reader.readAsDataURL(file);
  });
}
