import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { InputField, SaveButton } from "../../../components/FormKit";
import {
  ErrorState,
  Screen,
  ScreenHeader,
  SectionTitle,
} from "../../../components/SpaceUI";
import { FormError } from "../../../components/TextField";
import { financeApi } from "../../../lib/finance";
import { digitsOnly, groupThousands } from "../../../lib/format";
import { goalIcon } from "../../../lib/goalIcon";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../lib/theme";
import { formErrorMessage } from "../../../lib/validation";

const R = 4;

export default function NewGoalScreen() {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();

  const [name, setName] = useState("");
  const [amountText, setAmountText] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [amountError, setAmountError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  if (!active || !hasRole(active.role, "ADMIN")) {
    return (
      <Screen>
        <ScreenHeader title={t("newGoal.title")} />
        <ErrorState message={t("newGoal.noPermission")} />
      </Screen>
    );
  }

  async function onSubmit() {
    if (submitting || !active) return;
    const targetAmount = Number(digitsOnly(amountText)) || 0;

    setFormError(undefined);
    if (!name.trim()) return setNameError(t("newGoal.errName"));
    setNameError(undefined);
    if (targetAmount <= 0) return setAmountError(t("newGoal.errAmount"));
    setAmountError(undefined);

    setSubmitting(true);
    try {
      // Ikon tidak disimpan: dihitung dari nama target saat ditampilkan
      await financeApi.createGoal(active.id, {
        name: name.trim(),
        targetAmount,
      });
      if (router.canGoBack()) router.back();
      else router.replace("/goals");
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
        title={t("newGoal.title")}
        subtitle={t("newGoal.subtitle", {
          name: active.name,
          interpolation: { escapeValue: false },
        })}
      />
      <FormError message={formError} />

      <View style={styles.section}>
        <SectionTitle>{t("newGoal.detail")}</SectionTitle>
        <View style={styles.card}>
          {/* Pratinjau ikon: berubah mengikuti nama target */}
          <View style={styles.preview}>
            <View style={styles.iconBox}>
              <MaterialCommunityIcons
                name={goalIcon(name)}
                size={22}
                color={c.primary}
              />
            </View>
            <Text style={styles.previewText}>{t("newGoal.iconHint")}</Text>
          </View>

          <InputField
            label={t("newGoal.name")}
            placeholder={t("newGoal.namePlaceholder")}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setNameError(undefined);
            }}
            error={nameError}
            maxLength={60}
          />
          <InputField
            label={t("newGoal.amount")}
            prefix="Rp"
            placeholder="0"
            value={groupThousands(digitsOnly(amountText))}
            onChangeText={(v) => {
              setAmountText(digitsOnly(v));
              setAmountError(undefined);
            }}
            error={amountError}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={16}
          />
        </View>
      </View>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: space.sm },
    card: {
      gap: space.md,
      padding: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    preview: { flexDirection: "row", alignItems: "center", gap: space.md - 2 },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.paper,
    },
    previewText: { flex: 1, fontSize: 12, lineHeight: 17, color: c.muted },
  });
