import { BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera'
import * as Haptics from 'expo-haptics'
import { router, useFocusEffect } from 'expo-router'
import { setStatusBarStyle } from 'expo-status-bar'
import { Zap, ZapOff } from 'lucide-react-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, IconButton, T } from '@/components/ui'
import { color, font, gutter, hairline, radius, space, touch, type } from '@/constants/theme'
import { normalizeBarcode } from '@/utils/barcode'

const FRAME = 260

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const [focused, setFocused] = useState(true)
  const [torch, setTorch] = useState(false)
  const handled = useRef(false)

  useFocusEffect(
    useCallback(() => {
      handled.current = false
      setFocused(true)
      return () => {
        setFocused(false)
        setTorch(false)
      }
    }, []),
  )

  // Light status bar over the dark camera; back to dark when leaving or when the paper permission screen shows.
  const cameraVisible = focused && !!permission?.granted
  useEffect(() => {
    setStatusBarStyle(cameraVisible ? 'light' : 'dark')
  }, [cameraVisible])

  const onScanned = useCallback((result: BarcodeScanningResult) => {
    if (handled.current) return
    const code = normalizeBarcode(result.data)
    if (!code) return
    handled.current = true
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    router.push({ pathname: '/product/[code]', params: { code } })
  }, [])

  if (!permission) return <View style={{ flex: 1, backgroundColor: color.camera }} />

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permission}>
        <Wordmark tone="ink" />
        <View style={{ flex: 1, justifyContent: 'center', gap: space[4] }}>
          <T variant="title">See which brands you can own a slice of.</T>
          <T variant="body" style={{ color: color.inkSoft }}>
            Shop to Own reads the barcode on a product to find the company behind it. The camera is only used while this
            screen is open, and no photos are stored.
          </T>
        </View>
        <View style={{ gap: space[2] }}>
          {permission.canAskAgain ? (
            <Button title="Allow camera" onPress={requestPermission} />
          ) : (
            <Button title="Open settings to allow camera" onPress={() => Linking.openSettings()} />
          )}
          <Button title="Search by name instead" kind="secondary" onPress={() => router.push('/search')} />
          <Button title="Try a demo product" kind="quiet" onPress={() => router.push('/demo')} />
        </View>
      </SafeAreaView>
    )
  }

  return (
    <View style={styles.root}>
      {focused ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
          onBarcodeScanned={onScanned}
        />
      ) : null}
      {/* Flat tint so the paper-coloured text stays readable over bright scenes. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(14, 13, 10, 0.38)' }]} />
      <SafeAreaView style={styles.overlay} edges={['top']}>
        <View style={styles.topBar}>
          <Wordmark tone="paper" />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconButton
              label={torch ? 'Turn flash off' : 'Turn flash on'}
              onPress={() => setTorch((t) => !t)}
              icon={
                torch ? (
                  <ZapOff size={22} color={color.paper} strokeWidth={1.5} />
                ) : (
                  <Zap size={22} color={color.paper} strokeWidth={1.5} />
                )
              }
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/wallet')}
              hitSlop={8}
              style={styles.walletLink}
            >
              <Text style={[type.smallStrong, { color: color.paper }]}>Wallet</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.center} pointerEvents="none">
          <View style={styles.frame} accessibilityLabel="Barcode frame">
            <Corner style={{ top: 0, left: 0, borderTopWidth: 2, borderLeftWidth: 2 }} />
            <Corner style={{ top: 0, right: 0, borderTopWidth: 2, borderRightWidth: 2 }} />
            <Corner style={{ bottom: 0, left: 0, borderBottomWidth: 2, borderLeftWidth: 2 }} />
            <Corner style={{ bottom: 0, right: 0, borderBottomWidth: 2, borderRightWidth: 2 }} />
          </View>
          <Text style={[type.body, { color: color.paper, marginTop: space[5], textAlign: 'center' }]}>
            Point at the barcode on something you bought
          </Text>
        </View>
      </SafeAreaView>

      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <Button title="Search by name" kind="secondary" onPress={() => router.push('/search')} />
        <View style={styles.sheetLinks}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/demo')} style={styles.textLink}>
            <Text style={[type.smallStrong, { color: color.accent }]}>Try a demo product</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/about')} style={styles.textLink}>
            <Text style={[type.smallStrong, { color: color.inkSoft }]}>About the data</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  )
}

function Wordmark({ tone }: { tone: 'paper' | 'ink' }) {
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontFamily: font.serif,
        fontSize: 26,
        color: tone === 'paper' ? color.paper : color.ink,
        paddingHorizontal: space[2],
      }}
    >
      Shop to Own
    </Text>
  )
}

function Corner({ style }: { style: object }) {
  return <View style={[{ position: 'absolute', width: 28, height: 28, borderColor: color.paper }, style]} />
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.camera },
  overlay: { flex: 1 },
  topBar: {
    height: touch + space[2],
    paddingHorizontal: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  walletLink: { minHeight: touch, justifyContent: 'center', paddingHorizontal: space[3] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: gutter },
  frame: { width: FRAME, height: FRAME * 0.62 },
  sheet: {
    backgroundColor: color.paper,
    paddingHorizontal: gutter,
    paddingTop: space[5],
    borderTopLeftRadius: radius.control * 2,
    borderTopRightRadius: radius.control * 2,
    gap: space[1],
  },
  sheetLinks: { flexDirection: 'row', justifyContent: 'space-between' },
  textLink: { minHeight: touch, justifyContent: 'center' },
  permission: {
    flex: 1,
    backgroundColor: color.paper,
    paddingHorizontal: gutter,
    paddingVertical: space[6],
    borderTopWidth: hairline,
    borderColor: 'transparent',
  },
})
