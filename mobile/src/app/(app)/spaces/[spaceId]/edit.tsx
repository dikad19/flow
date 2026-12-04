import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { InputField, SaveButton } from "../../../../components/FormKit";
import {
  Card,
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
  SectionTitle,
} from "../../../../components/SpaceUI";
import { FormError } from "../../../../components/TextField";
import { hasRole, spacesApi } from "../../../../lib/spaces";
import { space } from "../../../../lib/theme";
import { useLoad } from "../../../../lib/useLoad";
import { formErrorMessage } from "../../../../lib/validation";

// Sama dengan /wallets/new
const R = 6;

export default function EditSpaceScreen() {
  const { t } = useTranslation();
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const { data, error, loading, retry } = useLoad(() => spacesApi.get(spaceId));

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  // Isi form sekali saja; refetch saat fokus tidak boleh menimpa ketikan
  useEffect(() => {
    if (data && !loaded) {
      setName(data.name);
      setDescription(data.description ?? "");
      setLoaded(true);
    }
  }, [data, loaded]);

  if (loading || (data && !loaded)) {
    return (
      <Screen>
        <ScreenHeader title={t("editSpace.title")} />
        <Loading />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <ScreenHeader title={t("editSpace.title")} />
        <ErrorState
          message={error?.message ?? t("spaceDetail.loadFailed")}
          onRetry={retry}
        />
      </Screen>
    );
  }
  if (!hasRole(data.myRole, "ADMIN")) {
    return (
      <Screen>
        <ScreenHeader title={t("editSpace.title")} />
        <ErrorState message={t("editSpace.noPermission")} />
      </Screen>
    );
  }

  async function onSubmit() {
    if (submitting) return;
    const trimmed = name.trim();
    if (!trimmed) return setNameError(t("editSpace.errName"));
    setNameError(undefined);
    setFormError(undefined);

    setSubmitting(true);
    try {
      // emoji tidak dikirim, jadi nilai yang sudah ada tidak berubah
      await spacesApi.update(spaceId, {
        name: trimmed,
        description: description.trim() || null,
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
          title={t("editSpace.save")}
          onPress={onSubmit}
          loading={submitting}
        />
      }
    >
      <ScreenHeader
        title={t("editSpace.title")}
        subtitle={t("editSpace.subtitle", {
          name: data.name,
          interpolation: { escapeValue: false },
        })}
      />
      <FormError message={formError} />

      <View style={{ gap: space.sm }}>
        <SectionTitle>{t("editSpace.info")}</SectionTitle>
        <Card style={{ gap: space.md, borderRadius: R }}>
          <InputField
            label={t("editSpace.name.label")}
            placeholder={t("editSpace.name.placeholder")}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setNameError(undefined);
            }}
            error={nameError}
            maxLength={60}
            returnKeyType="next"
          />
          <InputField
            label={t("editSpace.description.label")}
            placeholder={t("editSpace.description.placeholder")}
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
