## UI Testing (Vitest + React Testing Library)

### How to run

- From `frontend/`:

```bash
npm run test
```

### Requirements

- Start the backend before running tests (it must be reachable at the port configured in `frontend/backend.config.json`).

### Test 1: Normal path (required flow, real backend)

File: `frontend/src/__tests__/ui.test.tsx`

Steps covered:
- Register successfully
- Create a new presentation successfully
- Update the thumbnail and name of the presentation successfully
- Add slides successfully
- Switch between slides successfully
- Delete a presentation successfully
- Logout successfully
- Login again successfully

Notes:
- The test uses a unique email each run to avoid conflicts with existing users.
- These tests are integration-style UI tests and require the backend to be running.

### Test 2: Alternate path (different features, no backend calls)

File: `frontend/src/__tests__/ui.test.tsx`

Scenario:
- Attempt to register with mismatched passwords
- Verify the ErrorModal appears with the correct message
- Close the ErrorModal and confirm it disappears

