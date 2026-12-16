import { router, useLocalSearchParams } from "expo-router"; // BARU: useLocalSearchParams
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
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
const iconFor = (wt: WalletType): McIcon => TYPE_ICON[wt] ?? "wallet-outline";

/** Label jenis dompet mengikuti bahasa aktif; fallback ke label bawaan. */
function useTypeLabel() {
  const { t } = useTranslation();
  return (type: WalletType) =>
    t(`wallet.type.${type}`, { defaultValue: WALLET_TYPE_LABEL[type] });
}

/* ---------- Pilihan jenis dompet ---------- */
function TypeField({
  type,
  onPress,
}: {
  type: WalletType;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const typeLabel = useTypeLabel();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{t("newWallet.typeLabel")}</Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t("newWallet.typeA11y", {
          type: typeLabel(type),
          interpolation: { escapeValue: false },
        })}
        style={({ pressed }) => [styles.fieldBox, pressed && { opacity: 0.8 }]}
      >
        <MaterialCommunityIcons
          name={iconFor(type)}
          size={20}
          color={colors.ink}
        />
        <Text style={styles.typeFieldValue} numberOfLines={1}>
          {typeLabel(type)}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={18} color={colors.muted} />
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
  const typeLabel = useTypeLabel();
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
        {typeLabel(type)}
      </Text>
      <MaterialCommunityIcons
        name={selected ? "check-circle" : "circle-outline"}
        size={22}
        color={selected ? colors.primary : colors.line}
      />
    </Pressable>
  );
}

// BARU: parameter route bisa string atau array string
const firstParam = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

export default function NewWalletScreen() {
  const { t } = useTranslation();
  const typeLabel = useTypeLabel();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();

  // BARU: nilai awal dari hasil scan (/wallets/new?name=GoPay&type=EWALLET)
  const params = useLocalSearchParams<{
    name?: string | string[];
    type?: string | string[];
  }>();
  const presetName = (firstParam(params.name) ?? "").trim().slice(0, 40);
  const presetTypeRaw = firstParam(params.type);
  const presetType = TYPES.includes(presetTypeRaw as WalletType)
    ? (presetTypeRaw as WalletType)
    : "CASH";

  const [type, setType] = useState<WalletType>(presetType); // BARU
  const [pickerOpen, setPickerOpen] = useState(false);
  const [name, setName] = useState(presetName); // BARU
  const [institution, setInstitution] = useState("");
  const [balanceText, setBalanceText] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  if (!active || !hasRole(active.role, "MEMBER")) {
    return (
      <Screen>
        <ScreenHeader title={t("newWallet.title")} />
        <ErrorState message={t("newWallet.noPermission")} />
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
    if (!trimmed) return setNameError(t("newWallet.errName"));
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
        <SaveButton
          title={t("common.save")}
          onPress={onSubmit}
          loading={submitting}
        />
      }
    >
      <ScreenHeader
        title={t("newWallet.title")}
        subtitle={t("newWallet.subtitle", {
          name: active.name,
          interpolation: { escapeValue: false },
        })}
      />
      <FormError message={formError} />

      {/* Pratinjau: gaya sama dengan kartu utama detail dompet */}
      <View
        style={styles.hero}
        accessible
        accessibilityLabel={t("newWallet.previewA11y")}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <MaterialCommunityIcons
              name={iconFor(type)}
              size={15}
              color={colors.onPrimary}
            />
            <Text style={styles.heroBadgeText} numberOfLines={1}>
              {institution.trim() || typeLabel(type)}
            </Text>
          </View>
          <Text style={styles.heroNote}>
            {isDebtType ? t("walletDetail.currentBill") : t("wallets.balance")}
          </Text>
        </View>

        <View style={{ gap: 2 }}>
          <Text style={styles.heroLabel} numberOfLines={1}>
            {name.trim() || t("newWallet.nameLabel")}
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
        <SectionTitle>{t("newWallet.detail")}</SectionTitle>
        <View style={styles.card}>
          <TypeField type={type} onPress={() => setPickerOpen(true)} />

          <InputField
            label={t("newWallet.nameLabel")}
            placeholder={
              type === "CASH"
                ? t("newWallet.nameCashPlaceholder")
                : t("newWallet.namePlaceholder")
            }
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
              label={t("newWallet.institutionLabel")}
              placeholder={
                type === "EWALLET"
                  ? t("newWallet.institutionEwalletPlaceholder")
                  : t("newWallet.institutionPlaceholder")
              }
              value={institution}
              onChangeText={setInstitution}
              maxLength={40}
            />
          ) : null}

          <InputField
            label={
              isDebtType
                ? t("newWallet.debtLabel")
                : t("newWallet.balanceLabel")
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
        title={t("newWallet.pickerTitle")}
        subtitle={t("newWallet.pickerSubtitle")}
      >
        <View style={styles.typeList} accessibilityRole="radiogroup">
          {TYPES.map((wt) => (
            <TypeRow
              key={wt}
              type={wt}
              selected={wt === type}
              onPress={() => {
                setType(wt);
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
