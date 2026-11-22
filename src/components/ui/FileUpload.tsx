'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React, { useState, useRef, useCallback } from 'react';
import {
  Upload,
  Image as ImageIcon,
  FileText,
  X,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';

export interface OptimizationOptions {
  maxDimension?: number;
  quality?: number;
}

/**
 * Downscale an image File or Blob to max dimensions (default: 1200px) and quality (default: 0.82)
 * using HTML5 Canvas. Non-image files (e.g., application/pdf) pass through standard FileReader.readAsDataURL.
 */
export async function fileToOptimizedDataUrl(
  file: File,
  options: OptimizationOptions = {}
): Promise<string> {
  const { maxDimension = 1200, quality = 0.82 } = options;

  // 1. Non-image files bypass canvas downscaling
  if (!file.type.startsWith('image/')) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Failed to read document file'));
      reader.readAsDataURL(file);
    });
  }

  // 2. Process image through in-memory HTML5 Canvas
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let { naturalWidth: width, naturalHeight: height } = img;

      // Calculate constrained dimensions preserving aspect ratio
      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      // Create offscreen canvas
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        const fallbackReader = new FileReader();
        fallbackReader.onload = () => resolve(fallbackReader.result as string);
        fallbackReader.onerror = () => reject(new Error('Canvas context unavailable'));
        fallbackReader.readAsDataURL(file);
        return;
      }

      const isPng = file.type === 'image/png';
      const targetMime = isPng ? 'image/webp' : 'image/jpeg';

      if (targetMime === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
      }

      ctx.drawImage(img, 0, 0, width, height);

      try {
        const dataUrl = canvas.toDataURL(targetMime, quality);
        resolve(dataUrl);
      } catch {
        resolve(canvas.toDataURL());
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Invalid or corrupted image file'));
    };

    img.src = objectUrl;
  });
}

export interface FileUploadProps {
  // Required per PROJECT.md interface contract
  onFileSelect: (dataUrl: string, file: File) => void;
  value?: string;
  fileName?: string;
  onChange?: (dataUrl: string, file: File) => void;
  onRemove?: () => void;
  accept?: string;
  maxSizeMB?: number;
  maxDimension?: number;
  quality?: number;
  label?: string;
  helperText?: string;
  error?: string;
  aspect?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Universal Client-Side FileUpload Component
 * Features:
 * - Drag-and-drop target zone
 * - Click-to-browse via native file input
 * - Automatic HTML5 Canvas image downscaling (1200px max, 0.82 quality)
 * - Safe PDF document handling
 * - Clean preview, replace, and removal workflow
 */
export const FileUpload: React.FC<FileUploadProps> = ({
  onFileSelect,
  value,
  fileName,
  onChange,
  onRemove,
  accept = 'image/jpeg,image/png,image/webp,application/pdf',
  maxSizeMB = 5,
  maxDimension = 1200,
  quality = 0.82,
  label,
  helperText,
  error: externalError,
  aspect = 'auto',
  disabled = false,
  className = '',
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [internalError, setInternalError] = useState<string | null>(null);
  const [currentFileName, setCurrentFileName] = useState<string | null>(fileName || null);
  const inputRef = useRef<HTMLInputElement>(null);

  const error = externalError || internalError;

  const processFile = useCallback(
    async (file: File) => {
      setInternalError(null);

      // Validate file size limit
      const maxBytes = maxSizeMB * 1024 * 1024;
      if (file.size > maxBytes) {
        setInternalError(
          `File size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds ${maxSizeMB}MB limit.`
        );
        return;
      }

      // Validate MIME type against accept list
      if (accept && accept !== '*') {
        const acceptedTypes = accept.split(',').map((t) => t.trim().toLowerCase());
        const fileType = file.type.toLowerCase();
        const fileExt = `.${file.name.split('.').pop()?.toLowerCase()}`;
        const isMimeMatch = acceptedTypes.some((type) => {
          if (type.startsWith('.')) return type === fileExt;
          if (type.endsWith('/*')) return fileType.startsWith(type.replace('/*', ''));
          return type === fileType;
        });

        if (!isMimeMatch) {
          setInternalError(`Unsupported format. Please upload: ${accept.replace(/,/g, ', ')}.`);
          return;
        }
      }

      setIsProcessing(true);

      try {
        const optimizedDataUrl = await fileToOptimizedDataUrl(file, {
          maxDimension,
          quality,
        });

        setCurrentFileName(file.name);
        onFileSelect(optimizedDataUrl, file);
        if (onChange) onChange(optimizedDataUrl, file);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to process file';
        setInternalError(message);
      } finally {
        setIsProcessing(false);
      }
    },
    [accept, maxDimension, maxSizeMB, quality, onFileSelect, onChange]
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled || isProcessing) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentFileName(null);
    if (inputRef.current) inputRef.current.value = '';
    if (onRemove) onRemove();
  };

  const isPdf =
    currentFileName?.toLowerCase().endsWith('.pdf') ||
    value?.startsWith('data:application/pdf');

  // Aspect ratio helper
  const getAspectClass = () => {
    switch (aspect) {
      case 'square':
        return 'aspect-square';
      case 'video':
        return 'aspect-video';
      case 'banner':
        return 'aspect-[3/1]';
      default:
        return '';
    }
  };

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
          {label}
        </label>
      )}

      {/* Preview State */}
      {value ? (
        <div
          className={`relative group rounded-xl border border-slate-200 bg-slate-50 overflow-hidden ${getAspectClass()}`}
        >
          {isPdf ? (
            <div className="flex items-center space-x-3 p-4 min-h-[96px] bg-slate-50 border border-slate-200 rounded-xl">
              <div className="w-10 h-10 rounded-lg bg-rose-100 flex items-center justify-center text-rose-600 flex-shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {currentFileName || 'Attached Document.pdf'}
                </p>
                <p className="text-[11px] text-slate-500">PDF Document verified</p>
              </div>
            </div>
          ) : (
            <div className="relative w-full h-48 bg-slate-900/5 flex items-center justify-center">
              { }
              <MediaImage
                src={value}
                alt={currentFileName || 'Uploaded preview'}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Action Overlay */}
          <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-2 backdrop-blur-[2px]">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="px-3 py-1.5 bg-white text-slate-900 rounded-lg text-xs font-semibold shadow hover:bg-slate-50 flex items-center space-x-1.5 transition-transform hover:scale-105"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-600" />
              <span>Replace</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-semibold shadow hover:bg-rose-700 flex items-center space-x-1.5 transition-transform hover:scale-105"
            >
              <X className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      ) : (
        /* Empty / Dropzone State */
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !disabled && inputRef.current?.click()}
          className={`relative rounded-xl border-2 border-dashed p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50/50 scale-[0.99]'
              : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/50'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${getAspectClass()}`}
        >
          {isProcessing ? (
            <div className="flex flex-col items-center space-y-2 py-4">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
              <p className="text-xs font-medium text-slate-600">
                Optimizing & compressing image...
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center space-y-2.5">
              <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm">
                {isDragging ? (
                  <Upload className="w-5 h-5 animate-bounce" />
                ) : (
                  <ImageIcon className="w-5 h-5" />
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  <span className="text-emerald-600 hover:underline">Click to browse</span> or drag and drop
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  PNG, JPG, WebP, or PDF up to {maxSizeMB}MB
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Hidden Native File Input */}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleInputChange}
        disabled={disabled || isProcessing}
        className="hidden"
      />

      {/* Helper & Error Text */}
      {error && (
        <div className="flex items-center space-x-1.5 mt-1.5 text-xs text-rose-600">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {!error && helperText && (
        <p className="text-[11px] text-slate-500 mt-1">{helperText}</p>
      )}
    </div>
  );
};
