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
    outagetasks: {
      name: "Outage task job",
      source: "./cron/outage-tasks.ts",
      env: {
        // Same key as the api function; required for manual test runs (POST /run)
        API_KEY: { value: process.env.API_KEY, required: true },
      },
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
    // Midnight US Eastern: 04:00 UTC in summer (EDT), 05:00 UTC in winter (EST).
    // The job runs at both and only acts on the one that is local midnight.
    // Runs on production. `enabled: true` makes every deploy switch it on, so new branches get it too once deployed.
    "outage-tasks-midnight": {
      type: "schedule",
      function: "outagetasks",
      cron: "0 4,5 * * *",
      functionPath: "/",
      enabled: true,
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
