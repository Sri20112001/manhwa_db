import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

export async function isBiometricAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    if (!hasHardware) return false;
    return await LocalAuthentication.isEnrolledAsync();
  } catch {
    return false;
  }
}

export async function authenticateWithBiometrics(
  promptMessage = 'Unlock InkShelf',
): Promise<{ ok: boolean; error?: string }> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return { ok: true };
  }
  try {
    const available = await isBiometricAvailable();
    if (!available) {
      return { ok: false, error: 'No biometric credentials enrolled on this device.' };
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      fallbackLabel: 'Use device passcode',
      cancelLabel: 'Cancel',
    });
    return result.success
      ? { ok: true }
      : { ok: false, error: result.error ?? 'Authentication cancelled' };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Biometric authentication failed',
    };
  }
}
