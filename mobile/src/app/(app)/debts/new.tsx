import { router } from "expo-router";
import { useState } from "react";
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
        <ScreenHeader title="Tambah catatan" />
        <ErrorState message="Anda tidak punya izin membuat catatan di space ini." />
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
    if (!name.trim()) return setNameError("Isi nama pihak terkait");
    setNameError(undefined);
    if (principal <= 0) return setPrincipalError("Masukkan nominal pokok");
    setPrincipalError(undefined);
    if (remaining !== undefined && remaining > principal) {
      return setRemainingError("Sisa tidak boleh melebihi pokok");
    }
    setRemainingError(undefined);
    if (dueText && !DATE_RE.test(dueText)) {
      return setDueError("Format TTTT-BB-HH, mis. 2026-12-31");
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
        <SaveButton title="Simpan" onPress={onSubmit} loading={submitting} />
      }
    >
      <ScreenHeader title="Tambah catatan" subtitle={`Di ${active.name}`} />
      <FormError message={formError} />

      <View style={styles.section}>
        <SectionTitle>Detail</SectionTitle>
        <View style={styles.card}>
          <View style={{ gap: 6 }}>
            <Text style={styles.fieldLabel}>Jenis</Text>
            <View style={styles.segments} accessibilityRole="radiogroup">
              {TYPES.map((t) => {
                const selected = t === type;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setType(t)}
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
                      {DEBT_TYPE_LABEL[t]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <InputField
            label={type === "DEBT" ? "Berutang kepada" : "Piutang dari"}
            placeholder="Nama orang atau lembaga"
            value={name}
            onChangeText={(v) => {
              setName(v);
              setNameError(undefined);
            }}
            error={nameError}
            maxLength={80}
          />
          <InputField
            label="Nominal pokok"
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
            label="Sisa saat ini (opsional)"
            prefix="Rp"
            placeholder="Kosongkan jika belum dibayar sama sekali"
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
            label="Jatuh tempo (opsional)"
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
            label="Catatan (opsional)"
            placeholder="Mis. cicilan motor"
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
