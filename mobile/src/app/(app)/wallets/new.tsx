import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { BottomSheet } from "../../../components/BottomSheet";
import { InputField, SaveButton } from "../../../components/FormKit";
import {
  ErrorState,
  Screen,
  ScreenHeader,
  SectionTitle,
} from "../../../components/SpaceUI";
import { FormError } from "../../../components/TextField";
import {
  financeApi,
  WALLET_TYPE_LABEL,
  WalletType,
} from "../../../lib/finance";
import { digitsOnly, formatMoney, groupThousands } from "../../../lib/format";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../../../lib/theme";
import { formErrorMessage } from "../../../lib/validation";

const TYPES = Object.keys(WALLET_TYPE_LABEL) as WalletType[];

// Sama dengan layar Dompet
const R = 4;
const FIELD_H = 40;

type McIcon = ComponentProps<typeof MaterialCommunityIcons>["name"];

const TYPE_ICON: Record<string, McIcon> = {
  CASH: "cash",
  BANK: "bank-outline",
  EWALLET: "wallet-outline",
  CREDIT_CARD: "credit-card-outline",
  PAYLATER: "calendar-clock-outline",
  SAVINGS: "piggy-bank-outline",
  INVESTMENT: "chart-line",
  OTHER: "wallet-outline",
};
const iconFor = (t: WalletType): McIcon => TYPE_ICON[t] ?? "wallet-outline";

/* ---------- Pilihan jenis dompet ---------- */
function TypeField({
  type,
  onPress,
}: {
  type: WalletType;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>Jenis dompet</Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Jenis dompet: ${WALLET_TYPE_LABEL[type]}. Ketuk untuk mengubah`}
        style={({ pressed }) => [styles.fieldBox, pressed && { opacity: 0.8 }]}
      >
        <MaterialCommunityIcons
          name={iconFor(type)}
          size={20}
          color={colors.ink}
        />
        <Text style={styles.typeFieldValue} numberOfLines={1}>
          {WALLET_TYPE_LABEL[type]}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}

function TypeRow({
  type,
  selected,
  onPress,
}: {
  type: WalletType;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.typeRow,
        selected && styles.typeRowActive,
        pressed && { opacity: 0.8 },
      ]}
    >
      <MaterialCommunityIcons
        name={iconFor(type)}
        size={22}
        color={selected ? colors.primary : colors.ink}
        style={styles.typeRowIcon}
      />
      <Text
        style={[styles.typeRowLabel, selected && { color: colors.primary }]}
        numberOfLines={1}
      >
        {WALLET_TYPE_LABEL[type]}
      </Text>
      <Ionicons
        name={selected ? "checkmark-circle" : "ellipse-outline"}
        size={22}
        color={selected ? colors.primary : colors.line}
      />
    </Pressable>
  );
}

export default function NewWalletScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();
  const [type, setType] = useState<WalletType>("CASH");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [balanceText, setBalanceText] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  if (!active || !hasRole(active.role, "MEMBER")) {
    return (
      <Screen>
        <ScreenHeader title="Tambah dompet" />
        <ErrorState message="Anda tidak punya izin menambah dompet di space ini." />
      </Screen>
    );
  }

  const isDebtType = type === "CREDIT_CARD" || type === "PAYLATER";
  const showInstitution = type === "BANK" || type === "EWALLET" || isDebtType;

  const amount = Number(digitsOnly(balanceText)) || 0;
  const previewValue = isDebtType ? -amount : amount;

  async function onSubmit() {
    if (submitting || !active) return;
    const trimmed = name.trim();
    if (!trimmed) return setNameError("Masukkan nama dompet");
    setNameError(undefined);
    setFormError(undefined);

    setSubmitting(true);
    try {
      await financeApi.createWallet(active.id, {
        name: trimmed,
        type,
        initialBalance: isDebtType ? -amount : amount,
        ...(institution.trim() ? { institution: institution.trim() } : {}),
      });
      router.back();
    } catch (e) {
      setFormError(formErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen
      footer={
        <SaveButton title="Simpan" onPress={onSubmit} loading={submitting} />
      }
    >
      <ScreenHeader title="Tambah dompet" subtitle={`Di ${active.name}`} />
      <FormError message={formError} />

      {/* Pratinjau: gaya sama dengan kartu utama detail dompet */}
      <View
        style={styles.hero}
        accessible
        accessibilityLabel="Pratinjau dompet"
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <MaterialCommunityIcons
              name={iconFor(type)}
              size={15}
              color={colors.onPrimary}
            />
            <Text style={styles.heroBadgeText} numberOfLines={1}>
              {institution.trim() || WALLET_TYPE_LABEL[type]}
            </Text>
          </View>
          <Text style={styles.heroNote}>
            {isDebtType ? "Tagihan saat ini" : "Saldo"}
          </Text>
        </View>

        <View style={{ gap: 2 }}>
          <Text style={styles.heroLabel} numberOfLines={1}>
            {name.trim() || "Nama dompet"}
          </Text>
          <Text
            style={styles.heroBalance}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatMoney(previewValue, "IDR")}
          </Text>
        </View>
      </View>

      {/* Detail */}
      <View style={styles.section}>
        <SectionTitle>Detail</SectionTitle>
        <View style={styles.card}>
          <TypeField type={type} onPress={() => setPickerOpen(true)} />

          <InputField
            label="Nama dompet"
            placeholder={type === "CASH" ? "Tunai" : "Contoh: BCA Utama"}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setNameError(undefined);
            }}
            error={nameError}
            maxLength={40}
          />

          {showInstitution ? (
            <InputField
              label="Nama institusi (opsional)"
              placeholder={type === "EWALLET" ? "Contoh: GoPay" : "Contoh: BCA"}
              value={institution}
              onChangeText={setInstitution}
              maxLength={40}
            />
          ) : null}

          <InputField
            label={
              isDebtType
                ? "Tagihan saat ini (opsional)"
                : "Saldo awal (opsional)"
            }
            prefix="Rp"
            placeholder="0"
            value={groupThousands(digitsOnly(balanceText))}
            onChangeText={(v) => setBalanceText(digitsOnly(v))}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={18}
          />
        </View>
      </View>

      <BottomSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Jenis Dompet"
        subtitle="Pilih jenis yang paling sesuai"
      >
        <View style={styles.typeList} accessibilityRole="radiogroup">
          {TYPES.map((t) => (
            <TypeRow
              key={t}
              type={t}
              selected={t === type}
              onPress={() => {
                setType(t);
                setPickerOpen(false);
              }}
            />
          ))}
        </View>
      </BottomSheet>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: space.sm },

    /* pratinjau: sama dengan hero di detail dompet */
    hero: {
      padding: space.md + 2,
      gap: space.md + 2,
      borderRadius: R,
      backgroundColor: c.primary,
    },
    heroTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.sm,
    },
    heroBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      maxWidth: "70%",
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: R,
      backgroundColor: withAlpha(c.onPrimary, 0.16),
    },
    heroBadgeText: {
      flexShrink: 1,
      fontSize: 12,
      fontWeight: "600",
      color: c.onPrimary,
    },
    heroLabel: { fontSize: 12, color: withAlpha(c.onPrimary, 0.7) },
    heroBalance: {
      fontSize: 28,
      lineHeight: 34,
      fontWeight: "700",
      letterSpacing: -0.5,
      color: c.onPrimary,
    },
    heroNote: { fontSize: 11, color: withAlpha(c.onPrimary, 0.7) },

    /* kartu umum */
    card: {
      gap: space.md,
      padding: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },

    /* field jenis dompet */
    fieldLabel: { fontSize: 14, fontWeight: "600", color: c.ink },
    fieldBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      minHeight: FIELD_H,
      paddingHorizontal: space.md,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    typeFieldValue: { flex: 1, fontSize: 14, color: c.ink },

    /* sheet jenis dompet */
    typeList: { gap: space.sm },
    typeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm + 2,
      padding: space.sm + 2,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    typeRowActive: {
      borderColor: c.primary,
      backgroundColor: c.paper,
    },
    typeRowIcon: { width: 28, textAlign: "center" },
    typeRowLabel: {
      flex: 1,
      fontSize: 14,
      fontWeight: "600",
      color: c.ink,
    },
  });
