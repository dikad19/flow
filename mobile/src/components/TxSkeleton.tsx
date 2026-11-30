import { StyleSheet, View } from "react-native";
import { Pulse } from "./Pulse";
import { authColors } from "./authTheme";

/** Placeholder saat daftar transaksi dimuat: lebih tenang daripada spinner dan menjaga tinggi layout. */
export function TxSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <Pulse>
      <View accessibilityLabel="Memuat transaksi">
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

const s = StyleSheet.create({
  dayBar: {
    width: 90,
    height: 12,
    borderRadius: 6,
    marginTop: 4,
    marginBottom: 10,
    backgroundColor: authColors.track,
  },
  card: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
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
    borderRadius: 20,
    backgroundColor: authColors.track,
  },
  texts: { flex: 1, gap: 8 },
  bar: { height: 12, borderRadius: 6, backgroundColor: authColors.track },
  barSm: { height: 10 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: authColors.border,
  },
});
