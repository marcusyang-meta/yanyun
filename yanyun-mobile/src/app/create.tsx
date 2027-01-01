import { LoginGate } from '../screens/LoginScreen';
import React from 'react';
import CreateGuildScreen from '../screens/CreateGuildScreen';

// Create-guild push page (mobile form of Web /create).
export default function Create() {
  return <LoginGate page="create"><CreateGuildScreen /></LoginGate>;
}
