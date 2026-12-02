import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CERMATlove", short_name: "CERMATlove", lang: "cs", start_url: "/", display: "standalone",
    background_color: "#ffffff", theme_color: "#ff2e7e",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
