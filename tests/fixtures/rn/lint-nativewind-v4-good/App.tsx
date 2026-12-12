import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View className="ms-4 me-4 ps-3 pe-3" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <Text>مرحبا بكم في المحفظة اليومية</Text>
      <Pressable accessibilityLabel="إضافة حركة" className="min-w-12 min-h-12">
        <Text>إضافة</Text>
      </Pressable>
    </View>
  );
}
