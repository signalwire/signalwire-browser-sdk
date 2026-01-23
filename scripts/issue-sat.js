#!/usr/bin/env node

/**
 * CLI script to fetch a SignalWire Subscriber Access Token (SAT)
 *
 * Usage: node scripts/issue-sat.js [--env-file path/to/.env]
 *
 * Environment variables required:
 * - SW_SPACE: SignalWire space name
 * - SW_DOMAIN: SignalWire domain (e.g., signalwire.com)
 * - SW_SUBSCRIBER_REFERENCE: Subscriber reference
 * - SW_SUBSCRIBER_PASSWORD: Subscriber password
 * - SW_APPLICATION_ID: Application ID
 * - SW_PROJECT_ID: Project ID
 * - SW_API_TOKEN: API token
 */

import dotenv from 'dotenv';
import { resolve } from 'node:path';

/**
 * Fetch SAT token from SignalWire API
 * @param {Record<string, string>} env - Environment variables
 * @returns {Promise<string>}
 */
async function fetchSAT(env) {
  const space = env.SW_SPACE;
  const domain = env.SW_DOMAIN;
  const reference = env.SW_SUBSCRIBER_REFERENCE;
  const password = env.SW_SUBSCRIBER_PASSWORD;
  const applicationId = env.SW_APPLICATION_ID;
  const projectId = env.SW_PROJECT_ID;
  const apiToken = env.SW_API_TOKEN;

  // Validate required environment variables
  const required = {
    SW_SPACE: space,
    SW_DOMAIN: domain,
    SW_SUBSCRIBER_REFERENCE: reference,
    SW_SUBSCRIBER_PASSWORD: password,
    SW_APPLICATION_ID: applicationId,
    SW_PROJECT_ID: projectId,
    SW_API_TOKEN: apiToken
  };

  const missing = Object.entries(required)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }

  const url = `https://${space}.${domain}/api/fabric/subscribers/tokens`;
  const auth = Buffer.from(`${projectId}:${apiToken}`).toString('base64');

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Basic ${auth}`
    },
    body: JSON.stringify({
      application_id: applicationId,
      reference,
      password
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Failed to fetch SAT token: ${response.status} ${response.statusText}`);
    console.error(errorText);
    process.exit(1);
  }

  const data = await response.json();
  return data.token;
}

async function main() {
  // Parse command line arguments
  const args = process.argv.slice(2);
  let envFilePath = resolve(process.cwd(), '.env');

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--env-file' && args[i + 1]) {
      envFilePath = resolve(process.cwd(), args[i + 1]);
      i++;
    }
  }

  // Load environment variables from .env file
  dotenv.config({ path: envFilePath });

  try {
    const token = await fetchSAT(process.env);
    // Output only the token for easy capture in shell scripts
    console.log(token);
  } catch (error) {
    console.error('Error fetching SAT token:', error.message);
    process.exit(1);
  }
}

main();
