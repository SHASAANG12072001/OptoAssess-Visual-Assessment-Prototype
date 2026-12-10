import { useId } from 'react';
import {
  ColoredPatternKind,
  ColorPalette,
  Point2D,
  SymLayoutKind,
  SymShapeKind,
  VpsStimulusData,
} from '../utils/vpsProtocol';

interface VpsStimulusSvgProps {
  stimulus: VpsStimulusData;
  size?: number;
}

function ptsToAttr(pts: Point2D[]): string {
  return pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
}

function PatternDefs({
  patternId,
  palette,
  kind,
}: {
  patternId: string;
  palette: ColorPalette;
  kind: ColoredPatternKind;
}) {
  if (kind === 'hatch') {
    return (
      <pattern
        id={patternId}
        width="7"
        height="7"
        patternTransform="rotate(45 0 0)"
        patternUnits="userSpaceOnUse"
      >
        <rect width="7" height="7" fill={palette.fillSoft} />
        <line x1="0" y1="0" x2="0" y2="7" stroke={palette.patternInk} strokeWidth="2" opacity="0.65" />
      </pattern>
    );
  }

  if (kind === 'crosshatch') {
    return (
      <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill={palette.fillSoft} />
        <path
          d="M 0 0 L 8 8 M 8 0 L 0 8"
          stroke={palette.patternInk}
          strokeWidth="1.2"
          opacity="0.55"
        />
      </pattern>
    );
  }

  if (kind === 'dots') {
    return (
      <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill={palette.fillSoft} />
        <circle cx="4" cy="4" r="1.7" fill={palette.patternInk} opacity="0.65" />
      </pattern>
    );
  }

  if (kind === 'stripes') {
    return (
      <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill={palette.fillSoft} />
        <line x1="0" y1="4" x2="8" y2="4" stroke={palette.patternInk} strokeWidth="2" opacity="0.5" />
      </pattern>
    );
  }

  return null;
}

const SYM_LAYOUT_COORDS: Record<SymLayoutKind, Point2D[]> = {
  row: [
    [-44, 0],
    [0, 0],
    [44, 0],
  ],
  pyramid: [
    [0, -30],
    [-36, 26],
    [36, 26],
  ],
  'inverted-pyramid': [
    [-36, -26],
    [36, -26],
    [0, 30],
  ],
  'l-left': [
    [-32, -30],
    [-32, 26],
    [32, 26],
  ],
  'l-right': [
    [32, -30],
    [-32, 26],
    [32, 26],
  ],
  'diag-up': [
    [-40, 30],
    [0, 0],
    [40, -30],
  ],
  'diag-down': [
    [-40, -30],
    [0, 0],
    [40, 30],
  ],
};

function SymShapeGlyph({
  shape,
  color,
  r = 16,
}: {
  shape: SymShapeKind;
  color: string;
  r?: number;
}) {
  if (shape === 'square') {
    const s = r * 1.65;
    return (
      <rect
        x={-s / 2}
        y={-s / 2}
        width={s}
        height={s}
        rx={2.2}
        fill={color}
        stroke="#0F172A"
        strokeWidth={1.6}
      />
    );
  }
  if (shape === 'circle') {
    return (
      <circle
        cx={0}
        cy={0}
        r={r * 0.92}
        fill={color}
        stroke="#0F172A"
        strokeWidth={1.6}
      />
    );
  }
  if (shape === 'triangle') {
    const h = r * 1.02;
    const w = r * 1.05;
    return (
      <polygon
        points={`0,${-h} ${w},${h * 0.85} ${-w},${h * 0.85}`}
        fill={color}
        stroke="#0F172A"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    );
  }
  if (shape === 'diamond') {
    const d = r * 1.05;
    return (
      <polygon
        points={`0,${-d} ${d * 0.86},0 0,${d} ${-d * 0.86},0`}
        fill={color}
        stroke="#0F172A"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    );
  }
  if (shape === 'hexagon') {
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      pts.push(`${(Math.cos(a) * r * 0.96).toFixed(1)},${(Math.sin(a) * r * 0.96).toFixed(1)}`);
    }
    return (
      <polygon
        points={pts.join(' ')}
        fill={color}
        stroke="#0F172A"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    );
  }
  if (shape === 'star') {
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r * 1.08 : r * 0.48;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      pts.push(`${(Math.cos(a) * rad).toFixed(1)},${(Math.sin(a) * rad).toFixed(1)}`);
    }
    return (
      <polygon
        points={pts.join(' ')}
        fill={color}
        stroke="#0F172A"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    );
  }
  // cross
  const arm = r * 0.92;
  const t = r * 0.36;
  return (
    <path
      d={`M ${-t} ${-arm} H ${t} V ${-t} H ${arm} V ${t} H ${t} V ${arm} H ${-t} V ${t} H ${-arm} V ${-t} H ${-t} Z`}
      fill={color}
      stroke="#0F172A"
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
  );
}

export function VpsStimulusSvg({ stimulus, size = 160 }: VpsStimulusSvgProps) {
  const reactId = useId().replace(/:/g, '');
  const patternId = `vps-pat-${reactId}`;
  const center = size / 2;

  /* ---------- DOMAIN 1: VISUAL DISCRIMINATION (Colored Polygon Pattern) ---------- */
  if (stimulus.kind === 'VD') {
    const { points, isOpenPolyline, gapPoint, chord, extraChord, dot, palette, patternKind } =
      stimulus;
    const fillUrl = `url(#${patternId})`;

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        aria-hidden="true"
      >
        <defs>
          <PatternDefs patternId={patternId} palette={palette} kind={patternKind} />
        </defs>
        <g transform={`translate(${center},${center})`}>
          {/* Colored pattern interior */}
          <polygon points={ptsToAttr(points)} fill={fillUrl} stroke="none" />

          {/* Perimeter contour (closed polygon or open contour-gap polyline) */}
          {isOpenPolyline && gapPoint ? (
            <polyline
              points={`${ptsToAttr(points)} ${gapPoint[0].toFixed(1)},${gapPoint[1].toFixed(1)}`}
              fill="none"
              stroke={palette.primary}
              strokeWidth={2.75}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <polygon
              points={ptsToAttr(points)}
              fill="none"
              stroke={palette.primary}
              strokeWidth={2.75}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Internal chord(s) in secondary color */}
          <line
            x1={chord[0][0].toFixed(1)}
            y1={chord[0][1].toFixed(1)}
            x2={chord[1][0].toFixed(1)}
            y2={chord[1][1].toFixed(1)}
            stroke={palette.secondary}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          {extraChord && (
            <line
              x1={extraChord[0][0].toFixed(1)}
              y1={extraChord[0][1].toFixed(1)}
              x2={extraChord[1][0].toFixed(1)}
              y2={extraChord[1][1].toFixed(1)}
              stroke={palette.tertiary}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          )}

          {/* Internal reference dot in accent color */}
          <circle
            cx={dot[0].toFixed(1)}
            cy={dot[1].toFixed(1)}
            r={4.5}
            fill={palette.accent}
            stroke="#FFFFFF"
            strokeWidth={1.2}
          />
        </g>
      </svg>
    );
  }

  /* ---------- DOMAIN 2: FIGURE-GROUND PERCEPTION (Colored Camouflage Clutter) ---------- */
  if (stimulus.kind === 'FG') {
    const {
      targetPolygon,
      isIncompletePolyline,
      clutter,
      palette,
      patternKind,
      showFillOnTarget,
    } = stimulus;

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        aria-hidden="true"
      >
        <defs>
          <PatternDefs patternId={patternId} palette={palette} kind={patternKind} />
        </defs>
        <g transform={`translate(${center},${center})`}>
          {/* Multi-colored overlapping geometric background clutter */}
          {clutter && (
            <g>
              {clutter.horizontalLines.map((ln, idx) => (
                <line
                  key={`hl-${idx}`}
                  x1={-64}
                  y1={ln.y.toFixed(1)}
                  x2={64}
                  y2={ln.y.toFixed(1)}
                  stroke={ln.color}
                  strokeWidth={2.1}
                  strokeLinecap="round"
                  opacity={0.78}
                />
              ))}
              {clutter.hasDiagonals && (
                <>
                  <line
                    x1={-55}
                    y1={-60}
                    x2={55}
                    y2={60}
                    stroke={clutter.diagonalColor}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    opacity={0.82}
                  />
                  <line
                    x1={55}
                    y1={-60}
                    x2={-55}
                    y2={60}
                    stroke={clutter.diagonalColor}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    opacity={0.82}
                  />
                </>
              )}
              {clutter.hasHardOverlay && (
                <>
                  <circle
                    cx={0}
                    cy={0}
                    r={44}
                    fill="none"
                    stroke={clutter.hardOverlayColor}
                    strokeWidth={2.2}
                    opacity={0.82}
                  />
                  <line
                    x1={-22}
                    y1={-64}
                    x2={-22}
                    y2={64}
                    stroke={palette.tertiary}
                    strokeWidth={2.1}
                    opacity={0.82}
                  />
                  <line
                    x1={22}
                    y1={-64}
                    x2={22}
                    y2={64}
                    stroke={palette.accent}
                    strokeWidth={2.1}
                    opacity={0.82}
                  />
                </>
              )}
              {clutter.polygons.map((poly, idx) => (
                <polygon
                  key={`cp-${idx}`}
                  points={ptsToAttr(poly.points)}
                  fill="none"
                  stroke={poly.color}
                  strokeWidth={2.35}
                  strokeLinejoin="round"
                  opacity={0.88}
                />
              ))}
            </g>
          )}

          {/* Target contour (filled pattern in standalone target box; pure contour embedded in clutter) */}
          {isIncompletePolyline ? (
            <polyline
              points={ptsToAttr(targetPolygon)}
              fill="none"
              stroke={palette.primary}
              strokeWidth={2.75}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <polygon
              points={ptsToAttr(targetPolygon)}
              fill={showFillOnTarget ? `url(#${patternId})` : 'none'}
              stroke={palette.primary}
              strokeWidth={2.75}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </g>
      </svg>
    );
  }

  /* ---------- DOMAIN 3: FORM CONSTANCY (Colored Patterns across Size & Rotation) ---------- */
  if (stimulus.kind === 'FC') {
    const { points, angle, scaleX, scaleY, fillMode, palette } = stimulus;
    const isPattern =
      fillMode === 'hatch' || fillMode === 'crosshatch' || fillMode === 'dots';
    const fillValue =
      fillMode === 'solid'
        ? palette.primary
        : isPattern
          ? `url(#${patternId})`
          : palette.fillSoft;

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        aria-hidden="true"
      >
        <defs>
          {isPattern && (
            <PatternDefs patternId={patternId} palette={palette} kind={fillMode} />
          )}
        </defs>
        <g transform={`translate(${center},${center})`}>
          <g transform={`rotate(${angle}) scale(${scaleX}, ${scaleY})`}>
            <polygon
              points={ptsToAttr(points)}
              fill={fillValue}
              stroke={palette.primary}
              strokeWidth={2.6}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </g>
      </svg>
    );
  }

  /* ---------- DOMAIN 4: VISUAL SPATIAL RELATIONS (Multi-Color Spatial Constellation) ---------- */
  if (stimulus.kind === 'VSR') {
    const { constellation, mirrorX, palette, gridTint } = stimulus;
    const { hasFrame, dot1, arrowPos, arrowRot, ring, hasHook, hookPos, hookRot } = constellation;

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        aria-hidden="true"
      >
        <g transform={`translate(${center},${center})`}>
          {/* Soft colored quadrant reference backdrop */}
          <rect
            x={-48}
            y={-48}
            width={96}
            height={96}
            rx={6}
            fill={gridTint}
            opacity={0.45}
          />
          <line x1={0} y1={-46} x2={0} y2={46} stroke="#CBD5E1" strokeWidth={1} strokeDasharray="3 3" />
          <line x1={-46} y1={0} x2={46} y2={0} stroke="#CBD5E1" strokeWidth={1} strokeDasharray="3 3" />

          <g transform={mirrorX ? 'scale(-1, 1)' : undefined}>
            {/* Reference L-Frame in primary color */}
            {hasFrame && (
              <polyline
                points="-40,-40 -40,40 40,40"
                fill="none"
                stroke={palette.primary}
                strokeWidth={2.9}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Solid dot marker in secondary color */}
            <circle
              cx={dot1[0]}
              cy={dot1[1]}
              r={6}
              fill={palette.secondary}
              stroke="#FFFFFF"
              strokeWidth={1.2}
            />

            {/* Directional arrow in accent color */}
            <g transform={`translate(${arrowPos[0]}, ${arrowPos[1]}) rotate(${arrowRot})`}>
              <line
                x1={0}
                y1={16}
                x2={0}
                y2={-16}
                stroke={palette.accent}
                strokeWidth={3}
                strokeLinecap="round"
              />
              <polyline
                points="-8,-6 0,-16 8,-6"
                fill="none"
                stroke={palette.accent}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>

            {/* Open ring in primary color */}
            <circle
              cx={ring[0]}
              cy={ring[1]}
              r={6.8}
              fill="#FFFFFF"
              stroke={palette.primary}
              strokeWidth={2.8}
            />

            {/* Oriented corner hook in tertiary color */}
            {hasHook && (
              <g transform={`translate(${hookPos[0]}, ${hookPos[1]}) rotate(${hookRot})`}>
                <polyline
                  points="-8,-8 -8,8 8,8"
                  fill="none"
                  stroke={palette.tertiary}
                  strokeWidth={2.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}
          </g>
        </g>
      </svg>
    );
  }

  /* ---------- DOMAIN 5: SHAPE & SYMBOL PATTERNS (Changing Shapes + Color Lures) ---------- */
  const { shapes, layout, clutterSeed } = stimulus;
  const coords = SYM_LAYOUT_COORDS[layout];
  const scaleFactor = size / 160;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden="true"
    >
      <g transform={`translate(${center},${center}) scale(${scaleFactor.toFixed(3)})`}>
        {/* Subtle clinical card frame & spatial axes for 2D layouts */}
        {layout !== 'row' && (
          <>
            <rect
              x={-62}
              y={-54}
              width={124}
              height={108}
              rx={8}
              fill="#F8FAFC"
              stroke="#E2E8F0"
              strokeWidth={1.1}
            />
            <line x1={0} y1={-50} x2={0} y2={50} stroke="#CBD5E1" strokeWidth={0.9} strokeDasharray="3 3" />
            <line x1={-58} y1={0} x2={58} y2={0} stroke="#CBD5E1" strokeWidth={0.9} strokeDasharray="3 3" />
          </>
        )}

        {/* Optional subtle figure-ground clutter lines on Moderate & Hard items */}
        {clutterSeed !== null && (
          <g opacity={0.42}>
            {[-34, -14, 14, 34].map((offset, idx) => {
              const shift = ((clutterSeed * (idx + 3)) % 18) - 9;
              return (
                <line
                  key={`sym-clut-${idx}`}
                  x1={-66}
                  y1={offset + shift}
                  x2={66}
                  y2={offset - shift}
                  stroke={idx % 2 === 0 ? '#94A3B8' : '#CBD5E1'}
                  strokeWidth={1.6}
                  strokeDasharray={idx % 2 === 0 ? '4 4' : undefined}
                />
              );
            })}
            <circle
              cx={((clutterSeed % 17) - 8) * 2}
              cy={((clutterSeed % 11) - 5) * 2}
              r={36}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth={1.4}
            />
          </g>
        )}

        {/* Colored Geometric Shapes / Symbols */}
        {shapes.map((item, idx) => {
          const pos = coords[idx] ?? [0, 0];
          return (
            <g
              key={`sym-shape-${idx}`}
              transform={`translate(${pos[0]}, ${pos[1]}) rotate(${item.rotationDeg}) scale(${item.scale})`}
            >
              <SymShapeGlyph shape={item.shape} color={item.color} r={layout === 'row' ? 16.5 : 15} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
