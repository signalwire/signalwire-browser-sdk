import { defineConfig, loadEnv, type UserConfig } from 'vite';

const fetchSAT = async (env: Record<string, string>): Promise<string> => {
  const space = env.SW_SPACE;
  const domain = env.SW_DOMAIN;
  const reference = env.SW_SUBSCRIBER_REFERENCE;
  const password = env.SW_SUBSCRIBER_PASSWORD;
  const application_id = env.SW_APPLICATION_ID;
  const project_id = env.SW_PROJECT_ID;
  const api_token = env.SW_API_TOKEN;

  const requestInit = {
    method: 'POST',
    cache: 'no-cache',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Basic ${btoa(`${project_id}:${api_token}`)}`
    },
    body: JSON.stringify({
      application_id,
      reference,
      password
    })
  } satisfies RequestInit;
  console.log(`env: ${JSON.stringify(env, null, 2)}`);
  console.log(`Using requestInit: ${JSON.stringify(requestInit, null, 2)}`);
  const response = await fetch(
    `https://${space}.${domain}/api/fabric/subscribers/tokens`,
    requestInit
  );

  if (response.ok) {
    const data = await response.json();
    console.log(`Using response: ${JSON.stringify(data, null, 2)}`);
    return data.token;
  } else {
    throw new Error('Failed to fetch SAT token');
  }
};

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const token = await fetchSAT(env);
  return {
    define: {
      SAT_TOKEN: `\"${token}\"`
    }
  } satisfies UserConfig;
});
