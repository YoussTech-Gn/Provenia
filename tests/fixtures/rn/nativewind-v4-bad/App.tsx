import { Alert, Image, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

export function WalletScreen() {
  return (
    <View className="ml-4 mr-2 pl-3 text-start rtl:flex-row bg-white pt-11 absolute bottom-0 start-2 border-s-2 w-fit" style={{ paddingTop: 44 }}>
      <Text allowFontScaling={false} className="text-left" style={styles.label}>مرحبا</Text>
      <Image source={{ uri: "https://example.com/a.png" }} />
      <Pressable className="w-8 h-8">
        <Image source={{ uri: "https://example.com/b.png" }} />
      </Pressable>
      <TextInput />
      <TouchableOpacity onPress={() => Alert.alert("تم", "حفظ")}>
        <Text>حفظ</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginLeft: 8, color: "#112233", textAlign: "left" },
  card: { shadowColor: "#000000" },
});

I18nManager.forceRTL(true);
