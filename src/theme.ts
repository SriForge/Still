// Warm paper and deep evergreen keep long sessions comfortable in either theme.
export const light = {
  bg: "#F6F3EC",
  surface: "#FFFEFA",
  ink: "#20392F",
  muted: "#606E64",
  faint: "#778378",
  primary: "#244E3D",
  onPrimary: "#FFFFFF",
  wash: "#E7EDE3",
  border: "#DFE3D8",
  accent: "#91633B",
  accentWash: "#F0E6D7",
  soft: "#ECEEE6",
  danger: "#A04135",
  dark: false,
};
export const dark: typeof light = {
  bg: "#111E19",
  surface: "#1A2B23",
  ink: "#F1F1E7",
  muted: "#B4C2B5",
  faint: "#92A495",
  primary: "#C5D9B5",
  onPrimary: "#182E21",
  wash: "#293F30",
  border: "#35493B",
  accent: "#DCC09A",
  accentWash: "#3B3428",
  soft: "#203329",
  danger: "#F2AA9E",
  dark: true,
};
export type Palette = typeof light;
