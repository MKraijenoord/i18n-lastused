# Getting started

This plugin has taken inspiration from [locize-lastused](https://github.com/locize/locize-lastused).
Only now you can use any API endpoint to sent the data to.

Source can be loaded via npm or downloaded from this repo.

```bash
npm install i18n-lastused
```

# Options

```json
{
  "usedPath": "[URL to API endpoint]",
  "debounce": 90000,
  "timeout": 5000
}
```

`timeout` (optional, default `5000`) bounds each request in milliseconds via
`AbortSignal.timeout`. Failed requests never reject: they are logged with
`console.warn` (including the target URL) and the collected translations are
kept for the next attempt.

# Request

```text
POST [URL to API endpoint]
body: {
  [namespace] : {
    [key]: "[Date ISO string]"
  }
}
```

# Using with i18next

Options can be passed in by setting options.lastUsed in i18next.init:

```typescript
import i18next from 'i18next';
import LastUsed from 'i18n-lastused';

i18next.use(LastUsed).init({
  lastUsed: {
    debounce: 90000,
    usedPath: `${config.labelsApiUrl}v1/api/used`,
  },
});
```

# Flushing on demand

In short-lived environments (e.g. AWS Lambda) the debounce interval may never
fire. Call `flush()` to send the collected usage data immediately and await its
completion, so no request is left in flight when the runtime is frozen:

```typescript
import { flush } from 'i18n-lastused';

await flush();
```
