import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LOCK_SUPPORTED } from "../../components/AppLock";
import { AuthField } from "../../components/AuthField";
import { Avatar } from "../../components/Avatar";
import { OnboardingLayout } from "../../components/OnboardingLayout";
import { authColors } from "../../components/authTheme";
import { AVATAR_KEYS } from "../../lib/avatars";
import { useAuth } from "../../lib/auth";
import { api, ApiError } from "../../lib/api";
import { formErrorMessage } from "../../lib/validation";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const sanitize = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);

// Onboarding langkah 2: avatar + username
export default function AvatarScreen() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();

  const [avatarKey, setAvatarKey] = useState<string>(
    user?.avatarKey ?? AVATAR_KEYS[0],
  );
  const [username, setUsername] = useState(user?.username ?? "");
  const [usernameError, setUsernameError] = useState<string>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  // "pop" kecil pada preview setiap ganti avatar
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.setValue(0.9);
    Animated.spring(pop, {
      toValue: 1,
      friction: 5,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [avatarKey, pop]);

  async function onNext() {
    if (saving) return;
    if (!USERNAME_RE.test(username)) {
      setUsernameError("Username 3-20 karakter: huruf kecil, angka, atau _");
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      await api("/me/profile", {
        method: "PATCH",
        body: { avatarKey, ...(username !== user?.username && { username }) },
      });
      await refreshUser();
      router.replace(LOCK_SUPPORTED ? "/onboarding/pin" : "/");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setUsernameError("Username sudah dipakai, coba yang lain");
      } else {
        setError(formErrorMessage(e));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <OnboardingLayout
      current="profile"
      title="Pilih avatar"
      subtitle="Pilih avatar dan username. Username dipakai untuk mengundang Anda ke ruang bersama."
      error={error}
      footer={{ label: "Lanjut", onPress: onNext, loading: saving }}
    >
      <View style={styles.preview}>
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          <Avatar avatarKey={avatarKey} name={username} size={160} />
        </Animated.View>
      </View>

      <View style={styles.grid} accessibilityRole="radiogroup">
        {AVATAR_KEYS.map((key) => (
          <AvatarOption
            key={key}
            avatarKey={key}
            selected={key === avatarKey}
            onPress={() => setAvatarKey(key)}
          />
        ))}
      </View>

      <AuthField
        label="Username"
        value={username}
        onChangeText={(v) => {
          setUsername(sanitize(v));
          setUsernameError(undefined);
          setError(undefined);
        }}
        error={usernameError}
        hint="3-20 karakter: huruf kecil, angka, atau _"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        returnKeyType="done"
        onSubmitEditing={onNext}
      />
    </OnboardingLayout>
  );
}

function AvatarOption({
  avatarKey,
  selected,
  onPress,
}: {
  avatarKey: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
    >
      <View style={[styles.option, selected && styles.optionSelected]}>
        <Avatar avatarKey={avatarKey} size={56} />
        {selected && (
          <View style={styles.check}>
            <Ionicons name="checkmark" size={12} color="#FFFFFF" />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: "center", marginBottom: 24 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
    marginBottom: 28,
  },
  option: {
    padding: 3,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "transparent",
  },
  optionSelected: { borderColor: authColors.primary },
  check: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: authColors.primary,
    borderWidth: 2,
    borderColor: authColors.surface,
  },
});
