import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  async redirects() {
    return [
      {
        source: "/ohjeita",
        destination: "https://drive.google.com/drive/folders/1o4IqYKMSAkkfK9V3hTNpCpl0Y1sZtLVd",
        permanent: false,
      },
    ]
  },
}

export default nextConfig
