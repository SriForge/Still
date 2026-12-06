import { requireOptionalNativeModule } from "expo-modules-core";
import type { NativeAlarm } from "./nativeAlarm";
const module = requireOptionalNativeModule<NativeAlarm>("StillAlarm");
export const nativeAlarm = module?.supported ? module : null;
