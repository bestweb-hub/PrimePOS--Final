#!/usr/bin/env node
/**
 * Parse DATABASE_URL from the environment and print Bash export statements.
 * Usage: source <(node parse-db-url.cjs)
 */
const urlString = process.env.DATABASE_URL;
if (!urlString) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const u = new URL(urlString);
function esc(s) {
  return s.replace(/'/g, "'\"'\"'");
}

function dec(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

console.log(`DB_USER='${esc(dec(u.username))}'`);
console.log(`DB_PASS='${esc(dec(u.password))}'`);
console.log(`DB_HOST='${esc(u.hostname)}'`);
console.log(`DB_PORT='${esc(u.port || "5432")}'`);
console.log(`DB_NAME='${esc(dec(u.pathname.replace(/^\//, "")))}'`);
