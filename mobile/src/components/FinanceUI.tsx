import { router } from "expo-router";
import { useState } from "react";
import { useSpaces } from "../lib/SpaceContext";
import { Tx } from "../lib/finance";
import { formatMoney, monthLabel } from "../lib/format";
import { TYPE_LABEL } from "../lib/spaces";
import { colors, radius, space } from "../lib/theme";
import { categoryLabel, CategoryGlyph, TransferGlyph } from "./CategoryGlyph";
import { SpaceEmoji } from "./SpaceUI";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/auth";
import { AvatarWithBorder } from "./AvatarWithBorder";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { BottomSheet } from "./BottomSheet";

export const POSITIVE = colors.positive;

/* ---------- Baris transaksi ---------- */
export function TxRow({
  tx,
  currency,
  showAuthor,
  onPress,
}: {
  tx: Tx;
  currency: string;
  showAuthor?: boolean;
  onPress?: () => void;
}) {
  const sign = tx.type === "EXPENSE" ? "-" : tx.type === "INCOME" ? "+" : "";
  const color =
    tx.type === "INCOME"
      ? POSITIVE
      : tx.type === "EXPENSE"
        ? colors.ink
        : colors.muted;

  const parts: string[] =
    tx.type === "TRANSFER"
      ? [`${tx.wallet.name} → ${tx.toWallet?.name ?? "?"}`]
      : [
          tx.category ? categoryLabel(tx.category.name) : "Tanpa kategori",
          tx.wallet.name,
        ];
  if (showAuthor) parts.push(tx.createdBy.name ?? `@${tx.createdBy.username}`);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      {tx.type === "TRANSFER" ? (
        <TransferGlyph size={40} />
      ) : (
        <CategoryGlyph icon={tx.category?.icon} size={40} />
      )}
      <View style={styles.rowText}>
        <View style={styles.rowTitleLine}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {tx.title}
          </Text>
          {tx.visibility === "PRIVATE" ? (
            <Ionicons
              name="lock-closed"
              size={12}
              color={colors.placeholder}
              accessibilityLabel="Pribadi"
            />
          ) : null}
        </View>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {parts.join(" · ")}
        </Text>
      </View>
      <Text style={[styles.rowAmount, { color }]}>
        {sign}
        {formatMoney(tx.amount, currency)}
      </Text>
    </Pressable>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

/* ---------- Pemilih bulan ---------- */

export function MonthStepper({
  from,
  offset,
  onChange,
  onDark,
}: {
  from: Date;
  offset: number;
  onChange: (offset: number) => void;
  /** Teks putih, untuk dipakai di atas latar gelap (hero) */
  onDark?: boolean;
}) {
  const iconColor = onDark ? "#FFFFFF" : colors.ink;
  return (
    <View style={[styles.stepper, onDark && styles.stepperDark]}>
      <Pressable
        onPress={() => onChange(offset - 1)}
        accessibilityRole="button"
        accessibilityLabel="Bulan sebelumnya"
        style={styles.stepBtn}
      >
        <Ionicons name="chevron-back" size={20} color={iconColor} />
      </Pressable>
      <Text style={[styles.stepLabel, onDark && { color: "#FFFFFF" }]}>
        {monthLabel(from)}
      </Text>
      <Pressable
        onPress={() => onChange(offset + 1)}
        disabled={offset >= 0}
        accessibilityRole="button"
        accessibilityLabel="Bulan berikutnya"
        style={[styles.stepBtn, offset >= 0 && { opacity: 0.3 }]}
      >
        <Ionicons name="chevron-forward" size={20} color={iconColor} />
      </Pressable>
    </View>
  );
}

function TopBarAvatar({ level }: { level?: number }) {
  const { user } = useAuth();
  const u = user as {
    avatarKey?: string | null;
    avatarUrl?: string | null;
    name?: string | null;
    username?: string;
  } | null;

  return (
    <AvatarWithBorder
      avatarKey={u?.avatarKey}
      avatarUrl={u?.avatarUrl}
      name={u?.name ?? u?.username}
      level={level ?? 1}
      size={28}
    />
  );
}

function IconButton({
  icon,
  label,
  onPress,
  badge,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress?: () => void;
  badge?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge} baru` : label}
      style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={19} color={colors.primaryLight} />
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function HeroTopBar({
  notificationCount = 0,
  onNotifications,
  onAvatarPress,
  level,
}: {
  notificationCount?: number;
  onNotifications?: () => void;
  onAvatarPress?: () => void;
  level?: number;
}) {
  return (
    <View style={styles.topBar}>
      <Pressable
        onPress={onAvatarPress}
        disabled={!onAvatarPress}
        accessibilityRole="button"
        accessibilityLabel="Profil"
      >
        <TopBarAvatar level={level} />
      </Pressable>

      <View style={styles.topActions}>
        <SpaceSwitcher />
        <IconButton
          icon="notifications-outline"
          label="Notifikasi"
          onPress={onNotifications}
          badge={notificationCount}
        />
      </View>
    </View>
  );
}

/**
 * Pemilih space. `variant="icon"` (default) hanya ikon, dipakai di top bar.
 * `variant="pill"` menampilkan emoji dan nama space aktif, dipakai di header halaman.
 */
export function SpaceSwitcher({
  variant = "icon",
}: {
  variant?: "icon" | "pill";
}) {
  const { spaces, active, setActiveId } = useSpaces();
  const [open, setOpen] = useState(false);
  const { height } = useWindowDimensions();

  if (!active) return null;

  const a11yLabel = `Space aktif: ${active.name}. Ketuk untuk ganti.`;

  return (
    <>
      {variant === "pill" ? (
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}
        >
          <SpaceEmoji emoji={active.emoji} size={24} />
          <Text style={styles.pillText} numberOfLines={1}>
            {active.name}
          </Text>
          <Ionicons name="chevron-down" size={14} color={colors.muted} />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => setOpen(true)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
        >
          <Ionicons
            name="layers-outline"
            size={19}
            color={colors.primaryLight}
          />
        </Pressable>
      )}

      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Pilih space"
        subtitle="Ganti ruang keuangan yang sedang aktif"
      >
        <ScrollView
          style={{ maxHeight: height * 0.42 }}
          contentContainerStyle={{ gap: space.sm }}
          showsVerticalScrollIndicator={false}
        >
          {spaces.map((s) => {
            const selected = s.id === active.id;
            return (
              <Pressable
                key={s.id}
                onPress={() => {
                  setActiveId(s.id);
                  setOpen(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.option,
                  selected && styles.optionActive,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <SpaceEmoji emoji={s.emoji} size={40} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.optionName} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {TYPE_LABEL[s.type]} · {s.memberCount} anggota
                  </Text>
                </View>
                <Ionicons
                  name={selected ? "checkmark-circle" : "ellipse-outline"}
                  size={22}
                  color={selected ? colors.primary : colors.line}
                />
              </Pressable>
            );
          })}
        </ScrollView>

        <Pressable
          onPress={() => {
            setOpen(false);
            router.push("/spaces/new");
          }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.addRow, pressed && { opacity: 0.7 }]}
        >
          <View style={styles.addIcon}>
            <Ionicons name="add" size={20} color={colors.primary} />
          </View>
          <Text style={styles.addText}>Buat space baru</Text>
        </Pressable>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitleLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowTitle: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
  },
  rowMeta: { fontSize: 12.5, color: colors.muted },
  rowAmount: { fontSize: 15, fontWeight: "700" },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },

  stepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  stepperDark: {
    backgroundColor: "rgba(255,255,255,0.14)",
    borderColor: "rgba(255,255,255,0.24)",
  },
  stepBtn: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  stepLabel: { fontSize: 15, fontWeight: "700", color: colors.ink },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
    borderWidth: 1.5,
    borderColor: colors.paper, // menyatu dengan latar header
  },
  badgeText: { fontSize: 9, fontWeight: "800", color: colors.ink },

  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    maxWidth: 170,
    height: 38,
    paddingLeft: 7,
    paddingRight: 12,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  pillText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink,
  },

  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.sm + 4,
    borderRadius: radius.field + 4,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  optionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  optionName: { fontSize: 16, fontWeight: "600", color: colors.ink },
  addRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.sm + 4,
    borderRadius: radius.field + 4,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.line,
  },
  addIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
  },
  addText: { fontSize: 15, fontWeight: "600", color: colors.primary },
});
