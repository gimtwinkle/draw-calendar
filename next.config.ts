import type { NextConfig } from "next";

// Cache Components stay off: on Cloudflare Workers they make pages hang (OpenNext
// doesn't fully support them yet), and every page here renders its data in the browser anyway.
const nextConfig: NextConfig = {};

export default nextConfig;
