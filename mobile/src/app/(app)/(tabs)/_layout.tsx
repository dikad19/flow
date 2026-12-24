import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, Tabs } from "expo-router";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "../../../components/Avatar";
import { useAuth } from "../../../lib/auth";
import { AVATAR_KEYS } from "../../../lib/avatars";
import { hasRole } from "../../../lib/spaces";
import { useSpaces } from "../../../lib/SpaceContext";
import {
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../../../lib/theme";
type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];
type BottomTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const BAR_HEIGHT = 50;
const BAR_PAD = 5;
const EASE = Easing.out(Easing.cubic);

const TAB_ICONS: Record<string, [IconName, IconName]> = {
  home: ["home-variant", "home-variant-outline"],
  transactions: ["swap-vertical-bold", "swap-vertical"],
  wallets: ["wallet", "wallet-outline"],
};

function AvatarIcon({ focused }: { focused: boolean }) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { user } = useAuth();
  const u = user as {
    avatarKey?: string | null;
    name?: string | null;
    username?: string;
  } | null;

  return (
    <View style={[styles.avatarRing, focused && { borderColor: colors.ink }]}>
      <Avatar
        circle
        avatarKey={u?.avatarKey ?? AVATAR_KEYS[0]}
        name={u?.name ?? u?.username}
        size={22}
      />
    </View>
  );
}

function CustomTabBar({ state, descriptors }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  // Tab dengan href: null (mis. tombol plus untuk VIEWER) tidak ditampilkan
  const routes = state.routes.filter(
    (r) => (descriptors[r.key].options as any).href !== null,
  );
  const activeKey = state.routes[state.index]?.key;
  const activeIndex = routes.findIndex((r) => r.key === activeKey);

  // Penanda tab aktif yang bergeser
  const [rowW, setRowW] = useState(0);
  const itemW = routes.length ? rowW / routes.length : 0;
  const x = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (!itemW || activeIndex < 0) return;
    const target = activeIndex * itemW;
    // Posisi pertama langsung ditempatkan, tanpa animasi
    x.value = placed.current
      ? withTiming(target, { duration: 260, easing: EASE })
      : target;
    placed.current = true;
  }, [activeIndex, itemW, x]);
  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  const press = (route: (typeof routes)[number], focused: boolean) => {
    if (route.name === "plus") {
      router.push("/add");
      return;
    }
    if (focused) return;
    const nav: any = (descriptors[route.key] as any)?.navigation;
    nav?.navigate?.(route.name, route.params);
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}
    >
      <View style={styles.bar}>
        <View
          style={styles.row}
          onLayout={(e) => setRowW(e.nativeEvent.layout.width)}
        >
          {itemW > 0 && activeIndex >= 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[styles.indicator, { width: itemW }, indicatorStyle]}
            />
          ) : null}
          {routes.map((route) => {
            const focused = route.key === activeKey;
            const { options } = descriptors[route.key];
            const icons = TAB_ICONS[route.name] ?? ["circle", "circle-outline"];
            return (
              <Pressable
                key={route.key}
                onPress={() => press(route, focused)}
                style={({ pressed }) => [
                  styles.item,
                  pressed && { opacity: 0.6 },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={
                  route.name === "plus"
                    ? "Catat transaksi"
                    : ((options.title as string) ?? route.name)
                }
              >
                {route.name === "plus" ? (
                  <View style={styles.cta}>
                    <View style={styles.cta}>
                      <MaterialCommunityIcons
                        name="plus"
                        size={22}
                        color="#FFFFFF"
                      />
                    </View>
                  </View>
                ) : route.name === "account" ? (
                  <AvatarIcon focused={focused} />
                ) : (
                  <MaterialCommunityIcons
                    name={focused ? icons[0] : icons[1]}
                    size={22}
                    color={colors.ink}
                  />
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const colors = useColors();
  const { active } = useSpaces();
  const canAdd = !active || hasRole(active.role, "MEMBER");

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.paper },
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Beranda" }} />
      <Tabs.Screen name="transactions" options={{ title: "Transaksi" }} />
      <Tabs.Screen
        name="plus"
        options={{ title: "Catat", href: canAdd ? undefined : null }}
      />
      <Tabs.Screen name="wallets" options={{ title: "Dompet" }} />
      <Tabs.Screen name="account" options={{ title: "Akun" }} />
    </Tabs>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    wrap: {
      position: "absolute",
      left: 16,
      right: 16,
      alignItems: "center",
    },
    bar: {
      width: "100%",
      maxWidth: 420,
      height: BAR_HEIGHT,
      padding: BAR_PAD,
      borderRadius: BAR_HEIGHT / 2,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.line,
      backgroundColor: c.surface,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 10,
    },
    row: { flex: 1, flexDirection: "row" },
    indicator: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      borderRadius: BAR_HEIGHT / 2,
      backgroundColor: withAlpha(c.primary, 0.12),
    },
    cta: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
    },
    item: { flex: 1, alignItems: "center", justifyContent: "center" },

    avatarRing: {
      padding: 1,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: "transparent",
    },
  });
