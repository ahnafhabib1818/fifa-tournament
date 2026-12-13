import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.kickoff.friendsleague",
  appName: "Kickoff",
  webDir: "dist/public",
  backgroundColor: "#10382B",
  loggingBehavior: "none",
  server: {
    androidScheme: "https",
  },
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
