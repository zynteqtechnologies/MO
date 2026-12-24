import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mahavir Ice Cream",
    short_name: "Mahavir",
    description: "Scratch & Win Rewards at Mahavir Ice Cream",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF7EC",
    theme_color: "#FBF7EC",
    orientation: "portrait",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
