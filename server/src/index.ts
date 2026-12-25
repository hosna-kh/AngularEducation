import { readConfig } from './config.js';
import { createApi } from './http.js';

const config = readConfig(process.env);
const api = createApi(config);
process.once('SIGINT', api.shutdown);
process.once('SIGTERM', api.shutdown);
api.listen(config.port, config.host, () => {
  console.log(`Local API listening on http://${config.host}:${config.port}`);
});
