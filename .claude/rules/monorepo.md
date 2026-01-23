# Monorepo requirements

**Important!** You are working in a monorepo that have packages for the final product "Signalwire Browser SDKs"
and example web appications. **TO GETS THINGS DONE** you should make changes in the proper packages. Tha includes fixing
bug in the SDK preventing the example apps to work properly or add new use-cases to the demo applications to test new changes.

**Critical** Focus on your main task
- ONLY fix issues or add features that are needed to complete you task
- NEVER refactor any packages **unless** that is work specific task

## Packages

- `packages/client-side` Signalwire WebRTC Browser SDK
- `packages/ui-components` Signalwire Web Components for the WebRTC Browser SDK
- `packages/full-demo` Kitchen sink demo to test features under development (not use the Web components)
- `packages/welcome-demo` Polished demo using the SDK and the Web -components

## **`packages/client-side` and `packages/ui-components`**
- Production Quality work
- No lint errors
- No console logs(except test implementations) 

## **`packages/full-demo` and `packages/welcome-demo`**
- sample code (Keep it simple)
- keep it clean
- add comments to facilitate the SDK learning 