import type { ReactNode, SVGProps } from 'react';

export type PixelTopicId =
  | 'academic'
  | 'arts'
  | 'technology'
  | 'sports'
  | 'social-impact'
  | 'general';

type Palette = Record<string, string>;

/**
 * Renders an ASCII pixel-art matrix with horizontal run-length merging so every
 * pixel stays razor sharp at 1x1 grid scale without bloated DOM nodes.
 */
function SpriteLayer({
  rows,
  palette,
  x = 0,
  y = 0,
}: {
  rows: readonly string[];
  palette: Palette;
  x?: number;
  y?: number;
}) {
  const rects: ReactNode[] = [];
  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const row = rows[rowIdx];
    let col = 0;
    while (col < row.length) {
      const ch = row[col];
      if (ch === '.' || ch === ' ' || !palette[ch]) {
        col++;
        continue;
      }
      let end = col + 1;
      while (end < row.length && row[end] === ch) {
        end++;
      }
      rects.push(
        <rect
          key={`${x}:${y}:${rowIdx}:${col}`}
          x={x + col}
          y={y + rowIdx}
          width={end - col}
          height={1}
          fill={palette[ch]}
        />
      );
      col = end;
    }
  }
  return <>{rects}</>;
}

/**
 * Shaded 4-tone pixel tree helper inspired by classic 8-bit street art.
 */
function PixelTree({
  x,
  y,
  scale = 'md',
}: {
  x: number;
  y: number;
  scale?: 'sm' | 'md' | 'lg';
}) {
  const rows =
    scale === 'lg'
      ? [
          '.....lllllll.....',
          '...llGGGGGGGll...',
          '..lGGGGhhhhGGGg..',
          '.lGGGhhGGGGGGGGg.',
          '.lGGhGGGGGllGGGg.',
          'lGGGGGGGGGGGGGGGg',
          'lGGGGGgGGGGGGgGGg',
          'lGGggGGGgGGGGGGgg',
          '.lGGGGGGGGGGGGgg.',
          '.ddGGgGGGGGGgddd.',
          '..ddddgGGGGdddd..',
          '....dddddddddd...',
          '.......tTTd......',
          '.......tTTd......',
          '.......tTTd......',
          '.......tTTd......',
          '......ttTTdd.....',
        ]
      : scale === 'md'
      ? [
          '...llllll...',
          '..lGGGGGGg..',
          '.lGGhhGGGGg.',
          '.lGGGGGGGGg.',
          'lGGhGGGGGGgg',
          'lGGGGgGGGGgg',
          '.ddGGGGggdd.',
          '..dddddddd..',
          '....tTTd....',
          '....tTTd....',
          '....tTTd....',
          '....tTTd....',
          '...ttTTdd...',
        ]
      : [
          '..lllll..',
          '.lGGhGGg.',
          'lGGGGGGgg',
          'lGGgGGGGg',
          '.ddGGGdd.',
          '...tTd...',
          '...tTd...',
          '...tTd...',
        ];

  return (
    <SpriteLayer
      x={x}
      y={y}
      rows={rows}
      palette={{
        h: '#34D399',
        l: '#10B981',
        G: '#059669',
        g: '#065F46',
        d: '#043927',
        T: '#78350F',
        t: '#92400E',
      }}
    />
  );
}


/**
 * Shaded 16x16 pixel-art glyphs for community topic categories.
 */
export function PixelTopicGlyph({
  topic,
  className = 'size-7',
}: {
  topic: PixelTopicId;
  className?: string;
}) {
  const sprites: Record<PixelTopicId, { rows: readonly string[]; palette: Palette }> = {
    academic: {
      rows: [
        '......dddd......',
        '....ddBBBBdd....',
        '..ddBBllBBBBdd..',
        'ddBBBBBBBBBBBBdd',
        '..ddBBBBBBBBdd..',
        '....dddddddd..yy',
        '..............yy',
        '..dddddddddddd..',
        '.dWWWWdWWdWWWWd.',
        '.dWggWdWWdWggWd.',
        '.dWWWWdWWdWWWWd.',
        '.dWggWdWWdWggWd.',
        '.dWWWWdWWdWWWWd.',
        '..dddddddddddd..',
        '................',
        '................',
      ],
      palette: {
        d: '#043927',
        B: '#0284C7',
        l: '#38BDF8',
        y: '#D97706',
        W: '#FFFFFF',
        g: '#94A3B8',
      },
    },
    arts: {
      rows: [
        '....dddddddd....',
        '...dWWWWWWWWd...',
        '..dWRRRWWYYYYd..',
        '..dWRrRWWYYyYd..',
        '..dWWWWWWWWWWd..',
        '..dWWGGGGGGGGd..',
        '..dWWGGGGGGGGd..',
        '...dddddddddd...',
        '....dT....Td....',
        '....dT.dd.Td....',
        '...dT..dd..Td...',
        '...dT..dd..Td...',
        '..dT........Td..',
        '................',
        '................',
        '................',
      ],
      palette: {
        d: '#043927',
        W: '#FAFBF8',
        R: '#E11D48',
        r: '#BE123C',
        Y: '#FCD34D',
        y: '#D97706',
        G: '#10B981',
        T: '#78350F',
      },
    },
    technology: {
      rows: [
        '..........ggl...',
        '.........gGGg...',
        '.ddddddddddd....',
        'dCCCCCCCCCCCd...',
        'dCkkCCCCCllCd...',
        'dCkGGkCCCCCCd...',
        'dCkkGGCCCCCCd...',
        'dCkGGCCBBBBBd...',
        'dCCCCCCCCCCCd...',
        '.ddddddddddd....',
        '.....dddd.......',
        '...dddddddd.....',
        '..dCCCCCCCCd....',
        '................',
        '................',
        '................',
      ],
      palette: {
        d: '#043927',
        C: '#1E293B',
        k: '#0C1712',
        G: '#34D399',
        g: '#059669',
        l: '#A7F3D0',
        B: '#38BDF8',
      },
    },
    sports: {
      rows: [
        '...dddddddddd...',
        '.ddYYhYYYYYYYdd.',
        'dYYhYYYYYYYYYYYd',
        'dYdYYYYYYYYYYdYd',
        'dYdYYYYyYYYYYdYd',
        '.ddYYYYyYYYYYdd.',
        '...ddddyddddd...',
        '.....dYYYd......',
        '......dYd.......',
        '......dYd.......',
        '....ddTTTdd.....',
        '...dTTTTTTTd....',
        '...ddddddddd....',
        '................',
        '................',
        '................',
      ],
      palette: {
        d: '#043927',
        Y: '#FCD34D',
        h: '#FEF9C3',
        y: '#D97706',
        T: '#064E3B',
      },
    },
    'social-impact': {
      rows: [
        '......hll.......',
        '....hhGGGll.....',
        '....gGGGGGG.....',
        '..llGGdGG.......',
        '.hGGGgdG...dd...',
        '.gGGGgdG..dRRd..',
        '..ddddG..dRRRRd.',
        '......G..dRRrRd.',
        '..dd..G...dRRd..',
        '.dSSd.G....dd...',
        '.dSSSdGGGGdSSd..',
        '..dSSSSSSSSSd...',
        '...ddddddddd....',
        '................',
        '................',
        '................',
      ],
      palette: {
        d: '#043927',
        h: '#A7F3D0',
        l: '#34D399',
        G: '#10B981',
        g: '#059669',
        R: '#E11D48',
        r: '#BE123C',
        S: '#FDBA74',
      },
    },
    general: {
      rows: [
        '......dddd......',
        '......dTTd......',
        '..ddddddddddd...',
        '.dGGGGGGGGGGGd..',
        'dGGllGGGGGGGGGd.',
        '.dddddddddddd...',
        '......dTTd......',
        '...ddddddddddd..',
        '..dYYYYYYYYYYYd.',
        '..dYYhYYYYYYYYYd',
        '...ddddddddddd..',
        '......dTTd......',
        '......dTTd......',
        '....ddGGGGdd....',
        '................',
        '................',
      ],
      palette: {
        d: '#043927',
        T: '#78350F',
        G: '#059669',
        l: '#A7F3D0',
        Y: '#FCD34D',
        h: '#FEF9C3',
      },
    },
  };

  const spec = sprites[topic];
  return (
    <svg
      width={28}
      height={28}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
    >
      <SpriteLayer rows={spec.rows} palette={spec.palette} />
    </svg>
  );
}



/**
 * Category-keyed 8-bit Event Poster fallback artwork (64x48 pixel grid).
 */
export function PixelEventPoster({
  category,
  className = 'h-full w-full',
}: {
  category: string;
  className?: string;
}) {
  const isCompetition = category === 'COMPETITION' || category === 'SPORTS';
  const isTechOrAcademic = category === 'WORKSHOP' || category === 'ACADEMIC';
  const isVolunteer = category === 'VOLUNTEER';

  const skyColor = isCompetition ? '#FFFBEB' : isTechOrAcademic ? '#E6F3F0' : '#ECFDF5';
  const accentColor = isCompetition
    ? '#D97706'
    : isTechOrAcademic
    ? '#0284C7'
    : isVolunteer
    ? '#E11D48'
    : '#059669';

  return (
    <svg
      width={320}
      height={240}
      viewBox="0 0 64 48"
      shapeRendering="crispEdges"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <rect x="0" y="0" width="64" height="35" fill={skyColor} />
      <rect x="0" y="35" width="64" height="13" fill="#E6E4DC" />
      <rect x="0" y="34" width="64" height="1" fill="#043927" />
      <rect x="8" y="6" width="10" height="2" fill="#FFFFFF" />
      <rect x="44" y="8" width="12" height="2" fill="#FFFFFF" />
      <rect x="14" y="13" width="36" height="21" fill="#FFFFFF" />
      <rect x="12" y="11" width="40" height="2" fill="#043927" />
      <rect x="14" y="13" width="2" height="21" fill="#043927" />
      <rect x="48" y="13" width="2" height="21" fill="#043927" />
      <rect x="19" y="17" width="26" height="3" fill={accentColor} />
      <rect x="19" y="22" width="16" height="2" fill="#0C1712" />
      <rect x="19" y="26" width="12" height="2" fill="#4B5E54" />
      <rect x="38" y="22" width="7" height="7" fill="#34D399" />
      <PixelTree x={2} y={22} scale="sm" />
      <PixelTree x={53} y={23} scale="sm" />
    </svg>
  );
}
