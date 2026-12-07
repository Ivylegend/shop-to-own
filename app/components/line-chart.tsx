import { useEffect, useMemo, useState } from 'react'
import { AccessibilityInfo, LayoutChangeEvent, View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { Line, Path } from 'react-native-svg'
import { color } from '@/constants/theme'
import { buildLinePath } from '@/utils/chart'
import { T } from './ui'

const AnimatedPath = Animated.createAnimatedComponent(Path)

/**
 * A plain 30-day line. No axes or gridlines: the figure above it carries the numbers. One dashed
 * baseline marks the starting price so "up or down over the month" reads at a glance.
 */
export function LineChart({
  points,
  height = 140,
  label,
}: {
  points: [number, number][]
  height?: number
  label: string
}) {
  const [width, setWidth] = useState(0)
  const progress = useSharedValue(0)
  const { d, length, baselineY, up } = useMemo(() => buildLinePath(points, width, height, 6), [points, width, height])

  useEffect(() => {
    let cancelled = false
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return
      progress.value = 0
      progress.value = reduce ? 1 : withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) })
    })
    return () => {
      cancelled = true
    }
  }, [d, progress])

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - progress.value) }))

  if (points.length < 2) {
    return <T variant="small">Not enough price history to draw a chart yet.</T>
  }

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={label}
      style={{ height }}
    >
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Line
            x1={0}
            x2={width}
            y1={baselineY}
            y2={baselineY}
            stroke={color.hairline}
            strokeWidth={1}
            strokeDasharray="3 4"
          />
          <AnimatedPath
            d={d}
            fill="none"
            stroke={up ? color.up : color.down}
            strokeWidth={1.75}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={`${length} ${length}`}
            animatedProps={animatedProps}
          />
        </Svg>
      ) : null}
    </View>
  )
}
