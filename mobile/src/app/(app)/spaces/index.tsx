import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { InlineState } from "../../../components/InlineState";
import {
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
  SpaceEmoji,
} from "../../../components/SpaceUI";
import { useSpaces } from "../../../lib/SpaceContext";
import { ROLE_LABEL, TYPE_LABEL } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../lib/theme";

const R = 6;

export default function SpacesListScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { spaces, active, setActiveId, loading, error, reload } = useSpaces();

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const roleLabel = (role: keyof typeof ROLE_LABEL) =>
    t(`spaces.roles.${role}`, { defaultValue: ROLE_LABEL[role] });
  const typeLabel = (type: keyof typeof TYPE_LABEL) =>
    t(`spaces.types.${type}`, { defaultValue: TYPE_LABEL[type] });

  const openDetail = (id: string) =>
    router.push({ pathname: "/spaces/[spaceId]", params: { spaceId: id } });

  return (
    <Screen
      footer={
        <Pressable
          onPress={() => router.push("/spaces/new")}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.createBtn,
            pressed && { opacity: 0.7 },
          ]}
        >
          <MaterialCommunityIcons
            name="plus"
            size={18}
            color={colors.onPrimary}
          />
          <Text style={styles.createText}>{t("account.createSpace")}</Text>
        </Pressable>
      }
    >
      <ScreenHeader
        title={t("account.mySpaces")}
        subtitle={t("account.spaceListHint", {
          defaultValue: "Pilih space yang ingin kamu gunakan",
        })}
      />

      {loading && spaces.length === 0 ? (
        <Loading />
      ) : error && spaces.length === 0 ? (
        <ErrorState message={error} onRetry={reload} />
      ) : spaces.length === 0 ? (
        <InlineState
          icon="layers-outline"
          title={t("account.noSpacesTitle")}
          body={t("account.noSpacesBody")}
          action={{
            label: t("account.createSpace"),
            onPress: () => router.push("/spaces/new"),
          }}
        />
      ) : (
        <View style={styles.list}>
          {spaces.map((s) => {
            const isActive = s.id === active?.id;
            return (
              <View
                key={s.id}
                style={[styles.card, isActive && styles.cardActive]}
              >
                {/* Kiri: buka detail */}
                <Pressable
                  onPress={() => openDetail(s.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.name}, ${t("account.openSpaceDetail")}`}
                  style={({ pressed }) => [
                    styles.main,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <SpaceEmoji type={s.type} size={32} />
                  <View style={styles.body}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {s.name}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {typeLabel(s.type)} ·{" "}
                      {t("account.members", { count: s.memberCount })}
                    </Text>
                  </View>
                </Pressable>

                {/* Tengah: aktifkan space */}
                {isActive ? (
                  <View style={[styles.chip, styles.chipActive]}>
                    <MaterialCommunityIcons
                      name="check"
                      size={12}
                      color={colors.primary}
                    />
                    <Text style={styles.chipActiveText}>
                      {t("account.active")}
                    </Text>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => setActiveId(s.id)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={t("account.useThisSpace")}
                    style={({ pressed }) => [
                      styles.chip,
                      styles.chipUse,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={styles.chipUseText}>{t("account.use")}</Text>
                  </Pressable>
                )}

                {/* Kanan: chevron, juga buka detail */}
                <Pressable
                  onPress={() => openDetail(s.id)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t("account.openSpaceDetail")}
                  style={({ pressed }) => [
                    styles.infoBtn,
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={22}
                    color={colors.muted}
                  />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    list: { gap: space.sm },
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingRight: 6,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    main: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 8,
      paddingLeft: 10,
    },
    cardActive: { borderColor: c.primary },
    body: { flex: 1, minWidth: 0 },
    rowTitle: { fontSize: 14, fontWeight: "600", color: c.ink },
    rowSub: { marginTop: 1, fontSize: 11, color: c.muted },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      height: 26,
      paddingHorizontal: 10,
      borderRadius: R - 2,
    },
    chipActive: { backgroundColor: c.primarySoft },
    chipActiveText: { fontSize: 11, fontWeight: "600", color: c.primary },
    chipUse: { borderWidth: 1, borderColor: c.line },
    chipUseText: { fontSize: 11, fontWeight: "600", color: c.ink },
    infoBtn: {
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
    },

    info: { flexDirection: "row", alignItems: "center", gap: 12 },

    memberPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: R - 2,
      backgroundColor: c.track,
    },
    memberText: { fontSize: 12, fontWeight: "600", color: c.muted },
    actions: { flexDirection: "row", gap: space.sm },
    btn: {
      flex: 1,
      minHeight: 36,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderRadius: R,
    },
    btnOutline: { borderWidth: 1, borderColor: c.line },
    btnOutlineText: { fontSize: 13, fontWeight: "600", color: c.ink },
    btnPrimary: { backgroundColor: c.primary },
    btnPrimaryText: { fontSize: 13, fontWeight: "600", color: c.onPrimary },
    btnCurrent: { backgroundColor: c.primarySoft },
    btnCurrentText: { fontSize: 13, fontWeight: "600", color: c.primary },

    rowMain: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      paddingLeft: 14,
      paddingRight: 8,
    },
    titleLine: { flexDirection: "row", alignItems: "center", gap: 6 },

    detailBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      marginRight: 12,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: R - 2,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    detailText: { fontSize: 12, fontWeight: "600", color: c.ink },
    activeChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: R - 2,
      backgroundColor: c.primarySoft,
    },
    activeChipText: { fontSize: 11, fontWeight: "600", color: c.primary },
    createBtn: {
      minHeight: 40,
      borderRadius: R,
      backgroundColor: c.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 12,
    },
    createText: { fontSize: 14, fontWeight: "500", color: c.onPrimary },
  });
