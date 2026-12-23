const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseHostname = supabaseUrl ? new URL(supabaseUrl).hostname : null;

export default {
  output: "standalone",
  // Self-hosted storage is not reachable from outside, so the site serves its public files.
  async rewrites() {
    return supabaseUrl
      ? [
          {
            source: "/storage/v1/object/public/:path*",
            destination: `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/:path*`,
          },
        ]
      : [];
  },
  experimental: {
    ppr: true,
    useCache: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    dangerouslyAllowSVG: true,
    remotePatterns: supabaseHostname
      ? [
          {
            protocol: "https",
            hostname: supabaseHostname,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [],
  },
};
