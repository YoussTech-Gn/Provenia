import { StyleSheet, Text, View } from "react-native";

export function Screen() {
  return (
    <View style={styles.box}>
      <Text style={styles.label}>مرحبا بك</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginLeft: 12, paddingRight: 8 },
  label: { textAlign: "left", color: "#445566" },
});
