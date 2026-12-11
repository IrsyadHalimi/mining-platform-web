import { useEffect, useMemo, useRef } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { toast } from '../../context/ToastContext';
import { Button, Icon, Text } from '../atoms';

function formatBytes(bytes = 0) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${(bytes / k ** i).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
}

/**
 * PhotoUploadField Molecule
 * Easy-to-use gallery photo picker with instant thumbnail previews and remove buttons.
 */
export function PhotoUploadField({
  files = [],
  onChange,
  maxFiles = 5,
  label = 'Pick Photos from Gallery',
  helper = 'Supports JPG, PNG, WEBP up to 10 MB per photo (max 5 photos).',
}) {
  const inputRef = useRef(null);

  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [files]
  );

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  const handleFilesSelected = (fileList) => {
    if (!fileList || fileList.length === 0) return;
    const raw = Array.from(fileList);
    const MAX_BYTES = 10 * 1024 * 1024;
    const valid = [];
    let skippedType = 0;
    let skippedSize = 0;

    raw.forEach((f) => {
      const isImg = f.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|heic)$/i.test(f.name);
      if (!isImg) {
        skippedType += 1;
        return;
      }
      if (f.size > MAX_BYTES) {
        skippedSize += 1;
        return;
      }
      valid.push(f);
    });

    if (skippedType > 0) {
      toast.warning(`${skippedType} file(s) skipped — only JPG, PNG, WEBP, or GIF images are allowed.`);
    }
    if (skippedSize > 0) {
      toast.warning(`${skippedSize} photo(s) skipped — maximum file size is 10 MB per photo.`);
    }

    const totalCount = files.length + valid.length;
    if (totalCount > maxFiles) {
      toast.warning(`Maximum of ${maxFiles} photos allowed. Extra files were ignored.`);
    }
    const merged = [...files, ...valid].slice(0, maxFiles);
    onChange?.(merged);
  };

  const handleRemove = (index) => {
    onChange?.(files.filter((_, i) => i !== index));
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFilesSelected(e.dataTransfer.files);
        }}
        className="bg-canvas shadow-inset p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 cursor-pointer hover:bg-sky-tint transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-sky-soft text-brand flex items-center justify-center shrink-0">
            <Icon as={ImagePlus} size="md" />
          </div>
          <div>
            <Text as="div" size="md" weight="bold" tone="primary">
              {label} ({files.length}/{maxFiles})
            </Text>
            <Text as="div" size="sm" tone="muted">
              {helper}
            </Text>
          </div>
        </div>

        <Button
          type="button"
          variant="white"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          disabled={files.length >= maxFiles}
        >
          Browse Gallery
        </Button>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {previews.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {previews.map((item, idx) => (
            <div key={`${item.file.name}-${idx}`} className="bg-surface shadow-xs p-1.5 flex flex-col gap-1.5 relative">
              <div className="w-full aspect-[4/3] bg-canvas overflow-hidden">
                <img
                  src={item.url}
                  alt={item.file.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between gap-1 px-0.5">
                <span className="text-[12px] text-ink-secondary truncate" title={item.file.name}>
                  {item.file.name}
                </span>
                <span className="text-[12px] text-ink-muted shrink-0">
                  {formatBytes(item.file.size)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                aria-label={`Remove ${item.file.name}`}
                className="absolute top-2.5 right-2.5 w-6 h-6 bg-ink/75 text-surface flex items-center justify-center hover:bg-danger cursor-pointer"
              >
                <Icon as={X} size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
