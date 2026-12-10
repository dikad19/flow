import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Pulse } from "./Pulse";
import { space, useThemedStyles, type Colors } from "../lib/theme";

/** Placeholder saat daftar transaksi dimuat: lebih tenang daripada spinner dan menjaga tinggi layout. */
export function TxSkeleton({ rows = 6 }: { rows?: number }) {
  const { t } = useTranslation();
  const s = useThemedStyles(makeStyles);
  return (
    <Pulse>
      <View accessibilityLabel={t("transactions.loading")}>
        <View style={s.dayBar} />
        <View style={s.card}>
          {Array.from({ length: rows }, (_, i) => (
            <View key={i}>
              {i > 0 && <View style={s.divider} />}
              <View style={s.row}>
                <View style={s.avatar} />
                <View style={s.texts}>
                  <View style={[s.bar, { width: "55%" }]} />
                  <View style={[s.bar, s.barSm, { width: "35%" }]} />
                </View>
                <View style={[s.bar, { width: 64 }]} />
              </View>
            </View>
          ))}
        </View>
      </View>
    </Pulse>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    dayBar: {
      width: 90,
      height: 12,
      borderRadius: 6,
      marginTop: 4,
      marginBottom: space.sm + 2,
      backgroundColor: c.track,
    },
    card: {
      paddingHorizontal: space.md,
      paddingVertical: 4,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 14,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 6,
      backgroundColor: c.track,
    },
    texts: { flex: 1, gap: 8 },
    bar: { height: 12, borderRadius: 6, backgroundColor: c.track },
    barSm: { height: 10 },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.line,
    },
  });
