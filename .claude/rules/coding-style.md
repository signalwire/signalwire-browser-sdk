# Coding Style

## Immutability (CRITICAL)

ALWAYS create new objects, NEVER mutate:

```javascript
// WRONG: Mutation
function updateUser(user, name) {
  user.name = name  // MUTATION!
  return user
}

// CORRECT: Immutability
function updateUser(user, name) {
  return {
    ...user,
    name
  }
}
```

## File Organization

MANY SMALL FILES > FEW LARGE FILES:
- High cohesion, low coupling
- 200-400 lines typical, 800 max
- Extract utilities from large components
- Organize by feature/domain, not by type

## Logging

ONLY use console logs in tests, but avoid to much logging on test code
ALWAYS use the logger utility to log messages in the project code

```typescript
import { getLogger } from '../utils/logger';
const logger = getLogger();

logger.error('Failed to fetch addresses');
``` 

## Error Handling

ALWAYS handle errors comprehensively:

```typescript
try {
  const result = await riskyOperation()
  return result
} catch (error) {
  logger.error('Operation failed:', error)
  throw new Error('Detailed user-friendly message')
}
```

## CONSTANTS

ALWAYS declare constant values is const vars in the `constants.ts` module
NEVER use magic values


## Code Quality Checklist

Before marking work complete:
- [ ] Code is readable and well-named
- [ ] Functions are small (<50 lines)
- [ ] Files are focused (<800 lines)
- [ ] No deep nesting (>4 levels)
- [ ] Proper error handling
- [ ] No console.log statements (allowed only in test code)
- [ ] No hardcoded values
- [ ] No mutation (immutable patterns used)
