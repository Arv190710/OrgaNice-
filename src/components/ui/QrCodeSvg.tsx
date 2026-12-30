'use client';

import { useMemo } from 'react';
import { encodeQrMatrix, qrMatrixToSvgPath } from '@/lib/qr';

export function QrCodeSvg({
  value,
  label,
  size = 160,
}: {
  value: string;
  label: string;
  size?: number;
}) {
  const rendered = useMemo(() => {
    try {
      const matrix = encodeQrMatrix(value);
      return qrMatrixToSvgPath(matrix, 2);
    } catch {
      return null;
    }
  }, [value]);

  if (!rendered) {
    return (
      <p className="rounded-lg border border-[#DFE7E0] bg-[#F9FAF8] p-3 text-xs text-[#475B50]">
        QR code preview unavailable for this length. Use the text code directly.
      </p>
    );
  }

  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${rendered.viewBoxSize} ${rendered.viewBoxSize}`}
      shapeRendering="crispEdges"
      className="rounded-xl border border-[#DFE7E0] bg-white p-1.5"
    >
      <rect width={rendered.viewBoxSize} height={rendered.viewBoxSize} fill="#FFFFFF" />
      <path d={rendered.path} fill="#064E3B" />
    </svg>
  );
}
