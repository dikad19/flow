import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { InputField, SaveButton } from "../../../components/FormKit";
import {
  Card,
  Screen,
  ScreenHeader,
  SectionTitle,
} from "../../../components/SpaceUI";
import { FormError } from "../../../components/TextField";
import { CreateSpaceInput, spacesApi } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../lib/theme";
import { formErrorMessage } from "../../../lib/validation";

// Sama dengan /wallets/new: satu ukuran untuk semua field, kartu, dan tombol
const R = 6;

type Errors = { name?: string; form?: string };
type NewType = CreateSpaceInput["type"];
type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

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
      icon: "account-group-outline",
    },
  ];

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
      <View style={[styles.typeIcon, selected && styles.typeIconActive]}>
        <MaterialCommunityIcons
          name={item.icon}
          size={20}
          color={selected ? colors.onPrimary : colors.primary}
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
      <MaterialCommunityIcons
        name={selected ? "check-circle" : "circle-outline"}
        size={22}
        color={selected ? colors.primary : colors.line}
      />
    </Pressable>
  );
}

export default function NewSpaceScreen() {
  const styles = useThemedStyles(createStyles);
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

const createStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: space.sm },

    /* jenis space */
    typeList: { gap: space.sm },
    typeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm + 4,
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
    typeIcon: {
      width: 36,
      height: 36,
      borderRadius: R,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.paper,
    },
    typeIconActive: { backgroundColor: c.primary },
    typeLabel: { fontSize: 15, fontWeight: "600", color: c.ink },
    typeHint: { fontSize: 12, color: c.muted },
  });
