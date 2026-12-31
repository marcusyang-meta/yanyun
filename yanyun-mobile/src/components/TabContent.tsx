// Tab content transition: remounting on tab key slides the new
// section in from the direction of travel with a fade, matching
// the tab bar lens glide instead of a hard cut.
import React from 'react';
import { Animated } from 'react-native';

export function TabContent({ tabKey, index, children }: {
  tabKey: string;
  index: number;
  children: React.ReactNode;
}) {
  const prev = React.useRef(index);
  const anim = React.useRef(new Animated.Value(1)).current;
  const dir = index >= prev.current ? 1 : -1;
  React.useEffect(() => {
    prev.current = index;
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1, duration: 240, useNativeDriver: true,
    }).start();
  }, [tabKey, index, anim]);
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: anim,
        transform: [{
          translateX: anim.interpolate({
            inputRange: [0, 1], outputRange: [24 * dir, 0],
          }),
        }],
      }}
    >
      {children}
    </Animated.View>
  );
}
