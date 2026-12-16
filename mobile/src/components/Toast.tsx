import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";

type Options = {
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  duration?: number;
};

type ToastContextValue = {
  show: (message: string, options?: Options) => void;
  hide: () => void;
};

const ToastContext = createContext<ToastContextValue>({
  show: () => {},
  hide: () => {},
});

export const useToast = () => useContext(ToastContext);

/** Pasang sekali di root app, membungkus seluruh layar. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const c = useColors();
  const s = useThemedStyles(makeStyles);
  const [toast, setToast] = useState<{
    message: string;
    icon?: Options["icon"];
  } | null>(null);

  const anim = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(anim, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setToast(null);
    });
  }, [anim]);

  const show = useCallback(
    (message: string, options?: Options) => {
      setToast({ message, icon: options?.icon });
      if (timer.current) clearTimeout(timer.current);
      Animated.spring(anim, {
        toValue: 1,
        friction: 8,
        tension: 120,
        useNativeDriver: true,
      }).start();
      timer.current = setTimeout(hide, options?.duration ?? 2400);
    },
    [anim, hide],
  );

  const value = useMemo(() => ({ show, hide }), [show, hide]);

  return (
    <ToastContext.Provider value={value}>
      <View style={s.root}>
        {children}

        {toast ? (
          <Animated.View
            pointerEvents="none"
            accessibilityLiveRegion="polite"
            style={[
              s.wrap,
              {
                bottom: insets.bottom + 24,
                opacity: anim,
                transform: [
                  {
                    translateY: anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [16, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={s.toast}>
              {toast.icon ? (
                <MaterialCommunityIcons name={toast.icon} size={14} color={c.paper} />
              ) : null}
              <Text style={s.text}>{toast.message}</Text>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

// Warna dibalik dari tema (gelap di light mode, terang di dark mode)
const makeStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1 },
    wrap: {
      position: "absolute",
      left: 16,
      right: 16,
      alignItems: "center",
      zIndex: 1000,
      elevation: 1000,
    },
    toast: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      maxWidth: 420,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 6,
      backgroundColor: c.ink,
      shadowColor: "#000",
      shadowOpacity: 0.25,
      shadowRadius: 2,
      shadowOffset: { width: 0, height: 4 },
      elevation: 8,
    },
    text: { color: c.paper, fontSize: 13, fontWeight: "500", flexShrink: 1 },
  });
