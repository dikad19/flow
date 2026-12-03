import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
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
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import { space, useThemedStyles, type Colors } from "../../../lib/theme";
import { formErrorMessage } from "../../../lib/validation";

const R = 4;

export default function NewGoalScreen() {
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();

  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🎯");
  const [amountText, setAmountText] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [amountError, setAmountError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  if (!active || !hasRole(active.role, "ADMIN")) {
    return (
      <Screen>
        <ScreenHeader title="Tambah target" />
        <ErrorState message="Hanya pemilik dan admin yang bisa membuat target tabungan." />
      </Screen>
    );
  }

  async function onSubmit() {
    if (submitting || !active) return;
    const targetAmount = Number(digitsOnly(amountText)) || 0;

    setFormError(undefined);
    if (!name.trim()) return setNameError("Isi nama target");
    setNameError(undefined);
    if (targetAmount <= 0) return setAmountError("Masukkan nominal target");
    setAmountError(undefined);

    setSubmitting(true);
    try {
      await financeApi.createGoal(active.id, {
        name: name.trim(),
        emoji: emoji.trim() || undefined,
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
        <SaveButton title="Simpan" onPress={onSubmit} loading={submitting} />
      }
    >
      <ScreenHeader title="Tambah target" subtitle={`Di ${active.name}`} />
      <FormError message={formError} />

      <View style={styles.section}>
        <SectionTitle>Detail</SectionTitle>
        <View style={styles.card}>
          <InputField
            label="Nama target"
            placeholder="Dana darurat, Liburan, ..."
            value={name}
            onChangeText={(v) => {
              setName(v);
              setNameError(undefined);
            }}
            error={nameError}
            maxLength={60}
          />
          <InputField
            label="Emoji"
            placeholder="🎯"
            value={emoji}
            onChangeText={setEmoji}
            maxLength={4}
          />
          <InputField
            label="Nominal target"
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
  });
