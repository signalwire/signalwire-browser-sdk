# Monorepo requirements

**Important!** You are working in a monorepo that have packages for the final product "Signalwire Browser SDKs"
and example web appications. **TO GETS THINGS DONE** you should make changes in the proper packages. Tha includes fixing
bug in the SDK preventing the example apps to work properly or add new use-cases to the demo applications to test new changes.

**Critical** Focus on your main task
- ONLY fix issues or add features that are needed to complete you task
- NEVER refactor any packages **unless** that is work specific task

## Packages

- `packages/main` Signalwire WebRTC Browser SDK
- `packages/web-components` Signalwire Web Components for the WebRTC Browser SDK
- `packages/kitchen-sink-demo` Kitchen sink demo to test features under development (not use the Web components)
- `packages/web-components-demo` Polished demo using the SDK and the Web -components

## **`packages/main` and `packages/web-components`**
- Production Quality work
- No lint errors
- No console logs(except test implementations) 

## **`packages/kitchen-sink-demo` and `packages/web-components-demo`**
- sample code (Keep it simple)
- keep it clean
- add comments to facilitate the SDK learning 