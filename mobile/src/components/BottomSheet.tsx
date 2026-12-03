import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { space, useColors, useThemedStyles, type Colors } from "../lib/theme";
import { useLayout } from "../lib/layout";

const SCREEN_H = Dimensions.get("window").height;
const MAX_SHEET_RATIO = 0.85; // sheet maksimal 85% tinggi layar
const DISMISS_DISTANCE = 90;
const DISMISS_VELOCITY = 0.9;

/**
 * Sheet dari bawah: bisa ditarik ke bawah untuk menutup.
 * Kontrol lewat `visible`; `onClose` dipanggil saat backdrop ditekan, tombol tutup ditekan, atau sheet ditarik.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { isTablet, contentMax } = useLayout();
  const [mounted, setMounted] = useState(visible);
  const translateY = useRef(new Animated.Value(SCREEN_H)).current;

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const backdropOpacity = translateY.interpolate({
    inputRange: [0, SCREEN_H],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  useEffect(() => {
    if (visible) setMounted(true);
  }, [visible]);

  // Satu jalur animasi: masuk saat visible, keluar saat tidak visible
  useEffect(() => {
    if (visible && mounted) {
      Animated.timing(translateY, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else if (!visible && mounted) {
      Animated.timing(translateY, {
        toValue: SCREEN_H,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, mounted, translateY]);

  const snapBack = () =>
    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 6,
    }).start();

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) translateY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > DISMISS_DISTANCE || g.vy > DISMISS_VELOCITY) {
          onCloseRef.current();
        } else {
          snapBack();
        }
      },
      onPanResponderTerminate: snapBack,
    }),
  ).current;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        {/* Backdrop: menggelap saat sheet naik, ketuk untuk menutup */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.backdrop,
            { opacity: backdropOpacity },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityLabel="Tutup"
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            {
              maxWidth: contentMax,
              maxHeight: SCREEN_H * MAX_SHEET_RATIO,
            },
            isTablet && styles.sheetTablet,
            {
              paddingBottom: space.lg + insets.bottom,
              transform: [{ translateY }],
            },
          ]}
        >
          {/* Handle + judul bisa ditarik */}
          <View {...pan.panHandlers}>
            <View style={styles.dragArea}>
              <View style={styles.handle} />
            </View>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{title}</Text>
                {subtitle ? (
                  <Text style={styles.subtitle}>{subtitle}</Text>
                ) : null}
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={18} color={c.muted} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={styles.body}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, justifyContent: "flex-end" },
    backdrop: { backgroundColor: "rgba(26,8,14,0.55)" },
    sheet: {
      width: "100%",
      alignSelf: "center",
      backgroundColor: c.surface,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingHorizontal: space.lg,
      gap: space.sm,
    },
    sheetTablet: {
      marginBottom: 16,
      borderBottomLeftRadius: 20,
      borderBottomRightRadius: 20,
    },
    dragArea: {
      alignItems: "center",
      paddingTop: space.md,
      paddingBottom: space.sm,
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: c.line,
    },
    header: {
      marginBottom: 8,
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
    },
    body: {
      flexGrow: 0,
      flexShrink: 1,
    },
    title: { fontSize: 14, fontWeight: "500", color: c.ink },
    subtitle: { fontSize: 13, color: c.muted, marginTop: 2 },
    closeBtn: {
      width: 28,
      height: 28,
      borderRadius: 16,
      marginRight: -7,
      alignItems: "center",
      justifyContent: "center",
    },
  });
