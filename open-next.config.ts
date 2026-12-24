import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page draws its data in the browser, so no server-side page cache is needed.
export default defineCloudflareConfig({});
