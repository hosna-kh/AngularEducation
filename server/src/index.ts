import { readConfig } from './config.js';
import { createApi } from './http.js';

const { host, port, provider } = readConfig(process.env);
createApi(provider).listen(port, host, () => {
  console.log(`Local API listening on http://${host}:${port}`);
});
