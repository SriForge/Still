export type NativeAlarm = {
  supported: boolean;
  requestPermission: () => Promise<boolean>;
  authorized: () => Promise<boolean>;
  sync: (deadline: number | null, mode: string, enabled: boolean) => Promise<void>;
  test: () => Promise<void>;
  stop: () => Promise<void>;
  isRinging: () => Promise<boolean>;
};
export const nativeAlarm: NativeAlarm | null = null;
