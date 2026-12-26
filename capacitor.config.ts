import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.greenwoods.pms",
  appName: "Green Woods PMS",
  webDir: "android-shell",
  server: {
    url: "https://green-woods-pms-rvms.vercel.app",
    cleartext: false,
  },
};

export default config;
