import QRCode from "qrcode";

/** Crisp SVG QR code, computed synchronously so it renders on the server too. */
export function QrCode({ value, className = "" }: { value: string; className?: string }) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
  const n = modules.size;
  const quiet = 2;
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) if (modules.get(y, x)) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
  }
  const size = n + quiet * 2;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} shapeRendering="crispEdges" role="img" aria-label={value}>
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#1f3d14" />
    </svg>
  );
}
