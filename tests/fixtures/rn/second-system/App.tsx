import { Text, View } from "react-native";
import styled from "styled-components/native";

const Row = styled.View``;

export function Screen() {
  return (
    <View className="ms-4 me-2">
      <Row>
        <Text>مرحبا بك في الشاشة</Text>
      </Row>
    </View>
  );
}
