import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  Card,
  Screen,
  ScreenHeader,
  SectionTitle,
} from "../../../components/SpaceUI";
import { FormError } from "../../../components/TextField";
import { CreateSpaceInput, spacesApi } from "../../../lib/spaces";
import { colors, space } from "../../../lib/theme";
import { formErrorMessage } from "../../../lib/validation";

// Sama dengan /wallets/new: satu ukuran untuk semua field, kartu, dan tombol
const R = 6;
const FIELD_H = 40;
const webNoOutline = Platform.select({
  web: { outlineStyle: "none" } as object,
});

type Errors = { name?: string; form?: string };
type NewType = CreateSpaceInput["type"];
type IconName = keyof typeof Ionicons.glyphMap;

const TYPES: { value: NewType; label: string; hint: string; icon: IconName }[] =
  [
    {
      value: "COUPLE",
      label: "Pasangan",
      hint: "Keuangan berdua",
      icon: "heart-outline",
    },
    {
      value: "FAMILY",
      label: "Keluarga",
      hint: "Untuk seluruh anggota keluarga",
      icon: "home-outline",
    },
    {
      value: "CUSTOM",
      label: "Lainnya",
      hint: "Kelompok atau kebutuhan lain",
      icon: "people-outline",
    },
  ];

/* ---------- Field teks ---------- */
function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  maxLength,
  error,
  multiline,
  returnKeyType,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  maxLength?: number;
  error?: string;
  multiline?: boolean;
  returnKeyType?: "next" | "done";
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View
        style={[
          styles.fieldBox,
          multiline && styles.fieldBoxMulti,
          focused && { borderColor: colors.primary },
          !!error && { borderColor: colors.error },
        ]}
      >
        <TextInput
          style={[styles.fieldInput, multiline && styles.fieldInputMulti]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          maxLength={maxLength}
          multiline={multiline}
          returnKeyType={returnKeyType}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
        />
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

/* ---------- Baris jenis space ---------- */
function TypeRow({
  item,
  selected,
  onPress,
}: {
  item: (typeof TYPES)[number];
  selected: boolean;
  onPress: () => void;
}) {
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
      <View style={[styles.typeIcon, selected && styles.typeIconActive]}>
        <Ionicons
          name={item.icon}
          size={20}
          color={selected ? "#FFFFFF" : colors.primary}
        />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text
          style={[styles.typeLabel, selected && { color: colors.primary }]}
          numberOfLines={1}
        >
          {item.label}
        </Text>
        <Text style={styles.typeHint} numberOfLines={1}>
          {item.hint}
        </Text>
      </View>
      <Ionicons
        name={selected ? "checkmark-circle" : "ellipse-outline"}
        size={22}
        color={selected ? colors.primary : colors.line}
      />
    </Pressable>
  );
}

/* ---------- Tombol simpan (footer) ---------- */
function SaveButton({
  title,
  onPress,
  loading,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.saveBtn,
        (pressed || loading) && { opacity: 0.7 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text style={styles.saveText}>{title}</Text>
      )}
    </Pressable>
  );
}

export default function NewSpaceScreen() {
  const [type, setType] = useState<NewType>("COUPLE");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    if (submitting) return;

    const trimmedName = name.trim();
    if (!trimmedName) return setErrors({ name: "Masukkan nama space" });
    if (trimmedName.length > 60)
      return setErrors({ name: "Nama maksimal 60 karakter" });
    setErrors({});

    const input: CreateSpaceInput = { name: trimmedName, type };
    if (description.trim()) input.description = description.trim();

    setSubmitting(true);
    try {
      const created = await spacesApi.create(input);
      router.replace({
        pathname: "/spaces/[spaceId]",
        params: { spaceId: created.id },
      });
    } catch (e) {
      setErrors({ form: formErrorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen
      footer={
        <SaveButton
          title="Buat space"
          onPress={onSubmit}
          loading={submitting}
        />
      }
    >
      <ScreenHeader
        title="Buat space"
        subtitle="Space adalah tempat keuangan bersama. Anda bisa mengundang anggota setelah dibuat."
      />
      <FormError message={errors.form} />

      <View style={styles.section}>
        <SectionTitle>Jenis space</SectionTitle>
        <View style={styles.typeList} accessibilityRole="radiogroup">
          {TYPES.map((t) => (
            <TypeRow
              key={t.value}
              item={t}
              selected={t.value === type}
              onPress={() => setType(t.value)}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <SectionTitle>Detail</SectionTitle>
        <Card style={{ gap: space.md, borderRadius: R }}>
          <InputField
            label="Nama"
            placeholder={
              type === "COUPLE"
                ? "Contoh: Kami berdua"
                : "Contoh: Keluarga Budi"
            }
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (errors.name || errors.form) setErrors({});
            }}
            error={errors.name}
            maxLength={60}
            returnKeyType="next"
          />
          <InputField
            label="Deskripsi (opsional)"
            placeholder="Untuk apa space ini dipakai"
            value={description}
            onChangeText={setDescription}
            maxLength={200}
            multiline
          />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },

  /* field */
  fieldLabel: { fontSize: 14, fontWeight: "600", color: colors.ink },
  fieldBox: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: FIELD_H,
    paddingHorizontal: space.md,
    borderRadius: R,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  fieldBoxMulti: { alignItems: "flex-start" },
  fieldInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    color: colors.ink,
    paddingVertical: 0,
    ...webNoOutline,
  },
  fieldInputMulti: {
    minHeight: 72,
    paddingVertical: 10,
    textAlignVertical: "top",
  },
  fieldError: { fontSize: 12, color: colors.error },

  /* jenis space */
  typeList: { gap: space.sm },
  typeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm + 4,
    padding: space.sm + 2,
    borderRadius: R,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  typeRowActive: {
    borderColor: colors.primary,
    backgroundColor: colors.paper,
  },
  typeIcon: {
    width: 36,
    height: 36,
    borderRadius: R,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
  },
  typeIconActive: { backgroundColor: colors.primary },
  typeLabel: { fontSize: 15, fontWeight: "600", color: colors.ink },
  typeHint: { fontSize: 12, color: colors.muted },

  saveBtn: {
    minHeight: 40,
    borderRadius: R,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  saveText: { fontSize: 14, fontWeight: "500", color: "#FFFFFF" },
});
