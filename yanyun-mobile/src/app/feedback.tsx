import React from 'react';
import { useAccountHardwareBack } from '../useAccountHardwareBack';
import FeedbackScreen from '../screens/FeedbackScreen';

// Feedback push page (mobile form of the Web Profile feedback view).
export default function Feedback() {
  useAccountHardwareBack('feedback');
  return <FeedbackScreen />;
}
