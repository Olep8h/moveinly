import { FROM_LEFT, FROM_MIDDLE, revealStep } from './revealStep'
import type { RevealContent } from './revealContent'
import type { Ref } from 'react'

/** The outer ring (with gaps for the windows and doors), then the inner walls. */
const WALLS = [
  'M40 60H110M230 60H380M470 60H520V110M520 200V380H320M270 380H160M80 380H40V200M40 120V60',
  'M330 60V250',
  'M40 250H240M280 250H350M390 250H520',
  'M200 250V290M200 330V380',
  'M400 250V300M400 340V380',
]

/** Windows across the outer wall: x, y, width, height of the frame. */
const WINDOWS = [
  [110, 55.5, 120, 9],
  [380, 55.5, 90, 9],
  [515.5, 110, 9, 90],
  [80, 375.5, 80, 9],
  [35.5, 120, 9, 80],
] as const

/** Doors: the swing, the leaf (from its hinge) and how far it turns from closed. */
const DOORS = [
  {
    arc: 'M320 380A50 50 0 0 0 270 330',
    leaf: [270, 380, 270, 330],
    closed: 90,
  },
  {
    arc: 'M280 250A40 40 0 0 0 240 210',
    leaf: [240, 250, 240, 210],
    closed: 90,
  },
  {
    arc: 'M350 250A40 40 0 0 1 390 210',
    leaf: [390, 250, 390, 210],
    closed: -90,
  },
  {
    arc: 'M200 330A40 40 0 0 1 160 290',
    leaf: [200, 290, 160, 290],
    closed: -90,
  },
  {
    arc: 'M400 300A40 40 0 0 1 440 340',
    leaf: [400, 340, 440, 340],
    closed: -90,
  },
] as const

/**
 * The flat's shell on the home page (H1): the floor, the brand's dimension line and the sizes, the
 * walls, the windows and the doors. The sizes' text is counted up by `useRevealCounts`.
 */
export function RevealStructure(props: {
  content: RevealContent
  widthRef: Ref<SVGTextElement>
  depthRef: Ref<SVGTextElement>
}) {
  const { content } = props
  return (
    <>
      <rect
        x="40"
        y="60"
        width="480"
        height="320"
        className="fill-background"
      />
      <g
        {...revealStep('dimension', 0, FROM_LEFT)}
        className="stroke-primary home-thin"
        strokeWidth="1.5"
      >
        <line x1="40" y1="30" x2="520" y2="30" />
        <line x1="40" y1="24" x2="40" y2="36" />
        <line x1="520" y1="24" x2="520" y2="36" />
      </g>
      <g className="home-label">
        <text
          ref={props.widthRef}
          {...revealStep('size', 0)}
          x="280"
          y="22"
          textAnchor="middle"
          fontSize="13"
          className="fill-primary font-semibold tabular-nums"
        >
          {content.width}
        </text>
      </g>
      <g className="stroke-primary home-thin" strokeWidth="1.5">
        <line x1="14" y1="60" x2="14" y2="380" />
        <line x1="8" y1="60" x2="20" y2="60" />
        <line x1="8" y1="380" x2="20" y2="380" />
      </g>
      {/* A group, so a narrow stage can scale the turned text about its own middle. */}
      <g className="home-label">
        <text
          ref={props.depthRef}
          {...revealStep('size', 1)}
          transform="translate(4 220) rotate(-90)"
          textAnchor="middle"
          fontSize="13"
          className="fill-primary font-semibold tabular-nums"
        >
          {content.depth}
        </text>
      </g>
      {WALLS.map((d, index) => (
        <path
          key={d}
          {...revealStep('wall', index)}
          d={d}
          pathLength={1}
          strokeDasharray="1"
          strokeWidth={index === 0 ? 9 : 6}
          strokeLinecap="square"
          className="stroke-foreground fill-none"
        />
      ))}
      {WINDOWS.map(([x, y, width, height], index) => (
        <g
          key={`${x},${y}`}
          {...revealStep('window', index, FROM_MIDDLE)}
          className="home-thin"
        >
          <rect
            x={x}
            y={y}
            width={width}
            height={height}
            strokeWidth="1.2"
            className="fill-card stroke-foreground"
          />
          <line
            x1={width > height ? x : x + width / 2}
            y1={width > height ? y + height / 2 : y}
            x2={width > height ? x + width : x + width / 2}
            y2={width > height ? y + height / 2 : y + height}
            strokeWidth="1"
            className="stroke-foreground"
          />
        </g>
      ))}
      {DOORS.map(({ arc, leaf: [x1, y1, x2, y2], closed }, index) => (
        <g key={arc}>
          <path
            {...revealStep('door', index, {}, 'draw')}
            d={arc}
            pathLength={1}
            strokeDasharray="1"
            strokeWidth="1"
            className="stroke-muted-foreground fill-none"
          />
          <line
            {...revealStep('door', index, {
              transformBox: 'view-box',
              transformOrigin: `${x1}px ${y1}px`,
              ['--closed' as string]: `${closed}deg`,
            })}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            strokeWidth="2.2"
            strokeLinecap="round"
            className="stroke-foreground"
          />
        </g>
      ))}
    </>
  )
}
