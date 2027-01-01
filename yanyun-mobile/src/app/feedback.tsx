import { LoginGate } from '../screens/LoginScreen';
import React from 'react';
import FeedbackScreen from '../screens/FeedbackScreen';

// Feedback push page (mobile form of the Web Profile feedback view).
export default function Feedback() {
  return <LoginGate page="feedback"><FeedbackScreen /></LoginGate>;
}
