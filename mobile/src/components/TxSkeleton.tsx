import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Pulse } from "./Pulse";
import { space, useThemedStyles, type Colors } from "../lib/theme";

export const ROW_H = 64; // tinggi baris, dipakai juga oleh txCard
export const HEADER_H = 16; // tinggi label tanggal, dipakai juga oleh groupHeader

/** Placeholder dengan susunan yang sama seperti daftar transaksi. */
export function TxSkeleton({ rows = 6 }: { rows?: number }) {
  const { t } = useTranslation();
  const s = useThemedStyles(makeStyles);
  // dibagi jadi 2 grup tanggal
  const groups = [Math.ceil(rows / 2), Math.floor(rows / 2)].filter(Boolean);

  return (
    <Pulse>
      <View style={s.list} accessibilityLabel={t("transactions.loading")}>
        {groups.map((count, g) => (
          <View key={g} style={s.group}>
            <View style={s.header}>
              <View style={[s.bar, { width: 90 }]} />
              <View style={[s.bar, { width: 64 }]} />
            </View>
            <View style={s.rows}>
              {Array.from({ length: count }, (_, i) => (
                <View key={i} style={s.row}>
                  <View style={s.avatar} />
                  <View style={s.texts}>
                    <View style={[s.bar, { width: "55%" }]} />
                    <View style={[s.bar, s.barSm, { width: "35%" }]} />
                  </View>
                  <View style={[s.bar, { width: 64 }]} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </Pulse>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    list: { gap: space.md },
    group: { gap: space.sm },
    header: {
      height: HEADER_H,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 2,
    },
    rows: { gap: 4 },
    row: {
      height: ROW_H,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 8,
      borderRadius: 6,
      backgroundColor: c.paper,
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
  });
