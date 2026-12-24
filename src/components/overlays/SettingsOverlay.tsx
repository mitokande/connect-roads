import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";

import appConfig from "../../../app.json";
import { privacyOptionsRequired, showPrivacyOptions } from "../../ads";
import { DEBUG_TOOLS } from "../../debug";
import type { Progress } from "../../game/progress";
import { haptics } from "../../haptics";
import { sound } from "../../sound";
import { font, radius, theme } from "../../theme";
import { Button, pressed } from "../ui/Button";
import { ModalCard } from "../ui/Card";
import { Shade } from "../ui/Shade";
import { Text } from "../ui/Text";
import { ToySwitch } from "../ui/ToySwitch";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/**
 * Hosted with the support page beside it, which is also the store's support URL.
 * App Review wants the policy reachable from inside the app, not only the listing.
 */
const PRIVACY_POLICY_URL = "https://mithatck.com/apps/connectroads/privacy-policy.html";

export function SettingsOverlay({
  progress,
  onPatch,
  onReset,
  onTutorial,
  onClose,
}: {
  progress: Progress;
  onPatch: (fields: Partial<Progress>) => void;
  onReset: () => void;
  /** Play the hand-guided tutorial again. */
  onTutorial: () => void;
  onClose: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  // Only where the law owes the player a way back to their ad consent, and only
  // once Google has said so — see `src/ads.ts`.
  const [privacy, setPrivacy] = useState(false);
  useEffect(() => {
    let live = true;
    privacyOptionsRequired().then((on) => live && setPrivacy(on));
    return () => {
      live = false;
    };
  }, []);

  return (
    <ModalCard icon="tools" title="Settings" maxWidth={380} toEnd={confirming} onClose={onClose}>
      <Group>
        <Toggle
          icon="volume-high"
          label="Sound"
          on={progress.sound}
          onChange={(on) => {
            sound.setEnabled(on);
            // Each switch proves itself: "on" is answered with the thing it turns on.
            if (on) sound.press();
            onPatch({ sound: on });
          }}
        />
        <Toggle
          icon="musical-notes"
          label="Music"
          on={progress.music}
          onChange={(on) => {
            sound.setMusic(on);
            onPatch({ music: on });
          }}
        />
        <Toggle
          icon="phone-portrait"
          label="Vibration"
          on={progress.haptics}
          onChange={(on) => {
            haptics.setEnabled(on);
            if (on) haptics.tap();
            onPatch({ haptics: on });
          }}
        />
      </Group>

      <Group>
        <Link icon="school" label="Play the tutorial" onPress={onTutorial} />
        <Link
          icon="document-text"
          label="Privacy policy"
          away
          onPress={() => {
            Linking.openURL(PRIVACY_POLICY_URL).catch(() => {});
          }}
        />
        {privacy ? (
          <Link
            icon="shield-checkmark"
            label="Privacy options"
            onPress={() => {
              showPrivacyOptions();
            }}
          />
        ) : null}
      </Group>

      {DEBUG_TOOLS ? (
        <Group>
          <Toggle
            icon="bug"
            label="Open every level"
            tone={theme.danger}
            on={!!progress.openAll}
            onChange={(on) => onPatch({ openAll: on })}
          />
        </Group>
      ) : null}

      <Group>
        {confirming ? (
          <View style={styles.confirm}>
            <Text style={styles.confirmText}>
              Erase every level, star and saved board, and start again from level 1?
            </Text>
            <View style={styles.answers}>
              <Button label="Keep it all" onPress={() => setConfirming(false)} style={{ flex: 1 }} />
              <Button
                label="Erase"
                tone="danger"
                onPress={() => {
                  onReset();
                  onClose();
                }}
              />
            </View>
          </View>
        ) : (
          <Link icon="trash" label="Reset progress" tone={theme.danger} onPress={() => setConfirming(true)} />
        )}
      </Group>

      {/* The first thing a support email needs to know. */}
      <Text style={styles.version}>Version {appConfig.expo.version}</Text>
    </ModalCard>
  );
}

/** Rows that belong together, in one hollow of the card, with a line between each two. */
function Group({ children }: { children: React.ReactNode }) {
  const rows = React.Children.toArray(children);
  return (
    <View style={styles.group}>
      {rows.map((row, i) => (
        <React.Fragment key={i}>
          {i ? <View style={styles.rule} /> : null}
          {row}
        </React.Fragment>
      ))}
    </View>
  );
}

/** A switch, thrown by pressing anywhere on its row. */
function Toggle({
  icon,
  label,
  tone,
  on,
  onChange,
}: {
  icon: IconName;
  label: string;
  tone?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={() => onChange(!on)}
      style={({ pressed: down }) => [styles.row, down && styles.rowDown]}
    >
      <Badge icon={icon} tone={tone} />
      <Text style={styles.rowLabel}>{label}</Text>
      <ToySwitch on={on} color={tone} />
    </Pressable>
  );
}

/** A row that goes somewhere, or — `away` — out of the app. */
function Link({
  icon,
  label,
  tone,
  away = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  tone?: string;
  away?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={away ? "link" : "button"}
      accessibilityLabel={label}
      onPress={pressed(onPress)}
      style={({ pressed: down }) => [styles.row, down && styles.rowDown]}
    >
      <Badge icon={icon} tone={tone} />
      <Text style={[styles.rowLabel, tone === theme.danger && { color: theme.dangerDark }]}>{label}</Text>
      <Ionicons name={away ? "open-outline" : "chevron-forward"} size={away ? 20 : 22} color={theme.textDim} />
    </Pressable>
  );
}

/** What a row is about, on a disc: teal, unless the row is one to be careful with. */
function Badge({ icon, tone = theme.teal }: { icon: IconName; tone?: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: tone }]}>
      <Shade round />
      <Ionicons name={icon} size={18} color={theme.onAccent} />
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    backgroundColor: theme.panelWell,
    borderRadius: radius.md + 4,
    borderWidth: 1.5,
    borderColor: theme.panelLine,
    marginBottom: 12,
    overflow: "hidden",
  },
  rule: { height: 1.5, marginLeft: 58, backgroundColor: theme.panelLine },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, paddingHorizontal: 12 },
  rowDown: { backgroundColor: theme.panelLine },
  badge: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, fontSize: 17, fontFamily: font.semi, color: theme.text },
  version: { color: theme.textDim, fontFamily: font.medium, fontSize: 13, textAlign: "center" },
  confirm: { padding: 14 },
  confirmText: { fontSize: 15.5, fontFamily: font.medium, color: theme.text, lineHeight: 21 },
  answers: { flexDirection: "row", gap: 10, marginTop: 12 },
});
