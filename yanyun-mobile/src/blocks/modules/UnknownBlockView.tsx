import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useBlockStyles } from './styles';
import { countUnknownHit } from '../../infra/blocksTelemetry';

// Placeholder when no @module arm matches (MatchContainer fallback /
// unknown loader reference): the server sent a block type this client
// doesn't know -- only this cell is stubbed, the rest is unaffected.
// Copy is a local host fallback, distinct from the backend copy of the
// server-sent FallbackBlock.
export default function UnknownBlockView() {
  const bs = useBlockStyles();
  useEffect(() => { countUnknownHit(); }, []);
  return (
    <View style={bs.fallback}>
      <Text style={bs.fallbackText}>该内容需要更新 App 后显示</Text>
    </View>
  );
}
