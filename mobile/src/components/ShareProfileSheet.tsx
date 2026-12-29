import { useRef, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextProps,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import * as Clipboard from "expo-clipboard";
// SDK 54 ke bawah: import dari "expo-media-library"
import * as MediaLibrary from "expo-media-library/legacy";
import { Avatar } from "./Avatar";
import { BottomSheet } from "./BottomSheet";
import { useColors } from "../lib/theme";
import { canShareDirect, shareDirect, Target } from "../lib/shareTargets";

const DOODLE = require("../../assets/images/auth-doodle/auth-doodle-light.png");
const LOGO = require("../app/logo.png");
const APP_NAME = "Flow";
const IS_WEB = Platform.OS === "web";
const TILE = 250;
const doodleSize = IS_WEB ? DOODLE : Image.resolveAssetSource(DOODLE);
const TILE_H = TILE * (doodleSize?.height / doodleSize?.width || 1);
const BASE_URL = process.env.EXPO_PUBLIC_SHARE_URL;
const CARD = { w: 270, h: 420, outW: 1080, outH: 1680 };
const T = (props: TextProps) => <Text allowFontScaling={false} {...props} />;

type Props = {
  visible: boolean;
  onClose: () => void;
  username: string;
  displayName: string;
  avatarKey: string;
  level?: number;
  totalExp?: number;
  badges?: number;
  levelName?: string;
};

export function ShareProfileSheet(p: Props) {
  const c = useColors();
  const card = useRef<View>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const f = CARD;

  const link = BASE_URL ? `${BASE_URL}/u/${p.username}` : null;
  const handle = `@${p.username}`;
  const fileName = `flow-${p.username}.png`;
  const stats = [
    { label: "Level", value: p.level },
    { label: "Total EXP", value: p.totalExp },
    { label: "Badges", value: p.badges },
  ].filter((x) => x.value !== undefined);

  async function captureWeb() {
    const html2canvas = (await import("html2canvas-pro")).default;
    const canvas = await html2canvas(card.current as unknown as HTMLElement, {
      scale: f.outW / f.w,
      useCORS: true,
      onclone: (doc: Document, el: HTMLElement) => {
        el.querySelectorAll("img").forEach((img) => {
          const bg = img.previousElementSibling as HTMLElement | null;
          if (!bg?.style.backgroundImage) return;
          const size = doc.defaultView?.getComputedStyle(bg).backgroundSize;
          img.style.objectFit = size === "contain" ? "contain" : "cover";
          img.style.opacity = "1";
          img.style.zIndex = "0";
          bg.style.backgroundImage = "none";
        });
      },
    });
    return canvas.toDataURL("image/png");
  }

  const capture = (result: "data-uri" | "tmpfile") =>
    IS_WEB
      ? captureWeb()
      : captureRef(card, {
          format: "png",
          quality: 1,
          width: f.outW,
          height: f.outH,
          result,
        });

  async function run(failText: string, task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      await task();
    } catch (e) {
      const msg = (e as Error)?.message ?? String(e);
      if (
        (e as Error)?.name === "AbortError" ||
        /did not share|cancel/i.test(msg)
      )
        return;
      console.error(failText, e);
      setNote(`${failText}: ${msg}`);
    } finally {
      setBusy(false);
    }
  }

  const copy = () =>
    run("Couldn't copy", async () => {
      await Clipboard.setStringAsync(link ?? handle);
      setNote(link ? "Link copied" : "Username copied");
    });

  const download = () =>
    run("Couldn't download", async () => {
      if (IS_WEB) {
        const a = document.createElement("a");
        a.href = await capture("data-uri");
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setNote("Image downloaded");
        return;
      }
      const { granted } = await MediaLibrary.requestPermissionsAsync(true);
      if (!granted) {
        setNote("Allow photo access in Settings to save the image");
        return;
      }
      const uri = await capture("tmpfile");
      await MediaLibrary.saveToLibraryAsync(
        uri.startsWith("file://") ? uri : `file://${uri}`,
      );
      setNote("Saved to your gallery");
    });

  const share = (target?: Target) =>
    run("Couldn't share", async () => {
      if (target && canShareDirect(target)) {
        await shareDirect(
          target,
          await capture("data-uri"),
          link ?? `Find me on ${APP_NAME}: ${handle}`,
        );
        return;
      }
      await Sharing.shareAsync(await capture("tmpfile"), {
        mimeType: "image/png",
        UTI: "public.png",
      });
    });

  const downloadAction = {
    icon: "download",
    label: "Download",
    color: "#263B63",
    onPress: download,
  } as const;
  const copyAction = {
    icon: "link-variant",
    label: link ? "Copy link" : "Copy name",
    color: "#475569",
    onPress: copy,
  } as const;

  const actions = IS_WEB
    ? [downloadAction, copyAction]
    : ([
        {
          icon: "whatsapp",
          label: "WhatsApp",
          color: "#25D366",
          onPress: () => share("whatsapp"),
        },
        {
          icon: "instagram",
          label: "Stories",
          color: "#D6249F",
          onPress: () => share("instagram"),
        },
        downloadAction,
        copyAction,
        {
          icon: "dots-horizontal",
          label: "More",
          color: "#64748B",
          onPress: () => share(),
        },
      ] as const);

  return (
    <BottomSheet
      visible={p.visible}
      onClose={p.onClose}
      title="Share profile"
      flush
    >
      <View style={s.content}>
        <View style={s.preview}>
          <View
            ref={card}
            collapsable={false}
            style={[s.card, { width: f.w, height: f.h }]}
          >
            <View style={[s.doodle, { width: f.w, height: f.h }]}>
              {Array.from(
                { length: Math.ceil(f.w / TILE) * Math.ceil(f.h / TILE_H) },
                (_, i) => (
                  <Image
                    key={i}
                    source={DOODLE}
                    resizeMode="cover"
                    style={{ width: TILE, height: TILE_H }}
                  />
                ),
              )}
            </View>
            <View style={s.brand}>
              <Image source={LOGO} style={s.logo} resizeMode="contain" />
              <T style={s.brandName}>{APP_NAME}</T>
            </View>

            <View style={s.panel}>
              <View style={s.halo}>
                <Avatar
                  circle
                  avatarKey={p.avatarKey}
                  name={p.displayName}
                  size={72}
                />
              </View>
              <T style={s.name} numberOfLines={1}>
                {p.displayName}
              </T>
              <T style={s.handle} numberOfLines={1}>
                {handle}
              </T>
              {p.levelName ? <T style={s.levelName}>{p.levelName}</T> : null}
              {stats.length ? (
                <View style={s.stats}>
                  {stats.map((x) => (
                    <View key={x.label} style={s.stat}>
                      <T style={s.statValue}>{x.value}</T>
                      <T style={s.statLabel}>{x.label}</T>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>

            <T style={s.cta}>Track it together. Let it flow!</T>
          </View>
        </View>

        {note ? <Text style={[s.note, { color: c.muted }]}>{note}</Text> : null}

        <View style={[s.divider, { backgroundColor: c.line }]} />

        <View style={s.row}>
          {actions.map((x) => (
            <Pressable
              key={x.icon}
              onPress={x.onPress}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={x.label}
              style={({ pressed }) => [
                s.action,
                (pressed || busy) && { opacity: 0.6 },
              ]}
            >
              <View
                style={[
                  s.circle,
                  x.color
                    ? { backgroundColor: x.color }
                    : { borderWidth: 1, borderColor: c.line },
                ]}
              >
                <MaterialCommunityIcons
                  name={x.icon}
                  size={18}
                  color={x.color ? "#FFFFFF" : c.primary}
                />
              </View>
              <Text style={[s.label, { color: c.muted }]} numberOfLines={1}>
                {x.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
}

const s = StyleSheet.create({
  content: { alignItems: "center", gap: 14 },
  row: {
    alignSelf: "stretch",
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },
  panel: {
    width: 230,
    alignItems: "center",
    paddingVertical: 22,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
  },
  stats: { flexDirection: "row", alignSelf: "stretch", marginTop: 18 },
  cta: {
    position: "absolute",
    bottom: 14,
    fontSize: 11,
    fontWeight: "600",
    color: "#202B3E",
  },
  divider: { alignSelf: "stretch", height: 1 },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: "#F5F7FB",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 36,
    overflow: "hidden",
  },
  doodle: {
    position: "absolute",
    top: 0,
    left: 0,
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "flex-start",
    overflow: "hidden",
    opacity: 0.6,
  },
  preview: { borderRadius: 12, overflow: "hidden" },
  brand: {
    position: "absolute",
    top: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  logo: { width: 22, height: 22 },
  brandName: { fontSize: 14, fontWeight: "500", color: "#263B63" },
  halo: {
    padding: 3,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "#263B63",
  },
  name: {
    marginTop: 8,
    fontSize: 18,
    fontWeight: "500",
    color: "#202B3E",
    maxWidth: 200,
  },
  handle: { fontSize: 12, color: "#64748B", maxWidth: 200 },
  levelName: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "600",
    color: "#E0186C",
  },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 16, fontWeight: "500", color: "#263B63" },
  statLabel: { fontSize: 10, color: "#64748B" },
  link: { marginTop: 2, fontSize: 10, color: "#64748B", maxWidth: 240 },
  note: { fontSize: 12, textAlign: "center" },
  action: { alignItems: "center", gap: 6, width: 62, paddingVertical: 4 },
  label: { fontSize: 11 },
});
