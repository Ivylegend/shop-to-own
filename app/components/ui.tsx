import { Image } from 'expo-image'
import { router } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import { PropsWithChildren, ReactNode } from 'react'
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  View,
  ViewStyle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { Attribution } from '@/api/types'
import { color, font, gutter, hairline, radius, space, touch, type } from '@/constants/theme'
import { monogram } from '@/utils/format'

type Variant = keyof typeof type

export function T({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text maxFontSizeMultiplier={1.6} {...rest} style={[type[variant], style]} />
}

export function Screen({
  children,
  scroll = true,
  footer,
  back = true,
  right,
}: PropsWithChildren<{ scroll?: boolean; footer?: ReactNode; back?: boolean; right?: ReactNode }>) {
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.scroll, { flex: 1 }]}>{children}</View>
  )
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {(back || right) && (
        <View style={styles.topBar}>
          {back ? (
            <IconButton
              label="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              icon={<ArrowLeft size={22} color={color.ink} strokeWidth={1.5} />}
            />
          ) : (
            <View />
          )}
          {right}
        </View>
      )}
      {body}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  )
}

export function IconButton({ icon, label, onPress }: { icon: ReactNode; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.iconButton, pressed && { backgroundColor: color.paperDeep }]}
    >
      {icon}
    </Pressable>
  )
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  accessibilityHint,
}: {
  title: string
  onPress: () => void
  kind?: 'primary' | 'secondary' | 'quiet'
  disabled?: boolean
  loading?: boolean
  accessibilityHint?: string
}) {
  const inactive = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === 'primary' && [styles.buttonPrimary, { backgroundColor: pressed ? color.accentPressed : color.accent }],
        kind === 'secondary' && [styles.buttonSecondary, pressed && { backgroundColor: color.accentWash }],
        kind === 'quiet' && [styles.buttonQuiet, pressed && { backgroundColor: color.paperDeep }],
        inactive && { opacity: 0.45 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={kind === 'primary' ? color.onAccent : color.ink} />
      ) : (
        <Text
          maxFontSizeMultiplier={1.4}
          style={[
            type.button,
            { color: kind === 'primary' ? color.onAccent : color.accent },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  )
}

/** A full-width tappable row separated by hairlines. */
export function Row({
  children,
  onPress,
  accessibilityLabel,
  style,
}: PropsWithChildren<{ onPress?: () => void; accessibilityLabel?: string; style?: StyleProp<ViewStyle> }>) {
  if (!onPress) return <View style={[styles.row, style]}>{children}</View>
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.row, style, pressed && { backgroundColor: color.paperDeep }]}
    >
      {children}
    </Pressable>
  )
}

export function Rule({ spacing = space[4] }: { spacing?: number }) {
  return <View style={{ height: hairline, backgroundColor: color.hairline, marginVertical: spacing }} />
}

/** Label on the left, value on the right, aligned on tabular numerals. */
export function Line({
  label,
  value,
  strong,
  tone,
}: {
  label: string
  value: string
  strong?: boolean
  tone?: 'up' | 'down' | 'caution'
}) {
  return (
    <View style={styles.line} accessible accessibilityLabel={`${label}: ${value}`}>
      <T variant={strong ? 'bodyStrong' : 'small'} style={[{ flex: 1 }, !strong && { color: color.inkSoft }]}>
        {label}
      </T>
      <T variant="money" style={[strong && { fontFamily: font.sansBold }, tone && { color: color[tone] }]}>
        {value}
      </T>
    </View>
  )
}

/** Real image when there is one, a typographic monogram when there is not. Never a generic icon. */
export function Picture({
  uri,
  name,
  size = 56,
  rounded = false,
}: {
  uri: string | null | undefined
  name: string
  size?: number
  rounded?: boolean
}) {
  const r = rounded ? size / 2 : radius.image
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: r, backgroundColor: color.paperDeep }}
        contentFit="contain"
        accessibilityLabel={name}
        transition={150}
      />
    )
  }
  return (
    <View
      accessible
      accessibilityLabel={name}
      style={{
        width: size,
        height: size,
        borderRadius: r,
        backgroundColor: color.paperDeep,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: hairline,
        borderColor: color.hairline,
      }}
    >
      <Text style={{ fontFamily: font.serif, fontSize: size * 0.42, color: color.inkSoft }}>{monogram(name)}</Text>
    </View>
  )
}

export function Notice({
  children,
  tone = 'caution',
}: PropsWithChildren<{ tone?: 'caution' | 'neutral' | 'positive' | 'danger' }>) {
  const bg = { caution: color.cautionWash, neutral: color.surface, positive: color.accentWash, danger: color.downWash }[tone]
  return (
    <View
      style={{
        backgroundColor: bg,
        borderRadius: radius.card,
        padding: space[4],
        gap: space[1],
        borderWidth: tone === 'neutral' ? hairline : 0,
        borderColor: color.hairline,
      }}
    >
      {children}
    </View>
  )
}

/** A white card that lifts grouped content off the page. */
export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.card, style]}>{children}</View>
}

/** A small rounded label, for states like "Tradable" or "Seeker owner". */
export function Badge({ label, tone = 'positive' }: { label: string; tone?: 'positive' | 'caution' | 'highlight' | 'muted' }) {
  const palette = {
    positive: { bg: color.accentWash, fg: color.accent },
    caution: { bg: color.cautionWash, fg: color.caution },
    highlight: { bg: '#FFF4D6', fg: '#7A4E00' },
    muted: { bg: color.paperDeep, fg: color.inkSoft },
  }[tone]
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: palette.bg, borderRadius: radius.round, paddingHorizontal: space[3], paddingVertical: 3 }}>
      <Text maxFontSizeMultiplier={1.4} style={[type.caption, { fontFamily: font.sansMedium, color: palette.fg }]}>
        {label}
      </Text>
    </View>
  )
}

export function Link({ children, url, onPress }: PropsWithChildren<{ url?: string; onPress?: () => void }>) {
  return (
    <Text
      accessibilityRole="link"
      onPress={onPress ?? (() => url && Linking.openURL(url))}
      style={[type.smallStrong, { color: color.accent, textDecorationLine: 'underline' }]}
      suppressHighlighting
    >
      {children}
    </Text>
  )
}

/** Data source credit, placed directly under the data it credits. */
export function Credits({ attribution, fetchedAt }: { attribution?: Attribution[]; fetchedAt?: string }) {
  if (!attribution?.length) return null
  return (
    <View style={{ gap: space[1], marginTop: space[6] }}>
      {attribution.map((a) => (
        <Text
          key={a.text}
          accessibilityRole="link"
          onPress={() => Linking.openURL(a.url)}
          style={[type.caption, { color: color.inkSoft, textDecorationLine: 'underline' }]}
        >
          {a.text}
        </Text>
      ))}
      {fetchedAt ? (
        <T variant="caption">
          Fetched {new Date(fetchedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
        </T>
      ) : null}
    </View>
  )
}

export function Loading({ label }: { label: string }) {
  return (
    <View style={styles.state} accessibilityLiveRegion="polite">
      <ActivityIndicator color={color.accent} />
      <T variant="small">{label}</T>
    </View>
  )
}

export function ErrorState({
  title = 'That did not load',
  message,
  onRetry,
}: {
  title?: string
  message: string
  onRetry?: () => void
}) {
  return (
    <View style={[styles.state, { alignItems: 'flex-start' }]} accessibilityLiveRegion="polite">
      <T variant="heading">{title}</T>
      <T variant="body" style={{ color: color.inkSoft }}>
        {message}
      </T>
      {onRetry ? (
        <View style={{ alignSelf: 'stretch', marginTop: space[2] }}>
          <Button title="Try again" kind="secondary" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  scroll: { paddingHorizontal: gutter, paddingBottom: space[10], flexGrow: 1 },
  topBar: {
    height: touch + space[2],
    paddingHorizontal: space[2],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footer: {
    paddingHorizontal: gutter,
    paddingTop: space[3],
    paddingBottom: space[3],
    borderTopWidth: hairline,
    borderTopColor: color.hairline,
    backgroundColor: color.paper,
    gap: space[2],
  },
  iconButton: {
    width: touch,
    height: touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
  },
  button: {
    minHeight: touch + 4,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[5],
  },
  buttonSecondary: { borderWidth: 1.5, borderColor: color.accent, backgroundColor: color.surface },
  buttonQuiet: {},
  buttonPrimary: {
    shadowColor: color.accent,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  row: {
    minHeight: touch + space[4],
    paddingVertical: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    borderBottomWidth: hairline,
    borderBottomColor: color.hairline,
  },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.card,
    borderWidth: hairline,
    borderColor: color.hairline,
    padding: space[4],
  },
  line: { flexDirection: 'row', alignItems: 'baseline', paddingVertical: space[2], gap: space[4] },
  state: { flex: 1, paddingVertical: space[16], gap: space[3], alignItems: 'center', justifyContent: 'center' },
})
