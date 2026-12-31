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
  const [anim] = React.useState(() => new Animated.Value(1));
  const [offset] = React.useState(() => new Animated.Value(0));
  React.useEffect(() => {
    offset.setValue(index >= prev.current ? 1 : -1);
    prev.current = index;
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1, duration: 240, useNativeDriver: true,
    }).start();
  }, [tabKey, index, anim, offset]);
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: anim,
        transform: [{
          translateX: Animated.multiply(offset, anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] })),
        }],
      }}
    >
      {children}
    </Animated.View>
  );
}
