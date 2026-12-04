import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { InputField, SaveButton } from "../../../components/FormKit";
import {
  ErrorState,
  Screen,
  ScreenHeader,
  SectionTitle,
} from "../../../components/SpaceUI";
import { FormError } from "../../../components/TextField";
import {
  DEBT_TYPE_LABEL,
  financeApi,
  type DebtType,
} from "../../../lib/finance";
import { digitsOnly, groupThousands } from "../../../lib/format";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import { space, useThemedStyles, type Colors } from "../../../lib/theme";
import { formErrorMessage } from "../../../lib/validation";

const R = 4;
const FIELD_H = 40;
const TYPES = Object.keys(DEBT_TYPE_LABEL) as DebtType[];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default function NewDebtScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();

  const [type, setType] = useState<DebtType>("DEBT");
  const [name, setName] = useState("");
  const [principalText, setPrincipalText] = useState("");
  const [remainingText, setRemainingText] = useState("");
  const [dueText, setDueText] = useState("");
  const [note, setNote] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [principalError, setPrincipalError] = useState<string | undefined>();
  const [remainingError, setRemainingError] = useState<string | undefined>();
  const [dueError, setDueError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  if (!active || !hasRole(active.role, "MEMBER")) {
    return (
      <Screen>
        <ScreenHeader title={t("newDebt.title")} />
        <ErrorState message={t("newDebt.noPermission")} />
      </Screen>
    );
  }

  async function onSubmit() {
    if (submitting || !active) return;
    const principal = Number(digitsOnly(principalText)) || 0;
    const remaining = remainingText
      ? Number(digitsOnly(remainingText))
      : undefined;

    setFormError(undefined);
    if (!name.trim()) return setNameError(t("newDebt.errName"));
    setNameError(undefined);
    if (principal <= 0) return setPrincipalError(t("newDebt.errPrincipal"));
    setPrincipalError(undefined);
    if (remaining !== undefined && remaining > principal) {
      return setRemainingError(t("newDebt.errRemaining"));
    }
    setRemainingError(undefined);
    if (dueText && !DATE_RE.test(dueText)) {
      return setDueError(t("newDebt.errDate"));
    }
    setDueError(undefined);

    setSubmitting(true);
    try {
      await financeApi.createDebt(active.id, {
        type,
        counterpartyName: name.trim(),
        principal,
        remaining,
        dueDate: dueText
          ? new Date(`${dueText}T00:00:00`).toISOString()
          : undefined,
        note: note.trim() || undefined,
      });
      if (router.canGoBack()) router.back();
      else router.replace("/debts");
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
        title={t("newDebt.title")}
        subtitle={t("newDebt.subtitle", {
          name: active.name,
          interpolation: { escapeValue: false },
        })}
      />
      <FormError message={formError} />

      <View style={styles.section}>
        <SectionTitle>{t("newDebt.detail")}</SectionTitle>
        <View style={styles.card}>
          <View style={{ gap: 6 }}>
            <Text style={styles.fieldLabel}>{t("newDebt.type")}</Text>
            <View style={styles.segments} accessibilityRole="radiogroup">
              {TYPES.map((dt) => {
                const selected = dt === type;
                return (
                  <Pressable
                    key={dt}
                    onPress={() => setType(dt)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.segment,
                      selected && styles.segmentActive,
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        selected && styles.segmentTextOn,
                      ]}
                    >
                      {t(`debts.type.${dt}`, {
                        defaultValue: DEBT_TYPE_LABEL[dt],
                      })}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <InputField
            label={
              type === "DEBT"
                ? t("newDebt.nameLabelDebt")
                : t("newDebt.nameLabelReceivable")
            }
            placeholder={t("newDebt.namePlaceholder")}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setNameError(undefined);
            }}
            error={nameError}
            maxLength={80}
          />
          <InputField
            label={t("newDebt.principal")}
            prefix="Rp"
            placeholder="0"
            value={groupThousands(digitsOnly(principalText))}
            onChangeText={(v) => {
              setPrincipalText(digitsOnly(v));
              setPrincipalError(undefined);
            }}
            error={principalError}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={16}
          />
          <InputField
            label={t("newDebt.remaining")}
            prefix="Rp"
            placeholder={t("newDebt.remainingPlaceholder")}
            value={groupThousands(digitsOnly(remainingText))}
            onChangeText={(v) => {
              setRemainingText(digitsOnly(v));
              setRemainingError(undefined);
            }}
            error={remainingError}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={16}
          />
          <InputField
            label={t("newDebt.due")}
            placeholder="2026-12-31"
            value={dueText}
            onChangeText={(v) => {
              setDueText(v);
              setDueError(undefined);
            }}
            error={dueError}
            maxLength={10}
          />
          <InputField
            label={t("newDebt.note")}
            placeholder={t("newDebt.notePlaceholder")}
            value={note}
            onChangeText={setNote}
            maxLength={300}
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
    fieldLabel: { fontSize: 14, fontWeight: "600", color: c.ink },
    segments: { flexDirection: "row", gap: space.sm },
    segment: {
      flex: 1,
      minHeight: FIELD_H,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    segmentActive: { borderColor: c.primary, backgroundColor: c.paper },
    segmentText: { fontSize: 13, fontWeight: "600", color: c.muted },
    segmentTextOn: { color: c.primary },
  });
