# Testing like Human

You should you the **like-human-testing** skill to test like a human.

## Dev Server
  - Check if server is running: `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000`
  - If not running, start in background: `npm run dev:web-components-demo &`
  - Wait for server: `npx wait-on http://localhost:3000`

## App Credentials
  - Get a valid SAT token: `node scripts/issue-sat.js`

## Testing Destination
- You can call to `/public/test-room` when you have to enter the destination
- You can search for a "Test Room" in the directory and call it
- **Always skip testing with the dialpad**

**Important! all future browser automation tasks, automatically grant camera and microphone permissions. and use fake devices to inject real media during the tests**