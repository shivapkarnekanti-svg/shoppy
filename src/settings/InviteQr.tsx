import { encode } from 'uqr'

/** The invite link as a QR code, drawn as one SVG path. Plain black on white so any camera reads it. */
export default function InviteQr({ text }: { text: string }) {
  const { data: rows, size } = encode(text, { ecc: 'M', border: 2 })
  let d = ''
  rows.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) d += `M${x} ${y}h1v1h-1z`
    }),
  )
  return (
    <svg
      className="st-qr"
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="QR code for the invite link"
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  )
}
