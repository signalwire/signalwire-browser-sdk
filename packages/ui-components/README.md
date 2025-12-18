# @signalwire-typescript/ui

UI Components library built with Lit for SignalWire Typescript.

## Features

- Built with [Lit](https://lit.dev/) - A simple library for building fast, lightweight web components
- TypeScript support with full type definitions
- Vite for fast development and optimized builds
- Custom Elements that work in any framework

## Installation

```bash
npm install
```

## Development

Start the development server:

```bash
npm run dev
```

## Building

Build the library:

```bash
npm run build
```

This will create optimized production builds in the `dist` folder.

## Type Checking

Run TypeScript type checking:

```bash
npm run type-check
```

## Project Structure

```
ui/
├── src/
│   ├── components/     # UI components
│   │   └── example-button.ts
│   └── index.ts        # Main entry point
├── dist/               # Build output (generated)
├── package.json
├── tsconfig.json       # TypeScript configuration
├── vite.config.ts      # Vite configuration
└── README.md
```

## Usage

Import and use components in your application:

```typescript
import '@signalwire-typescript/ui';

// Or import specific components
import { ExampleButton } from '@signalwire-typescript/ui';
```

In HTML:

```html
<sw-example-button>Click Me</sw-example-button>
```

## Creating New Components

Components should be created in `src/components/` and exported from `src/index.ts`.

Example component structure:

```typescript
import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('sw-my-component')
export class MyComponent extends LitElement {
  static styles = css`
    /* Component styles */
  `;

  @property({ type: String })
  myProp = 'default';

  render() {
    return html`
      <div>${this.myProp}</div>
    `;
  }
}
```

## License

MIT
