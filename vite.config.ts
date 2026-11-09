import { cloudflare } from "@cloudflare/vite-plugin";
import vinext from "vinext";
import { defineConfig } from "vite";
import { publicVenueImages } from "./build/public-venue-images";
import { localizedUi } from "./build/localized-ui";
export default defineConfig({
  plugins: [
    publicVenueImages(),
    localizedUi(),
    vinext(),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
      inspectorPort: false,
    }),
  ],
});
