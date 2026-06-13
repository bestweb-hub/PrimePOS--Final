// PM2 config for the live PrimePOS app (app.primeclinic24.com).
// On the VPS this file is expected at /var/www/primepos-app/primepos/ecosystem.config.cjs
// and is used by the GitHub Actions deploy workflow.
//
// First time (as admin93 on the VPS, no sudo):
//   cd /var/www/primepos-app/primepos
//   pm2 start ecosystem.config.cjs
//
// Restart via CI:
//   pm2 delete primepos-app 2>/dev/null || true
//   pm2 start ecosystem.config.cjs
//
// This config intentionally does NOT touch the existing "primepos" app.

module.exports = {
  apps: [
    {
      name: "primepos-app",
      script: "start.cjs",
      cwd: __dirname,
      env: { NODE_ENV: "production", PORT: "5012" },
      env_file: ".env",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_restarts: 10,
      min_uptime: "10s",
      watch: false,
      // Log paths so `pm2 logs primepos-app` works predictably.
      log_file: "./logs/pm2-combined.log",
      out_file: "./logs/pm2-out.log",
      error_file: "./logs/pm2-error.log",
      merge_logs: true,
      time: true,
    },
  ],
};
