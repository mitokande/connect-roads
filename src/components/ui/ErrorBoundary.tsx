// What the player sees if a screen ever falls over: a sentence and a way back,
// rather than a white page and no app.
//
// Nothing is lost by it. Progress and unfinished boards are written as they
// change, not on the way out, so starting the screens again picks up where they
// were. It uses nothing of the game's own but colours and type — whatever broke
// may be anything else.

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { font, radius, theme } from "../../theme";
import { Text } from "./Text";

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <View style={styles.page}>
        <Text style={styles.title}>Road closed</Text>
        <Text style={styles.body}>
          Something went wrong on our side. Your levels, stars and boards are all safe.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => this.setState({ broken: false })}
          style={styles.button}
        >
          <Text style={styles.label}>Back on the road</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 14,
    backgroundColor: theme.skyLow,
  },
  title: { fontFamily: font.bold, fontSize: 30, color: theme.text },
  body: { fontFamily: font.medium, fontSize: 16, lineHeight: 23, color: theme.text, textAlign: "center", maxWidth: 320 },
  button: {
    marginTop: 8,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: radius.md + 2,
    backgroundColor: theme.accent,
    borderBottomWidth: 5,
    borderBottomColor: theme.accentDark,
  },
  label: { fontFamily: font.bold, fontSize: 18, color: theme.onAccent },
});
