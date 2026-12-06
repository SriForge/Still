import React, { useState } from "react";
import { View } from "react-native";
import { useApp } from "../store";
import { Button, Card, Chip, Icon, Row, Screen, Stepper, Txt } from "./ui";
export default function Onboarding() {
  const { c, dispatch } = useApp();
  const [minutes, setMinutes] = useState(25);
  const [goal, setGoal] = useState(4);
  return (
    <Screen>
      <View style={{ paddingTop: 20, paddingBottom: 32 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 24,
            backgroundColor: c.wash,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 30,
          }}
        >
          <Icon name="sunrise" size={30} color={c.primary} />
        </View>
        <Txt variant="eyebrow">A LITTLE SPACE FOR YOU</Txt>
        <Txt
          variant="title"
          style={{ marginTop: 12, fontSize: 43, lineHeight: 50 }}
        >
          Good things take<Txt>{"\n"}</Txt>a little focus.
        </Txt>
        <Txt style={{ color: c.muted, marginTop: 18 }}>
          Make space for what matters. A quiet timer, a clear intention, and a
          little progress every day.
        </Txt>
      </View>
      <Card>
        <Txt variant="heading">Find your starting rhythm</Txt>
        <Txt variant="small" style={{ marginTop: 6, marginBottom: 18 }}>
          You can change everything later.
        </Txt>
        <Row style={{ flexWrap: "wrap" }}>
          {[10, 25, 50].map((n) => (
            <Chip
              key={n}
              title={`${n} min`}
              selected={minutes === n}
              onPress={() => setMinutes(n)}
            />
          ))}
        </Row>
        <Stepper
          title="Daily intention"
          value={goal}
          max={12}
          onChange={setGoal}
          unit="focus sessions"
        />
        <Txt variant="small" style={{ marginTop: 14 }}>
          That’s {minutes * goal} minutes of space for your priorities.
        </Txt>
      </Card>
      <Txt style={{ marginTop: 18, marginBottom: 12 }}>
        No account needed. Tasks, notes, and reflections stay on this device.
        Voice recording asks for permission only when you use it.
      </Txt>
      <Button
        title="Make a little space"
        icon="arrow-right"
        onPress={() => dispatch({ type: "onboard", goal, minutes })}
        style={{ marginTop: 24 }}
      />
      <Button
        title="Skip for now"
        secondary
        onPress={() => dispatch({ type: "skipOnboard" })}
        style={{ marginTop: 10 }}
      />
      <Txt variant="small" style={{ textAlign: "center", marginTop: 24 }}>
        No account. No pressure. Just a fresh start.
      </Txt>
    </Screen>
  );
}
