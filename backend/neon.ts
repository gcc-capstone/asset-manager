import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Declare your Neon services here
  auth: false,
  functions: {
    api: {
      name: "Asset Manager API",
      source: "./api/index.ts",
      env: {
        API_KEY: { value: process.env.API_KEY, required: true },
      },
    },
    cron: {
      name: "Hello Cron",
      source: "./cron/index.ts",
    },
  },

  // Function triggers: Neon POSTs to the function on each schedule (cron is UTC)
  triggers: {
    "every-hour": { // A dummy cron function
      type: "schedule",
      function: "cron",
      cron: "0 * * * *",
      functionPath: "/",
    },
  },

  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
