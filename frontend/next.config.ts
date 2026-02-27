import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
    allowedDevOrigins: [
    '192.168.100.41',  // Your specific device IP
    // Or use a wildcard pattern for all local network devices:
    // '192.168.100.*',
  ],
};

export default nextConfig;
